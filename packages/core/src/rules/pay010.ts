import type { HandlerFacts } from "../ast/facts.js";
import type { Finding } from "../types.js";
import { GRANT_PRIVILEGED_KEY, confidenceFor, grantSites, isStripeWebhook, type CodeRule } from "./code-helpers.js";

const ENV_PARAM = /^["'](env|environment|mode|stripe_?env|stage)["']$/i;
const SANDBOX_SECRET = /(SANDBOX|TEST).*(SECRET|WEBHOOK)|(SECRET|WEBHOOK).*(SANDBOX|TEST)/i;
const LIVE_SECRET = /LIVE.*(SECRET|WEBHOOK)|(SECRET|WEBHOOK).*LIVE/i;

/** Name and line of the variable that holds a request-supplied environment (`searchParams.get("env")`). */
function requestEnvironment(h: HandlerFacts): { name: string; line: number } | undefined {
  const call = h.calls.find((c) => c.name === "get" && /searchParams|query|headers/.test(c.callee) && ENV_PARAM.test(c.args[0] ?? ""));
  if (!call) return undefined;
  const name = new RegExp(String.raw`(\w+)\s*=\s*[^;\n]*\.get\(\s*${call.args[0]!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).exec(h.text)?.[1];
  return name ? { name, line: call.line } : undefined;
}

/** Does the handler persist or filter by the environment, so sandbox rows stay separate from live ones? */
function environmentKept(h: HandlerFacts, name: string): boolean {
  const word = new RegExp(String.raw`\b${name}\b|\benvironment\b|\blivemode\b`);
  return h.dbOps.some((op) => word.test([...op.opArgs, ...op.chain.flatMap((c) => c.args), ...op.props.map((p) => `${p.key} ${p.text}`)].join(" ")));
}

function grantsEntitlement(h: HandlerFacts): boolean {
  return grantSites(h).length > 0 || h.dbOps.some((op) => op.op !== "select" && op.op !== "delete" && op.props.some((p) => GRANT_PRIVILEGED_KEY.test(p.key)));
}

export const pay010: CodeRule = (facts) =>
  facts.handlers.filter(isStripeWebhook).flatMap((h): Finding[] => {
    const env = requestEnvironment(h);
    if (!env) return [];
    const selectsSecret = h.envReads.some((e) => SANDBOX_SECRET.test(e.name)) && h.envReads.some((e) => LIVE_SECRET.test(e.name));
    if (!selectsSecret) return [];
    const escalated = grantsEntitlement(h) && !environmentKept(h, env.name);
    return [
      {
        ruleId: "PAY-010",
        severity: escalated ? "medium" : "low",
        confidence: confidenceFor(h, "medium"),
        file: h.file,
        line: env.line,
        message: escalated
          ? `The Stripe environment is chosen by the request (${env.name} from the query string) and the grant that follows does not record or filter by it, so a webhook signed with a leaked sandbox secret can upgrade a live account.`
          : `Info: the webhook picks its signing secret from request data (${env.name} from the query string, the sandbox/live shape Lovable generates). It cannot be forged without the matching secret, and the environment is stored with the data, but a leaked sandbox secret can still post to the live endpoint.`,
        fix: {
          type: "ts",
          code: "// Keep sandbox and live apart: store `environment` with every grant and filter reads by it,\n// or deploy separate endpoints per environment instead of switching on a query parameter.\nawait supabaseAdmin.from(\"subscriptions\").upsert({ ...row, environment: env }, { onConflict: \"stripe_subscription_id\" });",
        },
      },
    ];
  });
