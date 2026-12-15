import type { Finding } from "../types.js";
import { confidenceFor, llmCalls, type CodeRule } from "./code-helpers.js";

const PARAMS = new Set(["model", "max_tokens", "max_completion_tokens", "maxTokens", "temperature", "top_p"]);

const FIX = [
  "const MODELS = { fast: \"gpt-4o-mini\", smart: \"gpt-4o\" } as const;",
  "const model = tier === \"smart\" ? MODELS.smart : MODELS.fast; // the client sends a tier name, never a model id",
  "await openai.chat.completions.create({ model, max_tokens: 500, messages });",
].join("\n");

export const llm004: CodeRule = (facts) =>
  facts.handlers.filter((h) => h.kind !== "middleware").flatMap((h) =>
    llmCalls(h).flatMap((c): Finding[] => {
      const chosen = [...new Set(c.props.filter((p) => p.fromBody && PARAMS.has(p.key)).map((p) => p.key))];
      if (chosen.length === 0) return [];
      return [
        {
          ruleId: "LLM-004",
          severity: "low",
          confidence: confidenceFor(h, "medium"),
          file: c.file,
          line: c.line,
          message: `The client chooses ${chosen.join(", ")} for the LLM call. A caller can pick the most expensive model or the largest output. Map a tier name to a server-owned model and limits.`,
          fix: { type: "ts", code: FIX },
        },
      ];
    }),
  );
