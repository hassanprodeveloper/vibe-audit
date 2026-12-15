import { Node, Project, SyntaxKind, ts, type SourceFile } from "ts-morph";
import type { CallFact, DbOpFact, DbOperation, ErrorBranchFact, HandlerFacts, HandlerKind, PropFact, ResponseFact, TryCatchFact } from "./facts.js";
import { bindingNames, makeTaint, type Taint } from "./taint.js";

type FnNode = Node & { getBody(): Node | undefined; getParameters(): import("ts-morph").ParameterDeclaration[] };

const DB_OPS = new Set<string>(["select", "insert", "update", "upsert", "delete"]);
const DEFERRERS = new Set(["waitUntil", "after", "setTimeout", "queueMicrotask", "setImmediate"]);
const MAX_HOPS = 3;
const MAX_TEXT = 2000;
const MONEY_KEY = /^(amount|unit_amount|unit_amount_decimal|price|credits?|credit_?amount|credit_?cost|cost|credits_?used|used_credits)$/i;

export class Workspace {
  private readonly project = new Project({
    useInMemoryFileSystem: true,
    skipAddingFilesFromTsConfig: true,
    skipFileDependencyResolution: true,
    compilerOptions: { allowJs: true, noResolve: true, jsx: ts.JsxEmit.Preserve },
  });
  private readonly cache = new Map<string, SourceFile>();

  constructor(readonly code: Map<string, string>) {}

  source(rel: string): SourceFile | undefined {
    const hit = this.cache.get(rel);
    if (hit) return hit;
    const text = this.code.get(rel);
    if (text === undefined) return undefined;
    const sf = this.project.createSourceFile(`/${rel}`, text, { overwrite: true });
    this.cache.set(rel, sf);
    return sf;
  }

