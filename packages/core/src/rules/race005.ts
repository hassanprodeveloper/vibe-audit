import { sqlStatements } from "../ast/sqltext.js";
import type { HandlerFacts } from "../ast/facts.js";
import type { Finding } from "../types.js";
import { CREDIT_KEY, QUOTA_TABLE_RE, rpcName, type CodeRule } from "./code-helpers.js";

const SPEND_RPC = /deduct|spend|consume|use_|debit|charge|reserve|decrement|increment|add_|grant|refund/i;
const BALANCE_RPC = /(credit|balance|token)/i;
const COST_KEY = /amount|cost|credits?|cents|delta|quantity/i;
const AMOUNT_PARAM = /\bp_(amount|credits?|cents|delta|points|tokens|quantity|qty)\b|\b(amount|credits|delta)\s+(int|integer|bigint|numeric)\b/i;
const MUTATING_FN = /^(add|deduct|grant|refund|use|spend|consume|increment|decrement|credit|charge|debit|reserve|top)/i;
const BALANCE_UPDATE = /update\s+[\w."]+\s+set[\s\S]*?(credits?|balance|tokens?|quota)/i;

const escape = (s: string): string => s.replace(/[$]/g, "\\$&");

const FIX_COST = [
  "const COSTS = { basic: 1, premium: 4 } as const; // server-side price list",
  "const creditCost = COSTS[body.plan as keyof typeof COSTS];",
  "if (!creditCost) return new Response(\"Unknown plan\", { status: 400 });",
  "await supabase.rpc(\"deduct_credits\", { p_user_id: user.id, p_amount: creditCost });",
].join("\n");

const FIX_FAIL_CLOSED = [
  "if (fetchError) return Response.json({ error: \"Could not verify credits\" }, { status: 503 }); // fail closed",
].join("\n");

const FIX_BROWSER = [
  "// remove the browser write; spend credits only inside a server handler or a service-role-only RPC",
  "const { data, error } = await supabase.functions.invoke(\"generate\", { body: { prompt } });",
].join("\n");

function handlerFindings(h: HandlerFacts): Finding[] {
  const out: Finding[] = [];
  const base = { ruleId: "RACE-005", severity: "high" as const, confidence: h.unresolved.length > 0 ? ("low" as const) : ("high" as const), file: h.file };

  for (const e of h.errorBranches) {
    if (e.exits) continue;
    const read = h.dbOps.find(
      (o) =>
        o.op === "select" &&
        o.boundNames.some((n) => new RegExp(`\\b${escape(n)}\\b`).test(e.condition)) &&
        (QUOTA_TABLE_RE.test(o.table) || h.dbOps.some((w) => w.table === o.table && w.op === "update" && w.props.some((p) => CREDIT_KEY.test(p.key)))),
    );
    if (!read) continue;
    out.push({
      ...base,
      line: e.line,
      message: `Fail-open credit check: when reading ${read.table} fails (${e.condition}) the handler continues instead of returning, so an error lets the request skip the credit check.`,
      fix: { type: "ts", code: FIX_FAIL_CLOSED },
    });
  }

  for (const op of h.dbOps) {
    const p = op.props.find((x) => (op.op === "update" || op.op === "upsert") && CREDIT_KEY.test(x.key) && x.fromBody);
    if (p) {
      out.push({
        ...base,
        line: op.line,
        message: `The credit amount written to ${op.table}.${p.key} derives from the request body (${p.text.slice(0, 50)}), so the caller chooses its own cost. A negative or zero value grants credits.`,
        fix: { type: "ts", code: FIX_COST },
      });
    }
  }
  for (const c of h.calls) {
    const name = rpcName(c);
    if (!name || !SPEND_RPC.test(name) || !BALANCE_RPC.test(name)) continue;
    const p = c.props.find((x) => x.fromBody && COST_KEY.test(x.key));
    if (p) {
      out.push({
        ...base,
        line: c.line,
        message: `${name} is called with ${p.key} taken from the request body, so the caller chooses its own cost. A negative or zero value grants credits.`,
        fix: { type: "ts", code: FIX_COST },
      });
    }
  }
  return out;
}

function sqlFindings(facts: Parameters<CodeRule>[0]): Finding[] {
  if (facts.profile === "unknown") return [];
  const finalDefs = new Map<string, { file: string; line: number; params: string; body: string; name: string }>();
  for (const st of sqlStatements(facts.sqlFiles)) {
    const m = /^create\s+(?:or\s+replace\s+)?function\s+([\w."]+)\s*\(/i.exec(st.text);
    if (!m) continue;
    const name = m[1]!.replace(/"/g, "").replace(/^public\./i, "");
    const open = st.text.indexOf("(");
    let depth = 0;
    let close = open;
    for (let i = open; i < st.text.length; i++) {
      if (st.text[i] === "(") depth++;
      else if (st.text[i] === ")" && --depth === 0) {
        close = i;
        break;
      }
    }
    finalDefs.set(name, { file: st.file, line: st.line, params: st.text.slice(open + 1, close), body: st.text.slice(close + 1), name });
  }
  const out: Finding[] = [];
  for (const def of [...finalDefs.values()].sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1))) {
    const amount = AMOUNT_PARAM.exec(def.params);
    if (!amount || !MUTATING_FN.test(def.name) || !BALANCE_UPDATE.test(def.body)) continue;
    const param = (amount[0].match(/p_\w+|^\w+/) ?? [amount[0]])[0]!;
    const guard = new RegExp(`\\b${escape(param)}\\b\\s*(<=|<|>=|>|=|<>|!=)\\s*0|0\\s*(>=|<=|>|<)\\s*\\b${escape(param)}\\b`, "i");
    if (guard.test(def.body)) continue;
    out.push({
      ruleId: "RACE-005",
      severity: "high",
      confidence: "high",
      file: def.file,
      line: def.line,
      message: `RPC ${def.name} changes a balance by ${param} without checking ${param} > 0. A negative amount reverses the operation (a deduct becomes a grant).`,
      fix: {
        type: "sql",
        code: `if ${param} is null or ${param} <= 0 then\n  raise exception '${param} must be positive';\nend if;`,
      },
    });
  }
  return out;
}

export const race005: CodeRule = (facts) => {
  const out: Finding[] = [...facts.handlers.flatMap(handlerFindings)];

  for (const file of facts.clientFiles) {
    for (const op of file.dbOps) {
      if ((op.op === "update" || op.op === "upsert") && op.props.some((p) => CREDIT_KEY.test(p.key))) {
        out.push({
          ruleId: "RACE-005",
          severity: "high",
          confidence: "high",
          file: file.file,
          line: op.line,
          message: `Browser code writes a credit column on ${op.table}. Anyone can call the same API from the console and set their own balance; metering must happen on the server.`,
          fix: { type: "ts", code: FIX_BROWSER },
        });
      }
    }
    for (const rpc of file.rpcCalls) {
      if (SPEND_RPC.test(rpc.name) && BALANCE_RPC.test(rpc.name)) {
        out.push({
          ruleId: "RACE-005",
          severity: "high",
          confidence: "medium",
          file: file.file,
          line: rpc.line,
          message: `Browser code calls the balance-changing RPC ${rpc.name}. The caller controls its arguments (browser), so users can pick their own cost unless the function derives price server-side.`,
          fix: { type: "ts", code: FIX_BROWSER },
        });
      }
    }
  }
  return [...out, ...sqlFindings(facts)];
};
