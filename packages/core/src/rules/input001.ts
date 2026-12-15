import type { HandlerFacts } from "../ast/facts.js";
import type { Finding } from "../types.js";
import { confidenceFor, type CodeRule } from "./code-helpers.js";
import { wholeBodyWrites } from "./body-writes.js";

const HANDLER_KINDS = new Set(["next-route", "pages-api", "tanstack-server", "edge-function", "server-action"]);
const VALIDATOR_IMPORT = /^(npm:)?(zod|yup|valibot|joi|ajv|@sinclair\/typebox|arktype|superstruct|io-ts|@hapi\/joi|class-validator)(@.*|\/.*)?$/;
const VALIDATION_CALL = /\.(safeParse|parse|parseAsync|safeParseAsync|validate|validateSync|assert)\(|inputValidator|\bvalidator\(/;

const validated = (h: HandlerFacts): boolean => h.imports.some((i) => VALIDATOR_IMPORT.test(i)) || VALIDATION_CALL.test(h.text);

const FIX = [
  "import { z } from \"zod\";",
  "const Input = z.object({ title: z.string().max(200), body: z.string().max(10_000) }).strict();",
  "const parsed = Input.safeParse(await req.json());",
  "if (!parsed.success) return new Response(\"Bad request\", { status: 400 });",
  "await supabase.from(\"posts\").insert(parsed.data);",
].join("\n");

export const input001: CodeRule = (facts) =>
  facts.handlers
    .filter((h) => HANDLER_KINDS.has(h.kind) && !validated(h))
    .flatMap((h): Finding[] =>
      wholeBodyWrites(h).map(({ op }): Finding => ({
        ruleId: "INPUT-001",
        severity: "low",
        confidence: confidenceFor(h, "medium"),
        file: op.file,
        line: op.line,
        message: `The request body is written to "${op.table}" without server-side validation (no schema parse, no field allow-list). Unexpected columns, types and sizes reach the database.`,
        fix: { type: "ts", code: FIX },
      })),
    );