  /** Resolves a relative or aliased specifier to a project file, or undefined. */
  resolve(from: string, spec: string): string | undefined {
    let base: string;
    if (spec.startsWith(".")) {
      const parts = from.split("/").slice(0, -1);
      for (const seg of spec.split("/")) {
        if (seg === "..") parts.pop();
        else if (seg !== ".") parts.push(seg);
      }
      base = parts.join("/");
    } else if (/^(@|~|#)\//.test(spec)) {
      const rest = spec.slice(2);
      const candidates = [`src/${rest}`, rest];
      const found = candidates.find((c) => this.hasModule(c));
      base = found ?? candidates[0]!;
    } else return undefined;
    return this.moduleFile(base);
  }

  private hasModule(base: string): boolean {
    return this.moduleFile(base) !== undefined;
  }

  private moduleFile(base: string): string | undefined {
    const stripped = base.replace(/\.(js|mjs)$/, "");
    const options = [base, ...[".ts", ".tsx", ".js", ".jsx", ".mjs"].flatMap((e) => [`${base}${e}`, `${stripped}${e}`, `${base}/index${e}`])];
    return options.find((o) => this.code.has(o));
  }
}

export const isLocalSpecifier = (spec: string): boolean => spec.startsWith(".") || /^(@|~|#)\//.test(spec);

interface ImportBinding {
  spec: string;
  /** Exported name, `default`, or `*` for namespace imports. */
  orig: string;
}

const importCache = new WeakMap<SourceFile, Map<string, ImportBinding>>();
function importsOf(sf: SourceFile): Map<string, ImportBinding> {
  const hit = importCache.get(sf);
  if (hit) return hit;
  const map = new Map<string, ImportBinding>();
  for (const decl of sf.getImportDeclarations()) {
    const spec = decl.getModuleSpecifierValue();
    const def = decl.getDefaultImport();
    if (def) map.set(def.getText(), { spec, orig: "default" });
    const ns = decl.getNamespaceImport();
    if (ns) map.set(ns.getText(), { spec, orig: "*" });
    for (const named of decl.getNamedImports()) {
      map.set((named.getAliasNode() ?? named.getNameNode()).getText(), { spec, orig: named.getName() });
    }
  }
  // Dynamic one-hop imports: `const { fn } = await import("@/lib/x")` and `const mod = await import("@/lib/x")`.
  for (const decl of sf.getDescendantsOfKind(SyntaxKind.VariableDeclaration)) {
    const init = decl.getInitializer();
    const call = init && Node.isAwaitExpression(init) ? init.getExpression() : init;
    if (!call || !Node.isCallExpression(call) || call.getExpression().getKind() !== SyntaxKind.ImportKeyword) continue;
    const spec = literalText(call.getArguments()[0]);
    if (!spec) continue;
    const name = decl.getNameNode();
    if (Node.isIdentifier(name)) map.set(name.getText(), { spec, orig: "*" });
    else if (Node.isObjectBindingPattern(name)) {
      for (const el of name.getElements()) map.set(el.getNameNode().getText(), { spec, orig: (el.getPropertyNameNode() ?? el.getNameNode()).getText() });
    }
  }
  importCache.set(sf, map);
  return map;
}

function fnFromInitializer(init: Node | undefined): FnNode | undefined {
  if (!init) return undefined;
  if (Node.isArrowFunction(init) || Node.isFunctionExpression(init)) return init as unknown as FnNode;
  return undefined;
}

/** A top-level function by name in a file (declaration or `const x = () => {}`), exported or not. */
function findFunction(sf: SourceFile, name: string): FnNode | undefined {
  const decl = sf.getFunction(name);
  if (decl) return decl as unknown as FnNode;
  const variable = sf.getVariableDeclaration(name);
  return fnFromInitializer(variable?.getInitializer());
}

function findDefaultExport(sf: SourceFile): FnNode | undefined {
  for (const assign of sf.getExportAssignments()) {
    const expr = assign.getExpression();
    const fn = fnFromInitializer(expr);
    if (fn) return fn;
    if (Node.isIdentifier(expr)) return findFunction(sf, expr.getText());
  }
  const def = sf.getFunctions().find((f) => f.isDefaultExport());
  return def as unknown as FnNode | undefined;
}

interface ResolvedFn {
  fn: FnNode;
  sf: SourceFile;
  file: string;
}

type Resolution = { kind: "found"; value: ResolvedFn } | { kind: "unresolved"; spec: string } | { kind: "external" };

export function relFile(sf: SourceFile): string {
  return sf.getFilePath().slice(1);
}

function resolveFunctionIn(ws: Workspace, sf: SourceFile, name: string, member: string | undefined): Resolution {
  const local = member ? undefined : findFunction(sf, name);
  if (local) return { kind: "found", value: { fn: local, sf, file: relFile(sf) } };
  const binding = importsOf(sf).get(name);
  if (!binding) return { kind: "external" };
  if (!isLocalSpecifier(binding.spec)) return { kind: "external" };
  const targetFile = ws.resolve(relFile(sf), binding.spec);
  const target = targetFile ? ws.source(targetFile) : undefined;
  if (!target || !targetFile) return { kind: "unresolved", spec: binding.spec };
  const wanted = binding.orig === "*" ? member : binding.orig;
  if (!wanted) return { kind: "unresolved", spec: binding.spec };
  const fn = wanted === "default" ? findDefaultExport(target) : findFunction(target, wanted);
  if (fn) return { kind: "found", value: { fn, sf: target, file: targetFile } };
  // one level of re-export: `export { x } from "./y"` / `export * from "./y"`
  for (const exp of target.getExportDeclarations()) {
    const spec = exp.getModuleSpecifierValue();
    if (!spec || !isLocalSpecifier(spec)) continue;
    const reFile = ws.resolve(targetFile, spec);
    const re = reFile ? ws.source(reFile) : undefined;
    const reFn = re && wanted !== "default" ? findFunction(re, wanted) : undefined;
    if (re && reFile && reFn) return { kind: "found", value: { fn: reFn, sf: re, file: reFile } };
  }
  return { kind: "unresolved", spec: binding.spec };
}

function stripExpr(node: Node): Node {
  let cur = node;
  while (
    Node.isParenthesizedExpression(cur) ||
    Node.isAwaitExpression(cur) ||
    Node.isNonNullExpression(cur) ||
    Node.isAsExpression(cur) ||
    Node.isSatisfiesExpression(cur)
  ) {
    cur = cur.getExpression();
  }
  return cur;
}

/** Callee text with call arguments collapsed, for example `supabase.from().update().eq`. */
function normalize(node: Node): string {
  const n = stripExpr(node);
  if (Node.isIdentifier(n)) return n.getText();
  if (Node.isPropertyAccessExpression(n)) return `${normalize(n.getExpression())}.${n.getName()}`;
  if (Node.isElementAccessExpression(n)) return `${normalize(n.getExpression())}[]`;
  if (Node.isCallExpression(n)) return `${normalize(n.getExpression())}()`;
  if (Node.isNewExpression(n)) return `new ${normalize(n.getExpression())}()`;
  if (n.getKind() === SyntaxKind.ThisKeyword) return "this";
  if (n.getKind() === SyntaxKind.SuperKeyword) return "super";
  return "?";
}

function rootIdentifier(node: Node): string | undefined {
  let n = stripExpr(node);
  for (;;) {
    if (Node.isIdentifier(n)) return n.getText();
    if (Node.isPropertyAccessExpression(n) || Node.isElementAccessExpression(n)) n = stripExpr(n.getExpression());
    else if (Node.isCallExpression(n)) n = stripExpr(n.getExpression());
    else return undefined;
  }
}

const cap = (text: string): string => (text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) : text);

function literalText(node: Node | undefined): string | undefined {
  if (!node) return undefined;
  if (Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node)) return node.getLiteralValue();
  return undefined;
}

