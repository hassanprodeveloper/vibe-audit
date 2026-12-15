import type { Severity } from "../types.js";

export interface RuleMetadata {
  id: string;
  title: string;
  /** 1 ships at launch, 2 after launch, 3 is off by default (PRD section 7). */
  tier: 1 | 2 | 3;
  /** Default severity (PRD section 7); config can override it. */
  severity: Severity;
  /** What the rule detects. */
  description: string;
  /** Why a hit matters, in plain language. */
  whyItMatters: string;
  /** True when a rule with this ID is registered and produces findings today. */
  implemented: boolean;
  /** False for noisy Tier 3 rules: their findings are dropped unless config enables the rule or `allRules` is set. */
  defaultEnabled: boolean;
  /**
   * Standards mapping from research/02 section 5 where the crosswalk lists the rule. For rules the
   * crosswalk does not list, the mapping is the maintainers' nearest fit, not an official crosswalk.
   */
  standards: { owasp: string[]; cwe: string[]; nist: string[] };
}

type Row = [
  id: string, title: string, tier: 1 | 2 | 3, severity: Severity, implemented: boolean,
  description: string, whyItMatters: string, owasp: string[], cwe: string[], nist?: string[],
];

const rows: Row[] = [
  // 7.1 Entitlement and credit integrity in the database
  ["SUPA-008", "Credit RPC callable by anyone", 1, "critical", true,
    "A SECURITY DEFINER function that changes credits, balances, plans or roles and is executable by anon or authenticated users (no REVOKE EXECUTE, replayed to final migration state).",
    "Anyone holding the public anon key can call the function through the Supabase API and grant themselves credits or a plan.",
    ["A01:2025", "API1:2023", "API6:2023"], ["CWE-862", "CWE-284"], ["SP 800-53 AC-3", "SP 800-53 AC-6"]],
  ["SUPA-009", "Owner-writable privileged column", 1, "critical", true,
    "An UPDATE or INSERT policy lets the row owner set credits, plan, role or similar, with no guard trigger, column REVOKE or pinned WITH CHECK.",
    "A signed-in user can edit their own balance, plan or role with a single API call from the browser.",
    ["A01:2025", "API3:2023"], ["CWE-863", "CWE-285"], ["SP 800-53 AC-3", "SP 800-53 AC-6"]],
  ["SUPA-002", "Permissive RLS policy", 1, "critical", true,
    "USING (true) or WITH CHECK (true), anon writes, or a policy named for the service role without TO service_role or a role check.",
    "A policy that looks restricted by name but applies to every role exposes the table to every API caller.",
    ["A01:2025", "API1:2023"], ["CWE-863", "CWE-285"], ["SP 800-53 AC-3", "SP 800-53 AC-6", "SP 800-228 REC-API-12"]],
  ["SUPA-001", "Table reachable without RLS", 1, "critical", true,
    "A table reachable by anon or authenticated, taking GRANT and REVOKE into account, without row level security.",
    "Without RLS every row is readable and writable through the public API by anyone with the anon key.",
    ["A01:2025", "API1:2023"], ["CWE-862", "CWE-284"], ["SP 800-53 AC-3", "SP 800-228 REC-API-12", "SSDF PW.9.1"]],
  ["SUPA-003", "Policy checks only that the caller is authenticated", 1, "high", true,
    "A table with an owner column whose policy only checks auth.role() = 'authenticated' or auth.uid() IS NOT NULL instead of auth.uid() = owner.",
    "Any signed-in user can read or change every other user's rows.",
    ["A01:2025", "API1:2023"], ["CWE-639", "CWE-863"], ["SP 800-53 AC-3", "SP 800-228 REC-API-12.3"]],
  ["SUPA-011", "RPC missing from committed SQL", 1, "medium", true,
    ".rpc() calls to functions not defined in committed migrations, or no migrations committed.",
    "The security posture of the deployed function is unknown and can drift from the repository.",
    ["A01:2025"], ["CWE-862"], ["SP 800-53 AC-3"]],
  // 7.2 Stripe webhooks and checkout
  ["PAY-001", "Webhook does not verify the Stripe signature", 1, "critical", true,
    "A webhook acts on events without constructEvent, constructEventAsync or a hand-rolled HMAC with a timing-safe compare.",
    "Anyone can POST a forged event and trigger a grant or upgrade.",
    ["A08:2025", "ASVS V13.2.1 (nearest fit)"], ["CWE-345", "CWE-347"], ["SP 800-228 REC-API-11-2", "SP 800-53 SC-8 (analogy)"]],
  ["PAY-003", "Grant path without event-level dedupe", 1, "high", true,
    "A grant path with no dedupe on event id, session id or ledger key; check-then-act shapes are reported with medium confidence.",
    "Stripe delivers events at least once, so a redelivery can grant credits twice.",
    ["API6:2023", "ASVS V2.3.3 (nearest fit)"], ["CWE-294 (analogy)", "CWE-362"]],
  ["PAY-006", "Price or amount taken from the request", 1, "critical", true,
    "The amount, price or credit cost comes from the request body instead of a server catalog or Stripe price lookup.",
    "A buyer can choose their own price or cost.",
    ["A06:2025", "ASVS V2.3.2"], ["CWE-602"], ["SP 800-53 SI-10", "SP 800-228 REC-API-13"]],
  ["PAY-009", "Webhook swallows errors or runs after responding", 1, "medium", true,
    "A webhook returns 2xx after swallowing handler errors, or runs the handler after responding.",
    "Failed grants are never retried by Stripe, so paying customers are not credited.",
    ["A10:2025"], ["CWE-755"]],
  ["PAY-008", "Paywall enforced only in client code", 1, "medium", true,
    "A paywall or entitlement enforced in the browser while the paid data is readable through the Supabase client. Reported with medium confidence.",
    "Users can read paid data without paying by skipping the UI.",
    ["A01:2025", "API5:2023"], ["CWE-602", "CWE-862"]],
  ["PAY-005", "Entitlement granted from a success page", 1, "medium", true,
    "Entitlement granted from a checkout success page with no webhook confirmation or direct Stripe status check.",
    "A user can open the success URL without paying.",
    ["API6:2023", "ASVS V2.3.1", "A06:2025"], ["CWE-841", "CWE-345"], ["SSDF PW.1.1"]],
  // 7.3 Credit races
  ["RACE-001", "Read-then-write balance update", 1, "high", true,
    "A balance read followed by a write outside a transaction or atomic statement. Reported with medium confidence.",
    "Parallel requests can spend or grant the same balance twice.",
    ["A06:2025", "API6:2023"], ["CWE-362", "CWE-367"], ["SSDF PW.8.2"]],
  ["RACE-005", "Unsafe credit handling in client code or RPC", 2, "high", true,
    "Balance mutated from browser code, credit cost from the request body, an RPC missing a p_amount > 0 guard, or a fail-open credit check.",
    "Users can change their balance directly, spend negative amounts, or skip the check when it errors.",
    ["A06:2025", "API6:2023"], ["CWE-602", "CWE-20"], ["SP 800-53 SI-10"]],
  ["RACE-003", "No CHECK constraint on balance columns", 2, "medium", true,
    "No CHECK (balance >= 0) on balance or credit columns.",
    "Nothing in the database stops a balance from going negative.",
    ["ASVS V2.3.2"], ["CWE-20"], ["SP 800-53 SI-10 (analogy)"]],
  ["RACE-002", "Deduction after the paid call", 3, "low", true,
    "Credit deduction after the paid LLM call, or skipped on failure paths.",
    "Failures can give away paid calls for free. Evidence for this pattern is weak, so the rule is off by default.",
    ["API4:2023", "API6:2023", "LLM10:2025"], ["CWE-841", "CWE-770"]],
  ["RACE-004", "Atomic deduction fix template", 2, "low", false,
    "Fix template only: UPDATE ... SET credits = credits - $1 WHERE id = $2 AND credits >= $1 RETURNING.",
    "Documents the atomic form that the race rules recommend.",
    ["ASVS V2.3.3", "ASVS V2.3.4"], ["CWE-362", "CWE-367"]],
  // 7.4 LLM route abuse and Edge Function auth
  ["EDGE-001", "Edge Function without JWT verification doing privileged work", 1, "high", true,
    "An Edge Function with verify_jwt = false and no in-code signature or shared-secret check. The anon key is itself a valid JWT, so verify_jwt = true alone does not prove a signed-in user.",
    "Anyone on the internet can invoke privileged server code.",
    ["A01:2025", "API2:2023"], ["CWE-306", "CWE-862"], ["SP 800-53 AC-3", "SP 800-228 REC-API-11"]],
  ["EDGE-003", "Service-role client without auth check", 1, "high", true,
    "A handler uses a service-role client and never calls auth.getUser() or getClaims().",
    "The service role bypasses RLS, so every caller acts with full database rights.",
    ["A01:2025", "API5:2023"], ["CWE-862", "CWE-250"], ["SP 800-53 AC-6"]],
  ["SUPA-007", "User id taken from the request body", 1, "high", true,
    "user_id read from the request body instead of the verified session.",
    "Callers can act as any other user.",
    ["A01:2025", "API1:2023", "ASVS V8.3.1"], ["CWE-639", "CWE-602"], ["SP 800-53 AC-3", "SP 800-53 SI-10", "SSDF PW.5.1"]],
  ["LLM-001", "Unauthenticated LLM route", 1, "critical", true,
    "A route calls an LLM provider with no authentication, including anonymous proxies that forward arbitrary messages, model or system.",
    "Anyone can spend the owner's API budget.",
    ["A01:2025", "API2:2023", "LLM10:2025"], ["CWE-306", "CWE-862"], ["SP 800-53 AC-3", "SP 800-228 REC-API-11", "SP 800-228 REC-API-14"]],
  ["LLM-003", "No per-user quota or input bound on LLM route", 1, "high", true,
    "No per-user quota or budget check before the call, plus unbounded input size.",
    "A single signed-in user can run up the provider bill.",
    ["API4:2023", "LLM10:2025"], ["CWE-770", "CWE-400"], ["SP 800-53 SC-6 (analogy)", "SP 800-228 REC-API-15"]],
  ["LLM-002", "No rate limit on LLM route", 1, "medium", true,
    "No rate limit on an LLM route; severity is higher for anonymous or provider-key-bearing routes.",
    "Unthrottled callers can exhaust the budget quickly.",
    ["API4:2023", "API6:2023", "LLM10:2025"], ["CWE-770", "CWE-799", "CWE-400"], ["SP 800-53 SC-5", "SP 800-228 REC-API-15-1"]],
  ["LLM-004", "Client-chosen model or parameters", 3, "low", true,
    "The model or parameters from the client are passed through to the provider.",
    "Clients can select expensive models. Evidence is weak, so the rule is off by default.",
    ["API4:2023", "LLM10:2025"], ["CWE-602", "CWE-20", "CWE-770"], ["SP 800-53 SI-10", "SP 800-228 REC-API-13"]],
  // 7.5 Secrets and exposure
  ["SEC-001", "Stripe or Supabase secret in source or history", 2, "critical", true,
    "Stripe or Supabase secrets (sk_live_, rk_live_, sk_org_live_, sb_secret_, whsec_, service_role JWTs) in source or git history.",
    "A leaked secret key gives full access to the account it belongs to.",
    ["A02:2025", "API8:2023"], ["CWE-798", "CWE-540"], ["SP 800-53 IA-5(7)", "SSDF PS.1.1"]],
  ["SEC-006", "Service-role secret in SQL migrations or backup env files", 2, "critical", true,
    "A service-role JWT or secret embedded in SQL migrations (pg_cron or pg_net jobs) or in .env backup files.",
    "Committed service-role keys bypass every access rule.",
    ["A02:2025"], ["CWE-798", "CWE-540"], ["SP 800-53 IA-5(7)"]],
  ["SEC-004", "Secret-bearing .env committed", 2, "high", true,
    "A committed .env that holds secrets. It must not fire when the file holds only the public Supabase URL and publishable or anon key.",
    "Committed environment files leak credentials to everyone with repository access.",
    ["A02:2025"], ["CWE-540", "CWE-798"], ["SSDF PS.1.1", "SSDF PW.9.1"]],
  ["SEC-002", "Secret reaches the client bundle", 2, "critical", true,
    "Hardcoded literals, NEXT_PUBLIC_ or VITE_ secrets, or secrets passed as RSC props reaching client code.",
    "Anything in the client bundle is public.",
    ["A02:2025"], ["CWE-798", "CWE-522", "CWE-200"], ["SP 800-53 IA-5(7)", "SP 800-53 AC-6"]],
  ["SEC-005", "Secrets in built output", 2, "critical", false,
    "A secret scanner run over built output (.next/, dist/).",
    "Build output is what users download.",
    ["A02:2025"], ["CWE-200", "CWE-522"], ["SP 800-53 IA-5(7)"]],
  // 7.6 Other Tier 2/3 rules
  ["SUPA-005", "SECURITY DEFINER without pinned search_path", 2, "high", true,
    "A SECURITY DEFINER function without a pinned search_path, or a view that bypasses RLS without security_invoker.",
    "Privileged code can be redirected to attacker-controlled objects.",
    ["A01:2025"], ["CWE-863", "CWE-250"], ["SP 800-53 AC-6"]],
  ["SUPA-012", "Public SELECT on money or PII table", 2, "high", true,
    "Public SELECT (USING (true), TO anon) on a table with money or PII columns.",
    "Anonymous callers can read sensitive data.",
    ["A01:2025", "API3:2023"], ["CWE-200", "CWE-862"], ["SP 800-53 AC-3"]],
  ["NEXT-002", "Auth only in middleware", 2, "high", true,
    "Auth enforced only in middleware or proxy.ts while route handlers and Server Actions have no check of their own.",
    "Middleware matchers do not cover Server Actions, so unauthenticated calls reach them.",
    ["A01:2025", "API5:2023"], ["CWE-862"], ["SP 800-53 AC-3"]],
  ["NEXT-003", "Mass assignment with a service-role client", 2, "high", true,
    ".update(body) or .insert(body) with a service-role client in a route handler.",
    "Callers can set any column, including privileged ones.",
    ["A01:2025", "API3:2023"], ["CWE-915", "CWE-602"]],
  ["NEXT-001", "Next.js version vulnerable to CVE-2025-29927", 3, "high", true,
    "A Next.js version older than 15.2.3, 14.2.25, 13.5.9 or 12.3.5.",
    "The middleware authorization bypass applies to those versions.",
    ["A06:2025"], ["CWE-285"]],
  ["AUTH-001", "Admin gating only in client code", 2, "high", true,
    "Admin or role gating only in client code, with admin data reachable through RLS or RPC. Reported with medium confidence.",
    "Users can reach admin data by skipping the UI.",
    ["A01:2025", "API5:2023"], ["CWE-602", "CWE-862"]],
  ["AUTH-002", "Client-side credential comparison", 2, "high", true,
    "A client-side credential comparison or a localStorage auth flag.",
    "Anyone can edit the flag or read the credential in the bundle.",
    ["A07:2025"], ["CWE-602", "CWE-798"]],
  ["INPUT-001", "No server-side validation", 3, "low", true,
    "Request JSON written straight to the database. Off by default because it is noisy.",
    "Unvalidated input can break invariants.",
    ["A06:2025"], ["CWE-20"], ["SSDF PW.5.1"]],
  ["PAY-004", "Stripe create without idempotencyKey", 3, "low", true,
    "Stripe POST creates without an idempotencyKey. Fires on almost every project and means little, so it is off by default.",
    "Retries can create duplicate objects.",
    ["ASVS V2.3.3 (nearest fit)"], ["CWE-362 (analogy)"]],
  ["PAY-002", "Body parsed before verification", 3, "low", true,
    "The webhook body is parsed before the signature is verified (raw body lost).",
    "Verification fails closed, so this is a correctness issue more than a loss risk.",
    ["A08:2025"], ["CWE-345", "CWE-347"], ["SP 800-228 REC-API-13"]],
  ["PAY-007", "Hardcoded or client-exposed webhook secret", 3, "critical", true,
    "A hardcoded or client-exposed whsec_ value. Covered in practice by SEC-001.",
    "Whoever has the secret can forge webhooks.",
    ["A02:2025"], ["CWE-798"], ["SP 800-53 IA-5(7)"]],
  ["PAY-010", "Webhook secret or environment chosen by request data", 3, "medium", true,
    "The webhook secret or Stripe environment is selected from request data, such as a sandbox/live query parameter.",
    "An attacker can steer verification toward a secret they control.",
    ["A08:2025"], ["CWE-345"]],
  // Meta rules produced by the tool itself
  ["SUPPRESSION-001", "Suppression without a reason", 1, "medium", true,
    "An inline vibe-sentinel-ignore comment with no reason. It does not suppress anything.",
    "Silent suppressions hide real findings from reviewers.",
    [], []],
  // 7.8 Drift between migrations and the live database (slice 9, `scan --db-url`)
  ["DRIFT-001", "Policy differs between migrations and the live database", 1, "high", true,
    "A row level security policy exists in the live database but not in the committed migrations, or exists in migrations but is missing live.",
    "The deployed access rules are not the ones in the repository, so reviews and CI checks of the migrations say nothing about what is actually exposed.",
    ["A02:2025", "A01:2025"], ["CWE-16", "CWE-284"], ["SP 800-53 CM-3", "SP 800-53 CM-6"]],
  ["DRIFT-002", "RLS enabled in migrations but disabled live", 1, "critical", true,
    "A table has row level security enabled in the committed migrations but disabled in the live database.",
    "The repository looks safe while the deployed table is open to every caller of the public API.",
    ["A01:2025", "A02:2025"], ["CWE-862", "CWE-16"], ["SP 800-53 AC-3", "SP 800-53 CM-6"]],
  ["DRIFT-003", "Function privileges differ between migrations and the live database", 1, "high", true,
    "A function exists both in migrations and live, but its EXECUTE grants, SECURITY DEFINER flag or search_path differ.",
    "A function that migrations revoked from anon and authenticated can still be callable in production.",
    ["A01:2025", "A02:2025", "API5:2023"], ["CWE-862", "CWE-16"], ["SP 800-53 AC-3", "SP 800-53 CM-6"]],
  ["DRIFT-004", "Table or function live but absent from migrations", 1, "medium", true,
    "A table or function in an exposed schema exists in the live database but in no committed migration, so its security posture is unreviewed.",
    "Objects created by hand in a dashboard or SQL editor are never reviewed, versioned or recreated by CI.",
    ["A02:2025", "A01:2025"], ["CWE-16"], ["SP 800-53 CM-2", "SP 800-53 CM-3"]],
];

