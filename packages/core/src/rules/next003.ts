import type { Finding } from "../types.js";
import { confidenceFor, usesServiceRole, type CodeRule } from "./code-helpers.js";

const HANDLER_KINDS = new Set(["next-route", "pages-api", "tanstack-server"]);
const WRITES = new Set(["insert", "update", "upsert"]);

const FIX = [
  "// Pick the columns a caller may set; never pass the request body through.",
  "const { display_name, avatar_url } = await req.json();",
  "await admin.from(\"profiles\").update({ display_name, avatar_url }).eq(\"id\", user.id);",
  "// or validate with a schema that rejects unknown keys: Schema.strict().parse(body)",
].join("\n");

export const next003: CodeRule = (facts) =>
  facts.handlers
    .filter((h) => HANDLER_KINDS.has(h.kind) && usesServiceRole(h))
    .flatMap((h): Finding[] =>
      h.dbOps
        .filter((op) => WRITES.has(op.op))
        .flatMap((op): Finding[] => {
          const call = h.calls.find((c) => c.name === op.op && c.line === op.line && c.file === op.file);
          const arg = call?.args[0]?.trim();
          if (!call || !arg || call.argsFromBody[0] !== true || !(/^\w+$/.test(arg) || arg.includes("..."))) return [];
          return [
            {
              ruleId: "NEXT-003",
              severity: "high",
              confidence: confidenceFor(h),
              file: op.file,
              line: op.line,
              message: `Request data (${arg.length > 40 ? `${arg.slice(0, 37)}...` : arg}) is written straight into "${op.table}" with a service-role client, which bypasses RLS and column grants. A caller can set any column, such as role, plan or credits (mass assignment).`,
              fix: { type: "ts", code: FIX },
            },
          ];
        }),
    );