function propKey(prop: Node): string | undefined {
  if (Node.isPropertyAssignment(prop)) return prop.getName().replace(/^["']|["']$/g, "");
  if (Node.isShorthandPropertyAssignment(prop)) return prop.getName();
  return undefined;
}

function collectProps(args: Node[], taint: Taint): PropFact[] {
  const out: PropFact[] = [];
  for (const arg of args) {
    for (const prop of [...arg.getDescendantsOfKind(SyntaxKind.PropertyAssignment), ...arg.getDescendantsOfKind(SyntaxKind.ShorthandPropertyAssignment)]) {
      const key = propKey(prop);
      if (!key) continue;
      const segments: string[] = [];
      let cur: Node | undefined = prop;
      while (cur && cur !== arg.getParent()) {
        if (Node.isPropertyAssignment(cur) && cur !== prop) segments.unshift(propKey(cur) ?? "?");
        if (Node.isArrayLiteralExpression(cur)) segments.unshift("[]");
        cur = cur.getParent();
      }
      const path = [...segments, key].join(".").replace(/\.\[\]/g, "[]");
      const value = Node.isPropertyAssignment(prop) ? prop.getInitializer() : undefined;
      out.push({
        key,
        path,
        text: cap(Node.isPropertyAssignment(prop) ? (value?.getText() ?? "") : prop.getText()),
        fromBody: Node.isShorthandPropertyAssignment(prop) ? taint.has(prop.getName()) : taint.isTainted(value),
      });
    }
  }
  return out;
}

function declarationOf(node: Node): Node | undefined {
  let cur: Node | undefined = node.getParent();
  while (cur) {
    if (Node.isVariableDeclaration(cur)) return cur;
    if (Node.isStatement(cur) || Node.isFunctionLikeDeclaration(cur) || Node.isArrowFunction(cur)) return undefined;
    cur = cur.getParent();
  }
  return undefined;
}

function deriveNames(scope: Node, bound: string[]): string[] {
  const names = new Set(bound);
  for (let i = 0; i < 4; i++) {
    let changed = false;
    for (const decl of scope.getDescendantsOfKind(SyntaxKind.VariableDeclaration)) {
      const init = decl.getInitializer();
      if (!init) continue;
      const text = init.getText();
      if ([...names].some((n) => new RegExp(`\\b${n.replace(/[$]/g, "\\$&")}\\b`).test(text))) {
        for (const n of bindingNames(decl.getNameNode())) {
          if (!names.has(n)) {
            names.add(n);
            changed = true;
          }
        }
      }
    }
    if (!changed) break;
  }
  return [...names];
}

function isOutermostChainCall(call: Node): boolean {
  const parent = call.getParent();
  if (parent && Node.isPropertyAccessExpression(parent) && parent.getExpression() === call) {
    const grand = parent.getParent();
    return !(grand && Node.isCallExpression(grand) && grand.getExpression() === parent);
  }
  return true;
}

interface Link {
  name: string;
  args: Node[];
  node: Node;
}

function chainLinks(call: Node): Link[] {
  const links: Link[] = [];
  let cur: Node = call;
  for (;;) {
    cur = stripExpr(cur);
    if (!Node.isCallExpression(cur)) break;
    const callee = stripExpr(cur.getExpression());
    if (Node.isPropertyAccessExpression(callee)) {
      links.unshift({ name: callee.getName(), args: cur.getArguments(), node: cur });
      cur = callee.getExpression();
    } else {
      links.unshift({ name: callee.getText(), args: cur.getArguments(), node: cur });
      break;
    }
  }
  return links;
}

interface DbShape {
  table: string;
  op: DbOperation;
  opLink: Link;
  after: Link[];
}

function dbShape(call: Node): DbShape | undefined {
  const links = chainLinks(call);
  const fromIdx = links.findIndex((l) => l.name === "from" && literalText(l.args[0]) !== undefined);
  if (fromIdx < 0) return undefined;
  const opIdx = links.findIndex((l, i) => i > fromIdx && DB_OPS.has(l.name));
  if (opIdx < 0) return undefined;
  return { table: literalText(links[fromIdx]!.args[0])!, op: links[opIdx]!.name as DbOperation, opLink: links[opIdx]!, after: links.slice(opIdx + 1) };
}

const ENV_STATEMENT = /process\.env|Deno\.env|import\.meta\.env/;
const ENV_CALL = /(^|\.)env\.get$/;

class HandlerWalker {
  private order = 0;
  private readonly calls: CallFact[] = [];
  private readonly dbOps: DbOpFact[] = [];
  private readonly envReads: { name: string; line: number }[] = [];
  private readonly headerReads: { name: string; line: number }[] = [];
  private readonly strings = new Set<string>();
  private readonly imports = new Set<string>();
  private readonly bodyFields: { name: string; line: number }[] = [];
  private readonly responses: ResponseFact[] = [];
  private readonly tryCatches: TryCatchFact[] = [];
  private readonly errorBranches: ErrorBranchFact[] = [];
  private readonly texts: string[] = [];
  private readonly unresolved = new Set<string>();
  private readonly active = new Set<string>();
  private readonly seenFiles = new Set<string>();

  constructor(
    private readonly ws: Workspace,
    private readonly taint: Taint,
    private readonly handlerFn: Node,
  ) {}

  run(sf: SourceFile, fn: Node, wrappers: Node[]): Omit<HandlerFacts, "kind" | "file" | "line" | "name" | "functionName"> {
    this.noteFile(sf);
    this.texts.push(fn.getText());
    for (const w of wrappers) if (Node.isCallExpression(w)) this.handleCall(w, sf, fn, undefined, 0, true);
    const body = (fn as FnNode).getBody();
    if (body) {
      if (!Node.isBlock(body)) this.noteExpressionBody(body);
      this.visit(body, sf, fn, undefined, 0, 0);
    }
    this.collectBodyFields(fn);
    return {
      calls: this.calls,
      dbOps: this.dbOps,
      moneyProps: this.collectMoneyProps(fn),
      envReads: this.envReads,
      headerReads: this.headerReads,
      strings: [...this.strings],
      imports: [...this.imports],
      bodyFields: this.bodyFields,
      responses: this.responses,
      tryCatches: this.tryCatches,
      errorBranches: this.errorBranches,
      text: this.texts.join("\n"),
      unresolved: [...this.unresolved],
    };
  }

  private noteExpressionBody(body: Node): void {
    if (/Response|json\(|\.status\(/.test(body.getText().slice(0, 40))) {
      this.responses.push({ line: body.getStartLineNumber(), order: this.order, status: statusOf(body) });
    }
  }

  private noteFile(sf: SourceFile): void {
    const file = relFile(sf);
    if (this.seenFiles.has(file)) return;
    this.seenFiles.add(file);
    for (const spec of sf.getImportDeclarations().map((d) => d.getModuleSpecifierValue())) this.imports.add(spec);
    for (const st of sf.getVariableStatements()) {
      for (const d of st.getDeclarations()) {
        const text = literalText(d.getInitializer());
        if (text !== undefined) this.strings.add(text);
      }
      // Module-level env reads (`const secret = Deno.env.get("X") ?? ""`) are part of what the handler runs with.
      if (ENV_STATEMENT.test(st.getText())) this.texts.push(cap(st.getText()));
    }
  }

  private collectMoneyProps(fn: Node): (PropFact & { line: number })[] {
    const out: (PropFact & { line: number })[] = [];
    for (const prop of [...fn.getDescendantsOfKind(SyntaxKind.PropertyAssignment), ...fn.getDescendantsOfKind(SyntaxKind.ShorthandPropertyAssignment)]) {
      const key = propKey(prop);
      if (!key || !MONEY_KEY.test(key)) continue;
      const value = Node.isPropertyAssignment(prop) ? prop.getInitializer() : undefined;
      out.push({
        key,
        path: key,
        text: cap(Node.isPropertyAssignment(prop) ? (value?.getText() ?? "") : prop.getText()),
        fromBody: Node.isShorthandPropertyAssignment(prop) ? this.taint.has(prop.getName()) : this.taint.isTainted(value),
        line: prop.getStartLineNumber(),
      });
    }
    return out.sort((a, b) => a.line - b.line);
  }

  private collectBodyFields(fn: Node): void {
    for (const decl of fn.getDescendantsOfKind(SyntaxKind.VariableDeclaration)) {
      const name = decl.getNameNode();
      const init = decl.getInitializer();
      if (Node.isObjectBindingPattern(name) && init && this.taint.isTainted(init)) {
        for (const el of name.getElements()) {
          this.bodyFields.push({ name: (el.getPropertyNameNode() ?? el.getNameNode()).getText(), line: el.getStartLineNumber() });
        }
      }
    }
    for (const access of fn.getDescendantsOfKind(SyntaxKind.PropertyAccessExpression)) {
      const base = access.getExpression();
      if (Node.isIdentifier(base) && this.taint.rootNames.has(base.getText())) {
        this.bodyFields.push({ name: access.getName(), line: access.getStartLineNumber() });
      }
    }
    for (const access of fn.getDescendantsOfKind(SyntaxKind.ElementAccessExpression)) {
      const base = access.getExpression();
      const key = literalText(access.getArgumentExpression());
      if (Node.isIdentifier(base) && this.taint.rootNames.has(base.getText()) && key) {
        this.bodyFields.push({ name: key, line: access.getStartLineNumber() });
      }
    }
  }

  private visit(node: Node, sf: SourceFile, fn: Node, via: string | undefined, depth: number, hops: number): void {
    switch (node.getKind()) {
      case SyntaxKind.CallExpression:
        this.handleCall(node, sf, fn, via, hops, false);
        break;
      case SyntaxKind.StringLiteral:
      case SyntaxKind.NoSubstitutionTemplateLiteral:
        this.strings.add((node as import("ts-morph").StringLiteral).getLiteralValue());
        break;
      case SyntaxKind.PropertyAccessExpression: {
        const text = (node as import("ts-morph").PropertyAccessExpression).getExpression().getText();
        if (text === "process.env" || text === "import.meta.env") {
          this.envReads.push({ name: (node as import("ts-morph").PropertyAccessExpression).getName(), line: node.getStartLineNumber() });
        }
        break;
      }
      case SyntaxKind.ElementAccessExpression: {
        const el = node as import("ts-morph").ElementAccessExpression;
        const key = literalText(el.getArgumentExpression());
        if (key && /^(process\.env|import\.meta\.env)$/.test(el.getExpression().getText())) {
          this.envReads.push({ name: key, line: node.getStartLineNumber() });
        }
        break;
      }
      case SyntaxKind.ReturnStatement: {
        const expr = (node as import("ts-morph").ReturnStatement).getExpression();
        if (depth === 0 && via === undefined && expr && looksLikeResponse(expr)) {
          this.responses.push({ line: node.getStartLineNumber(), order: this.order, status: statusOf(expr) });
        }
        break;
      }
      case SyntaxKind.IfStatement: {
        const stmt = node as import("ts-morph").IfStatement;
        const cond = stmt.getExpression().getText();
        if (/\b\w*err(or)?\w*\b/i.test(cond) && !/^!/.test(cond) && via === undefined) {
          this.errorBranches.push({ line: node.getStartLineNumber(), condition: cap(cond), exits: containsExit(stmt.getThenStatement()) });
        }
        break;
      }
      case SyntaxKind.TryStatement: {
        this.visitTry(node as import("ts-morph").TryStatement, sf, fn, via, depth, hops);
        return;
      }
      case SyntaxKind.ArrowFunction:
      case SyntaxKind.FunctionExpression:
      case SyntaxKind.FunctionDeclaration:
      case SyntaxKind.MethodDeclaration:
        node.forEachChild((c) => this.visit(c, sf, fn, via, depth + 1, hops));
        return;
      default:
        break;
    }
    node.forEachChild((c) => this.visit(c, sf, fn, via, depth, hops));
  }

  private visitTry(node: import("ts-morph").TryStatement, sf: SourceFile, fn: Node, via: string | undefined, depth: number, hops: number): void {
    const start = this.order;
    this.visit(node.getTryBlock(), sf, fn, via, depth, hops);
    const end = this.order - 1;
    const clause = node.getCatchClause();
    if (clause) {
      const before = this.responses.length;
      this.visit(clause.getBlock(), sf, fn, via, depth, hops);
      const caught = this.responses.splice(before);
      this.responses.push(...caught);
      if (via === undefined) {
        this.tryCatches.push({
          line: node.getStartLineNumber(),
          tryOrderStart: start,
          tryOrderEnd: end,
          catchRethrows: clause.getBlock().getDescendantsOfKind(SyntaxKind.ThrowStatement).length > 0,
          ...(caught.length > 0 ? { catchStatus: caught[caught.length - 1]!.status } : {}),
        });
      }
    }
    const fin = node.getFinallyBlock();
    if (fin) this.visit(fin, sf, fn, via, depth, hops);
  }

  private handleCall(node: Node, sf: SourceFile, fn: Node, via: string | undefined, hops: number, isWrapper: boolean): void {
    if (!Node.isCallExpression(node)) return;
    const callee = node.getExpression();
    const calleeText = normalize(callee);
    const name = Node.isPropertyAccessExpression(stripExpr(callee)) ? (stripExpr(callee) as import("ts-morph").PropertyAccessExpression).getName() : calleeText;
    const args = node.getArguments();
    const order = this.order++;
    const line = node.getStartLineNumber();
    const file = relFile(sf);
    const root = rootIdentifier(callee);
    const binding = root ? importsOf(sf).get(root) : undefined;
    const decl = declarationOf(node);
    const boundNames = decl && Node.isVariableDeclaration(decl) ? bindingNames(decl.getNameNode()) : [];
    const useTaint = via === undefined ? this.taint : undefined;
    const props = useTaint ? collectProps(args, useTaint) : collectProps(args, EMPTY_TAINT);
    const fact: CallFact = {
      callee: calleeText,
      name,
      line,
      file,
      order,
      args: args.map((a) => cap(a.getText())),
      argsFromBody: args.map((a) => (useTaint ? useTaint.isTainted(a) : false)),
      props,
      ...(binding ? { importedFrom: binding.spec } : {}),
      ...(via ? { via } : {}),
      floating: isFloating(node, fn),
      boundNames,
    };
    this.calls.push(fact);

    if (ENV_CALL.test(calleeText)) {
      const key = literalText(args[0]);
      if (key) this.envReads.push({ name: key, line });
    }
    if (/(^|\.)headers(\(\))?\.get$/.test(calleeText)) {
      const key = literalText(args[0]);
      if (key) this.headerReads.push({ name: key.toLowerCase(), line });
    }

    if (isOutermostChainCall(node)) {
      const shape = dbShape(node);
      if (shape) {
        const names = deriveNames(fn, boundNames);
        this.dbOps.push({
          table: shape.table,
          op: shape.op,
          line,
          file,
          order,
          ...(via ? { via } : {}),
          opArgs: shape.opLink.args.map((a) => cap(a.getText())),
          props: collectProps(shape.opLink.args, useTaint ?? EMPTY_TAINT),
          chain: shape.after.map((l) => ({ name: l.name, args: l.args.map((a) => cap(a.getText())) })),
          boundNames,
          resultNames: names,
        });
      }
    }

    if (isWrapper) return;
    this.inline(node, callee, sf, hops, name);
  }

  private inline(call: Node, callee: Node, sf: SourceFile, hops: number, calleeName: string): void {
    const target = stripExpr(callee);
    let ident: string | undefined;
    let member: string | undefined;
    if (Node.isIdentifier(target)) ident = target.getText();
    else if (Node.isPropertyAccessExpression(target) && Node.isIdentifier(target.getExpression())) {
      const base = target.getExpression().getText();
      if (importsOf(sf).get(base)?.orig === "*") {
        ident = base;
        member = target.getName();
      }
    }
    if (!ident) return;
    const res = resolveFunctionIn(this.ws, sf, ident, member);
    if (res.kind === "unresolved") {
      this.unresolved.add(`${member ?? calleeName} from ${res.spec}`);
      return;
    }
    if (res.kind !== "found") return;
    const crossesFile = relFile(res.value.sf) !== relFile(sf);
    if (hops >= MAX_HOPS || (crossesFile && hops >= 2)) return;
    const key = `${res.value.file}:${res.value.fn.getStart()}`;
    if (this.active.has(key) || res.value.fn === this.handlerFn) return;
    this.active.add(key);
    this.noteFile(res.value.sf);
    this.texts.push(res.value.fn.getText());
    const body = res.value.fn.getBody();
    if (body) this.visit(body, res.value.sf, res.value.fn, member ?? ident, 1, hops + 1);
    this.active.delete(key);
    void call;
  }
}

const EMPTY_TAINT: Taint = { has: () => false, isTainted: () => false, rootNames: new Set(), isSource: () => false };

function isFloating(call: Node, fn: Node): boolean {
  let top: Node = call;
  for (;;) {
    const parent = top.getParent();
    if (parent && Node.isPropertyAccessExpression(parent) && parent.getExpression() === top) {
      const grand = parent.getParent();
      if (grand && Node.isCallExpression(grand) && grand.getExpression() === parent) {
        top = grand;
        continue;
      }
    }
    break;
  }
  const parent = top.getParent();
  if (parent && (Node.isExpressionStatement(parent) || (Node.isVoidExpression(parent) && Node.isExpressionStatement(parent.getParent()!)))) return true;
  let cur: Node | undefined = call.getParent();
  while (cur && cur !== fn) {
    if (Node.isCallExpression(cur)) {
      const callee = stripExpr(cur.getExpression());
      const name = Node.isPropertyAccessExpression(callee) ? callee.getName() : callee.getText();
      if (DEFERRERS.has(name)) return true;
    }
    cur = cur.getParent();
  }
  return false;
}

function containsExit(node: Node): boolean {
  if (Node.isReturnStatement(node) || Node.isThrowStatement(node)) return true;
  let found = false;
  node.forEachDescendant((d, traversal) => {
    if (Node.isFunctionLikeDeclaration(d) || Node.isArrowFunction(d)) traversal.skip();
    else if (Node.isReturnStatement(d) || Node.isThrowStatement(d) || Node.isContinueStatement(d) || Node.isBreakStatement(d)) found = true;
  });
  return found;
}

function looksLikeResponse(expr: Node): boolean {
  const text = stripExpr(expr).getText();
  return /^(new\s+(Next)?Response\b|(Next)?Response\.|res\.|reply\.|c\.json|json\w*\(|\w*[rR]esponse\w*\()/.test(text);
}

function statusOf(expr: Node): number {
  const text = expr.getText();
  const direct = /\bstatus(?:Code)?\s*:\s*(\d{3})/.exec(text) ?? /\.status\(\s*(\d{3})\s*\)/.exec(text);
  if (direct) return Number(direct[1]);
  const call = stripExpr(expr);
  if (Node.isCallExpression(call)) {
    const second = call.getArguments()[1];
    if (second && Node.isNumericLiteral(second)) return Number(second.getText());
  }
  return 200;
}

// ---------------------------------------------------------------------------------------------
// handler discovery

const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"]);

interface Found {
  kind: HandlerKind;
  sf: SourceFile;
  fn: Node;
  name: string;
  wrappers: Node[];
  functionName?: string;
  /** File the handler was discovered in (differs from `sf` when `serve(handler)` resolves to a helper). */
  origin?: SourceFile;
  /** Names the request object is bound to in the handler. */
  requestNames: string[];
  inputNames: string[];
}

function paramNames(fn: Node): { first: string[]; all: string[] } {
  const params = (fn as FnNode).getParameters();
  const first = params[0] ? bindingNames(params[0].getNameNode()) : [];
  return { first, all: params.flatMap((p) => bindingNames(p.getNameNode())) };
}

function unwrap(init: Node | undefined): { fn: Node; wrappers: Node[] } | undefined {
  if (!init) return undefined;
  const direct = fnFromInitializer(init);
  if (direct) return { fn: direct, wrappers: [] };
  if (Node.isCallExpression(init)) {
    for (const arg of init.getArguments()) {
      const inner = unwrap(arg);
      if (inner) return { fn: inner.fn, wrappers: [init, ...inner.wrappers] };
    }
  }
  return undefined;
}

function exportedFunctions(sf: SourceFile): { name: string; fn: Node; wrappers: Node[] }[] {
  const out: { name: string; fn: Node; wrappers: Node[] }[] = [];
  for (const fn of sf.getFunctions()) {
    if (fn.isDefaultExport()) out.push({ name: "default", fn, wrappers: [] });
    else if (fn.isExported() && fn.getName()) out.push({ name: fn.getName()!, fn, wrappers: [] });
  }
  for (const st of sf.getVariableStatements()) {
    if (!st.isExported()) continue;
    for (const d of st.getDeclarations()) {
      const un = unwrap(d.getInitializer());
      if (un) out.push({ name: d.getName(), ...un });
    }
  }
  for (const assign of sf.getExportAssignments()) {
    const un = unwrap(assign.getExpression());
    if (un) out.push({ name: "default", ...un });
    else if (Node.isIdentifier(assign.getExpression())) {
      const fn = findFunction(sf, assign.getExpression().getText());
      if (fn) out.push({ name: "default", fn, wrappers: [] });
    }
  }
  return out;
}

const hasUseServer = (sf: SourceFile): boolean => /^\s*(\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*["']use server["']/.test(sf.getFullText());

export function discoverHandlers(ws: Workspace): Found[] {
  const found: Found[] = [];
  const files = [...ws.code.keys()].sort();
  for (const file of files) {
    const text = ws.code.get(file)!;
    const sf = () => ws.source(file)!;
    const edge = /^supabase\/functions\/([^_/][^/]*)\/index\.(ts|tsx|js|mjs)$/.exec(file);

    if (/(^|\/)app\/(.*\/)?route\.(ts|tsx|js|jsx|mjs)$/.test(file)) {
      for (const ex of exportedFunctions(sf())) {
        if (!HTTP_METHODS.has(ex.name)) continue;
        const p = paramNames(ex.fn);
        found.push({ kind: "next-route", sf: sf(), fn: ex.fn, name: ex.name, wrappers: ex.wrappers, requestNames: p.first, inputNames: [] });
      }
    } else if (/(^|\/)pages\/api\/.+\.(ts|tsx|js|jsx|mjs)$/.test(file)) {
      const def = exportedFunctions(sf()).find((e) => e.name === "default");
      if (def) found.push({ kind: "pages-api", sf: sf(), fn: def.fn, name: "default", wrappers: def.wrappers, requestNames: paramNames(def.fn).first, inputNames: [] });
    } else if (/^(src\/)?(middleware|proxy)\.(ts|js|mjs)$/.test(file)) {
      const ex = exportedFunctions(sf()).find((e) => e.name === "middleware" || e.name === "proxy" || e.name === "default");
      if (ex) found.push({ kind: "middleware", sf: sf(), fn: ex.fn, name: ex.name === "default" ? "default" : ex.name, wrappers: ex.wrappers, requestNames: paramNames(ex.fn).first, inputNames: [] });
    } else if (edge) {
      for (const h of edgeHandlers(ws, sf())) {
        found.push({ kind: "edge-function", sf: h.sf, origin: sf(), fn: h.fn, name: edge[1]!, functionName: edge[1]!, wrappers: h.wrappers, requestNames: paramNames(h.fn).first, inputNames: [] });
      }
    }

    if (edge === null && /["']use server["']/.test(text) && hasUseServer(sf())) {
      for (const ex of exportedFunctions(sf())) {
        if (found.some((f) => f.fn === ex.fn)) continue;
        found.push({ kind: "server-action", sf: sf(), fn: ex.fn, name: ex.name, wrappers: ex.wrappers, requestNames: [], inputNames: paramNames(ex.fn).all });
      }
    }

    if (/createServerFn/.test(text) && !edge) {
      for (const call of sf().getDescendantsOfKind(SyntaxKind.CallExpression)) {
        const callee = call.getExpression();
        if (!Node.isPropertyAccessExpression(callee) || callee.getName() !== "handler") continue;
        if (!/createServerFn/.test(callee.getExpression().getText())) continue;
        const fn = call.getArguments().map((a) => fnFromInitializer(a)).find(Boolean);
        if (!fn) continue;
        const decl = call.getFirstAncestorByKind(SyntaxKind.VariableDeclaration);
        const p = paramNames(fn);
        found.push({ kind: "tanstack-server", sf: sf(), fn, name: decl?.getName() ?? "handler", wrappers: [], requestNames: [], inputNames: p.all.includes("data") ? ["data"] : [] });
      }
    }

    if (/createFileRoute|createAPIFileRoute|createServerFileRoute/.test(text) && !edge) {
      for (const prop of [...sf().getDescendantsOfKind(SyntaxKind.PropertyAssignment), ...sf().getDescendantsOfKind(SyntaxKind.MethodDeclaration)]) {
        const name = Node.isPropertyAssignment(prop) ? prop.getName() : prop.getName();
        if (!HTTP_METHODS.has(name)) continue;
        const fn = Node.isMethodDeclaration(prop) ? (prop as unknown as FnNode) : unwrap(prop.getInitializer())?.fn;
        if (!fn) continue;
        const wrappers = Node.isMethodDeclaration(prop) ? [] : (unwrap(prop.getInitializer())?.wrappers ?? []);
        const p = paramNames(fn);
        const requestNames = p.all.includes("request") ? ["request"] : p.first;
        found.push({ kind: "tanstack-server", sf: sf(), fn, name, wrappers, requestNames, inputNames: [] });
      }
    }
  }
  return found;
}

function edgeHandlers(ws: Workspace, sf: SourceFile): { sf: SourceFile; fn: Node; wrappers: Node[] }[] {
  const out: { sf: SourceFile; fn: Node; wrappers: Node[] }[] = [];
  for (const call of sf.getDescendantsOfKind(SyntaxKind.CallExpression)) {
    const text = normalize(call.getExpression());
    if (text !== "serve" && text !== "Deno.serve") continue;
    for (const arg of [...call.getArguments()].reverse()) {
      const un = unwrap(arg);
      if (un) {
        out.push({ sf, fn: un.fn, wrappers: un.wrappers });
        break;
      }
      if (Node.isIdentifier(arg)) {
        const res = resolveFunctionIn(ws, sf, arg.getText(), undefined);
        if (res.kind === "found") {
          out.push({ sf: res.value.sf, fn: res.value.fn, wrappers: [] });
          break;
        }
      }
    }
  }
  if (out.length === 0) {
    const def = exportedFunctions(sf).find((e) => e.name === "default");
    if (def) out.push({ sf, fn: def.fn, wrappers: def.wrappers });
    for (const assign of sf.getExportAssignments()) {
      const expr = assign.getExpression();
      if (Node.isObjectLiteralExpression(expr)) {
        const fetchProp = expr.getProperty("fetch");
        const fn = fetchProp && Node.isMethodDeclaration(fetchProp) ? (fetchProp as unknown as FnNode) : Node.isPropertyAssignment(fetchProp!) ? fnFromInitializer(fetchProp.getInitializer()) : undefined;
        if (fn) out.push({ sf, fn, wrappers: [] });
      }
    }
  }
  return out;
}

export function extractHandlers(ws: Workspace): HandlerFacts[] {
  const handlers: HandlerFacts[] = [];
  for (const h of discoverHandlers(ws)) {
    const taint = makeTaint(h.fn, h.requestNames, h.inputNames);
    const walker = new HandlerWalker(ws, taint, h.fn);
    const facts = walker.run(h.sf, h.fn, h.wrappers);
    handlers.push({
      kind: h.kind,
      file: relFile(h.origin ?? h.sf),
      line: h.fn.getStartLineNumber(),
      name: h.name,
      ...(h.functionName ? { functionName: h.functionName } : {}),
      ...facts,
    });
  }
  return handlers.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1));
}

export { DB_OPS, chainLinks, dbShape, isOutermostChainCall, literalText, collectProps };
export type { Taint };