/** Tier 3 rules are off by default, except cheap and precise ones listed here. */
const TIER_3_DEFAULT_ON = new Set(["NEXT-001"]);

export const ruleMetadata: readonly RuleMetadata[] = rows.map(
  ([id, title, tier, severity, implemented, description, whyItMatters, owasp, cwe, nist = []]) => ({
    id, title, tier, severity, implemented, defaultEnabled: tier !== 3 || TIER_3_DEFAULT_ON.has(id), description, whyItMatters, standards: { owasp, cwe, nist },
  }),
);

const byId = new Map(ruleMetadata.map((m) => [m.id, m]));

export const getRuleMetadata = (id: string): RuleMetadata | undefined => byId.get(id);

const CWE_URL = (cwe: string): string | undefined => {
  const m = /^CWE-(\d+)/.exec(cwe);
  return m ? `https://cwe.mitre.org/data/definitions/${m[1]}.html` : undefined;
};

/** Reference strings for a rule, for example "CWE-862: https://cwe.mitre.org/data/definitions/862.html". */
export function referencesFor(id: string): string[] {
  const m = byId.get(id);
  if (!m) return [];
  return [
    ...m.standards.owasp.map((o) => `OWASP ${o}`),
    ...m.standards.cwe.map((c) => { const u = CWE_URL(c); return u ? `${c.replace(/ \(.*\)$/, "")}: ${u}` : c; }),
  ];
}
