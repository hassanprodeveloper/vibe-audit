import type { Finding } from "../types.js";
import { CREDIT_KEY, type CodeRule } from "./code-helpers.js";

const FIX = [
  "// one atomic statement; zero rows back means insufficient funds",
  "const { data, error } = await supabase.rpc(\"deduct_credits\", { p_user_id: user.id, p_amount: cost });",
  "-- SQL: update public.profiles set credits = credits - p_amount",
  "--       where id = p_user_id and credits >= p_amount returning credits;",
].join("\n");

const escape = (s: string): string => s.replace(/[$]/g, "\\$&");

export const race001: CodeRule = (facts) =>
  facts.handlers.flatMap((h): Finding[] =>
    h.dbOps.flatMap((write): Finding[] => {
      if (write.op !== "update" && write.op !== "upsert") return [];
      const reads = h.dbOps.filter((r) => r.op === "select" && r.table === write.table && r.order < write.order);
      if (reads.length === 0) return [];
      const names = new Set(reads.flatMap((r) => r.resultNames));
      const racy = write.props.find((p) => CREDIT_KEY.test(p.key) && [...names].some((n) => new RegExp(`\\b${escape(n)}\\b`).test(p.text)));
      if (!racy) return [];
      // compare-and-swap: the write is conditioned on the balance still matching what was read
      if (write.chain.some((l) => l.name === "eq" && CREDIT_KEY.test(l.args[0] ?? ""))) return [];
      const direction = /\+/.test(racy.text) ? "grant" : "spend";
      return [
        {
          ruleId: "RACE-001",
          severity: "high",
          confidence: "medium",
          file: h.file,
          line: write.line,
          message: `Read-then-write on ${write.table}.${racy.key} (${direction} path): the value is read in one query and written back from application code. Concurrent requests read the same balance, so one update is lost or both spend the same credits.`,
          fix: { type: "ts", code: FIX },
        },
      ];
    }),
  );
