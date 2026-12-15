/** Small helpers over libpg-query's JSON parse tree. */
export interface Node {
  [key: string]: unknown;
}

export const str = (n: unknown): string => (n as { String?: { sval?: string } })?.String?.sval ?? "";

export function columnRefs(node: unknown): string[] {
  const found: string[] = [];
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === "object") {
      const ref = (n as { ColumnRef?: { fields?: unknown[] } }).ColumnRef;
      if (ref?.fields) found.push(str(ref.fields[ref.fields.length - 1]));
      Object.values(n).forEach(walk);
    }
  };
  walk(node);
  return found;
}

/** Peel `(select auth.uid())` and `::casts` so wrapped calls look like plain calls. */
function unwrap(n: unknown): Node | undefined {
  const node = n as Node | undefined;
  if (!node) return undefined;
  const sub = node.SubLink as Node | undefined;
  if (sub && sub.subLinkType === "EXPR_SUBLINK") {
    const select = (sub.subselect as { SelectStmt?: Node }).SelectStmt;
    const targets = (select?.targetList as { ResTarget: Node }[]) ?? [];
    if (targets.length === 1 && !select?.fromClause) return unwrap(targets[0]!.ResTarget.val);
  }
  const cast = node.TypeCast as Node | undefined;
  if (cast) return unwrap(cast.arg);
  return node;
}

const isAuthCall = (n: unknown, fn: "uid" | "role"): boolean => {
  const call = unwrap(n)?.FuncCall as Node | undefined;
  const names = ((call?.funcname as unknown[]) ?? []).map(str);
  return names.length === 2 && names[0] === "auth" && names[1] === fn;
};

const constText = (n: unknown): string | undefined => {
  const c = unwrap(n)?.A_Const as { sval?: { sval?: string } } | undefined;
  return c?.sval?.sval;
};

const opName = (e: Node): string => ((e.name as unknown[]) ?? []).map(str).join("");

export const mentionsAuthUid = (node: unknown): boolean => /"sval":"auth"\}\},\{"String":\{"sval":"uid"/.test(JSON.stringify(node ?? null));

export interface ExprFacts {
  /** The expression is the literal `true`. */
  isTrue: boolean;
  /** Column compared to auth.uid(), for example `user_id` in `auth.uid() = user_id`. */
  ownerColumn?: string | undefined;
  /** Only checks that the caller is logged in (`auth.uid() IS NOT NULL`, `auth.role() = 'authenticated'`). */
  authenticatedOnly: boolean;
  /** Mentions the `service_role` role. */
  mentionsServiceRole: boolean;
}

export function exprFacts(expr: unknown): ExprFacts {
  const node = unwrap(expr);
  const isTrue = (node?.A_Const as { boolval?: { boolval?: boolean } } | undefined)?.boolval?.boolval === true;
  let ownerColumn: string | undefined;
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== "object") return;
    const e = (n as { A_Expr?: Node }).A_Expr;
    if (e && opName(e) === "=") {
      const [l, r] = [unwrap(e.lexpr), unwrap(e.rexpr)];
      const col = (x?: Node) => (x?.ColumnRef ? str(((x.ColumnRef as Node).fields as unknown[]).at(-1)) : undefined);
      if (isAuthCall(l, "uid") && col(r)) ownerColumn ??= col(r);
      if (isAuthCall(r, "uid") && col(l)) ownerColumn ??= col(l);
    }
    Object.values(n).forEach(walk);
  };
  walk(expr);
  const loginLeaf = (n: Node | undefined): boolean => {
    if (!n) return false;
    const test = n.NullTest as Node | undefined;
    if (test) return test.nulltesttype === "IS_NOT_NULL" && isAuthCall(test.arg, "uid");
    const e = n.A_Expr as Node | undefined;
    if (e && opName(e) === "=") {
      return (isAuthCall(e.lexpr, "role") && constText(e.rexpr) === "authenticated") || (isAuthCall(e.rexpr, "role") && constText(e.lexpr) === "authenticated");
    }
    const bool = n.BoolExpr as Node | undefined;
    if (bool && bool.boolop !== "NOT_EXPR") return ((bool.args as Node[]) ?? []).every((a) => loginLeaf(unwrap(a)));
    return false;
  };
  return {
    isTrue,
    ownerColumn,
    authenticatedOnly: loginLeaf(node),
    mentionsServiceRole: JSON.stringify(expr ?? null).includes('"sval":"service_role"'),
  };
}
