import { Node, SyntaxKind, type SourceFile } from "ts-morph";
import type { ClientFileFacts, DbOpFact } from "./facts.js";
import { chainLinks, collectProps, dbShape, isOutermostChainCall, literalText, relFile } from "./extract.js";
import type { Taint } from "./taint.js";

const NO_TAINT: Taint = { has: () => false, isTainted: () => false, rootNames: new Set(), isSource: () => false };

const ENTITLEMENT = /\b(is_?pro|is_?premium|is_?paid|is_?subscribed|has_?subscription|has_?paid|is_?paying|subscribed|plan|tier|subscription(_?status)?)\b/i;

export function extractClient(sf: SourceFile): ClientFileFacts {
  const dbOps: DbOpFact[] = [];
  const rpcCalls: ClientFileFacts["rpcCalls"] = [];
  const gates: ClientFileFacts["gates"] = [];
  let order = 0;
  for (const call of sf.getDescendantsOfKind(SyntaxKind.CallExpression)) {
    order++;
    const callee = call.getExpression();
    if (Node.isPropertyAccessExpression(callee) && callee.getName() === "rpc") {
      const name = literalText(call.getArguments()[0]);
      if (name) rpcCalls.push({ name, args: call.getArguments().map((a) => a.getText().slice(0, 500)), line: call.getStartLineNumber() });
    }
    if (!isOutermostChainCall(call)) continue;
    const shape = dbShape(call);
    if (!shape) continue;
    dbOps.push({
      table: shape.table,
      op: shape.op,
      line: call.getStartLineNumber(),
      file: relFile(sf),
      order,
      opArgs: shape.opLink.args.map((a) => a.getText().slice(0, 500)),
      props: collectProps(shape.opLink.args, NO_TAINT),
      chain: chainLinks(call)
        .filter((l) => l.node !== shape.opLink.node)
        .map((l) => ({ name: l.name, args: l.args.map((a) => a.getText()) })),
      boundNames: [],
      resultNames: [],
    });
  }
  const note = (node: Node, cond: Node): void => {
    const text = cond.getText();
    if (ENTITLEMENT.test(text)) gates.push({ line: node.getStartLineNumber(), text: text.slice(0, 200) });
  };
  for (const n of sf.getDescendantsOfKind(SyntaxKind.IfStatement)) note(n, n.getExpression());
  for (const n of sf.getDescendantsOfKind(SyntaxKind.ConditionalExpression)) note(n, n.getCondition());
  for (const n of sf.getDescendantsOfKind(SyntaxKind.BinaryExpression)) {
    if (n.getOperatorToken().getKind() === SyntaxKind.AmpersandAmpersandToken) note(n, n.getLeft());
  }
  return { file: relFile(sf), dbOps, rpcCalls, gates };
}
