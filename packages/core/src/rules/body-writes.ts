import type { DbOpFact, HandlerFacts } from "../ast/facts.js";

const WRITES = new Set(["insert", "update", "upsert"]);

export interface BodyWrite {
  op: DbOpFact;
  /** Text of the argument handed to the write, for example `body` or `{ ...payload, user_id }`. */
  arg: string;
}

/** Writes whose whole payload is the request body: `.update(body)`, `.insert({ ...body, x })`. */
export function wholeBodyWrites(h: HandlerFacts): BodyWrite[] {
  return h.dbOps
    .filter((op) => WRITES.has(op.op))
    .flatMap((op): BodyWrite[] => {
      const call = h.calls.find((c) => c.name === op.op && c.line === op.line && c.file === op.file);
      const arg = call?.args[0]?.trim();
      if (!call || !arg || call.argsFromBody[0] !== true || !(/^\w+$/.test(arg) || arg.includes("..."))) return [];
      return [{ op, arg }];
    });
}
