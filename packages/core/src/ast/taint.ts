import { Node, SyntaxKind } from "ts-morph";

export function bindingNames(node: Node | undefined): string[] {
  if (!node) return [];
  if (Node.isIdentifier(node)) return [node.getText()];
  if (Node.isObjectBindingPattern(node) || Node.isArrayBindingPattern(node)) {
    return node.getElements().flatMap((e) => (Node.isBindingElement(e) ? bindingNames(e.getNameNode()) : []));
  }
  return [];
}

const PASSTHROUGH_GLOBALS = new Set(["parseInt", "parseFloat", "Number", "String", "BigInt", "Boolean"]);
const ITERATORS = new Set(["map", "forEach", "filter", "reduce", "flatMap", "some", "every", "find"]);
const SOURCE_PROPS = new Set(["body", "query", "nextUrl"]);
const SOURCE_CALLS = new Set(["json", "formData"]);

function strip(node: Node): Node {
  let cur = node;
  while (
    Node.isParenthesizedExpression(cur) ||
    Node.isAwaitExpression(cur) ||
    Node.isNonNullExpression(cur) ||
    Node.isAsExpression(cur) ||
    Node.isSatisfiesExpression(cur) ||
    Node.isTypeAssertion(cur)
  ) {
    cur = cur.getExpression();
  }
  return cur;
}

export interface Taint {
  has(name: string): boolean;
  isTainted(node: Node | undefined): boolean;
  /** Names bound directly from the request body (`const body = await req.json()`). */
  rootNames: Set<string>;
  isSource(node: Node): boolean;
}

/**
 * Light data-flow: which expressions derive from the request body, query or server-function input.
 * Taint flows through arithmetic, property access, `||`/`??`, numeric coercion and array iteration,
 * but not through arbitrary calls or lookup indexes (so `CATALOG[body.plan]` is a server value).
 */
export function makeTaint(fn: Node, requestNames: string[], inputNames: string[]): Taint {
  const request = new Set(requestNames);
  const tainted = new Set<string>(inputNames);
  const rootNames = new Set<string>(inputNames);

  const isSource = (raw: Node): boolean => {
    const node = strip(raw);
    if (Node.isCallExpression(node)) {
      const callee = node.getExpression();
      return (
        Node.isPropertyAccessExpression(callee) &&
        SOURCE_CALLS.has(callee.getName()) &&
        Node.isIdentifier(callee.getExpression()) &&
        request.has(callee.getExpression().getText())
      );
    }
    if (Node.isPropertyAccessExpression(node)) {
      const base = node.getExpression();
      return Node.isIdentifier(base) && request.has(base.getText()) && SOURCE_PROPS.has(node.getName());
    }
    if (Node.isNewExpression(node) && node.getExpression().getText() === "URL") {
      return node.getArguments().some((a) => request.has(a.getText().split(".")[0] ?? ""));
    }
    return false;
  };

  const isTainted = (raw: Node | undefined): boolean => {
    if (!raw) return false;
    const node = strip(raw);
    if (isSource(node)) return true;
    if (Node.isIdentifier(node)) return tainted.has(node.getText());
    if (Node.isPropertyAccessExpression(node) || Node.isElementAccessExpression(node)) return isTainted(node.getExpression());
    if (Node.isCallExpression(node)) {
      const callee = node.getExpression();
      if (Node.isIdentifier(callee)) return PASSTHROUGH_GLOBALS.has(callee.getText()) && node.getArguments().some(isTainted);
      if (Node.isPropertyAccessExpression(callee)) {
        if (callee.getExpression().getText() === "Math") return node.getArguments().some(isTainted);
        return isTainted(callee.getExpression());
      }
      return false;
    }
    if (Node.isBinaryExpression(node)) {
      const op = node.getOperatorToken().getKind();
      const arithmetic = [
        SyntaxKind.PlusToken,
        SyntaxKind.MinusToken,
        SyntaxKind.AsteriskToken,
        SyntaxKind.SlashToken,
        SyntaxKind.PercentToken,
        SyntaxKind.BarBarToken,
        SyntaxKind.QuestionQuestionToken,
        SyntaxKind.AmpersandAmpersandToken,
      ];
      return arithmetic.includes(op) && (isTainted(node.getLeft()) || isTainted(node.getRight()));
    }
    if (Node.isConditionalExpression(node)) return isTainted(node.getWhenTrue()) || isTainted(node.getWhenFalse());
    if (Node.isTemplateExpression(node)) return node.getTemplateSpans().some((s) => isTainted(s.getExpression()));
    if (Node.isPrefixUnaryExpression(node)) return isTainted(node.getOperand());
    if (Node.isSpreadElement(node)) return isTainted(node.getExpression());
    if (Node.isObjectLiteralExpression(node)) {
      return node.getProperties().some((p) => {
        if (Node.isPropertyAssignment(p)) return isTainted(p.getInitializer());
        if (Node.isShorthandPropertyAssignment(p)) return tainted.has(p.getName());
        if (Node.isSpreadAssignment(p)) return isTainted(p.getExpression());
        return false;
      });
    }
    if (Node.isArrayLiteralExpression(node)) return node.getElements().some(isTainted);
    return false;
  };

  for (let i = 0; i < 6; i++) {
    let changed = false;
    for (const decl of fn.getDescendantsOfKind(SyntaxKind.VariableDeclaration)) {
      const init = decl.getInitializer();
      if (!init || !isTainted(init)) continue;
      const root = isSource(init);
      for (const name of bindingNames(decl.getNameNode())) {
        if (root) rootNames.add(name);
        if (!tainted.has(name)) {
          tainted.add(name);
          changed = true;
        }
      }
    }
    for (const call of fn.getDescendantsOfKind(SyntaxKind.CallExpression)) {
      const callee = call.getExpression();
      if (!Node.isPropertyAccessExpression(callee) || !ITERATORS.has(callee.getName()) || !isTainted(callee.getExpression())) continue;
      for (const arg of call.getArguments()) {
        if (!Node.isArrowFunction(arg) && !Node.isFunctionExpression(arg)) continue;
        for (const param of arg.getParameters()) {
          for (const name of bindingNames(param.getNameNode())) {
            if (!tainted.has(name)) {
              tainted.add(name);
              changed = true;
            }
          }
        }
      }
    }
    if (!changed) break;
  }

  return { has: (n) => tainted.has(n), isTainted, rootNames, isSource };
}
