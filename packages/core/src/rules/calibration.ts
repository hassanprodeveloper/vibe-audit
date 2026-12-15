import type { FindingCalibration, Severity } from "../types.js";

/**
 * Severity calibration and counterevidence per rule.
 *
 * The method (strongest case against each finding; fixed severity anchors; stated conditions that
 * move severity) is adapted from the methodology docs in BitterSecurity/Decepticon (Apache-2.0).
 * See docs/severity-calibration.md. Everything here is static text; nothing is computed or AI-generated.
 */
export interface RuleCalibration {
  /** The anchor this rule's default severity matches. A test requires it to equal the rule's default severity. */
  anchor: Severity;
  /** Why the default severity matches that anchor. */
  rationale: string;
  /** The strongest case that a finding from this rule is a false positive or overstated. */
  counterevidence: string;
  /** Facts that would justify a higher severity for a given finding. */
  raiseWhen: string;
  /** Facts that would justify a lower severity, or dismissing the finding. */
  lowerWhen: string;
}

/** Severity anchors for this tool's domain: money, entitlements and data reachable through the public API. */
export const SEVERITY_ANCHORS: Record<Severity, string> = {
  critical: "Anyone holding only the public anon key (or no credentials), or any reader of the source, can directly take money, credits, plans, roles or other users' data, or already holds a full secret.",
  high: "A signed-in user, or a caller who must meet one realistic precondition, can take or change entitlements or data; or a missing control makes the critical case likely.",
  medium: "Harm needs extra preconditions, only reduces reliability or reviewability, or is gated by another control that this scan cannot rule out.",
  low: "Hygiene or weak-evidence patterns with no demonstrated path to loss.",
};

export const calibration: Record<string, RuleCalibration> = {
  "SUPA-008": {
    anchor: "critical",
    rationale: "The anon key ships in every browser bundle, so a callable credit-granting function lets anyone mint credits or plans with one request.",
    counterevidence: "The function may only be reachable through a role the scan cannot see (a grant made outside the migrations), or it may check auth.uid() and the caller's own plan inside the body.",
    raiseWhen: "The function grants a paid plan or role, or the live database (scan --db-url) confirms the EXECUTE grant to anon.",
    lowerWhen: "The body rejects callers that are not the service role, or the live database shows EXECUTE revoked from anon and authenticated.",
  },
  "SUPA-009": {
    anchor: "critical",
    rationale: "A user can rewrite their own balance, plan or role from the browser with one authenticated API call.",
    counterevidence: "A guard trigger, column-level REVOKE or a policy WITH CHECK the scan could not parse may already pin the column, or the column may not actually carry entitlement meaning.",
    raiseWhen: "The column is a role or admin flag, or the app reads it to grant access without re-checking server-side.",
    lowerWhen: "The column is cosmetic or derived and recomputed from a trusted source, or a trigger rejects client writes.",
  },
  "SUPA-002": {
    anchor: "critical",
    rationale: "A policy that applies to every role exposes the table to anyone with the anon key.",
    counterevidence: "The table may hold intentionally public data (a catalog, public profiles), or the permissive policy may be shadowed by a RESTRICTIVE policy or revoked table grants.",
    raiseWhen: "The table holds PII, money or entitlements, or anon can write.",
    lowerWhen: "The table is intentionally public read-only data and anon has no write grant.",
  },
  "SUPA-001": {
    anchor: "critical",
    rationale: "Without RLS every row is readable and writable through the public API by anyone with the anon key.",
    counterevidence: "The table may be in a schema that is not exposed by the API, or access may be limited by REVOKE rules in a migration the scan could not replay.",
    raiseWhen: "The table holds PII, money or entitlements, or the live database confirms it is exposed.",
    lowerWhen: "The schema is not in the API's exposed schemas, or the live database shows RLS enabled.",
  },
  "SUPA-003": {
    anchor: "high",
    rationale: "Any signed-in user, which sign-up makes trivial, can read or change every other user's rows.",
    counterevidence: "A single-tenant or admin-only app where every authenticated user is trusted, or an owner check enforced in a separate policy or view.",
    raiseWhen: "Sign-up is open and the rows hold PII or money.",
    lowerWhen: "Sign-up is closed and all users are staff, or another policy already checks ownership.",
  },
  "SUPA-011": {
    anchor: "medium",
    rationale: "The deployed function's security is unknown, so risk is unquantified rather than demonstrated.",
    counterevidence: "The function may live in an extension, or in a migration directory outside the scanned root.",
    raiseWhen: "The function name suggests it changes credits, plans or roles. Run scan --db-url to check it.",
    lowerWhen: "The function is a built-in or extension function, or migrations are committed elsewhere.",
  },
  "PAY-001": {
    anchor: "critical",
    rationale: "A forged event reaches the grant path, so anyone who knows the URL can trigger an upgrade.",
    counterevidence: "Verification may happen in shared middleware, a wrapper or a gateway in front of the function that the scan does not follow.",
    raiseWhen: "The handler grants credits or plans directly from the event body.",
    lowerWhen: "An upstream gateway verifies the signature, or the handler re-fetches the object from Stripe by id before acting.",
  },
  "PAY-003": {
    anchor: "high",
    rationale: "Stripe delivers at least once, so a redelivery double-grants without any attacker.",
    counterevidence: "The grant may be idempotent by construction (set plan = X rather than credits += N), or deduped by a unique constraint the scan could not tie to the event.",
    raiseWhen: "The grant adds credits and the attacker can replay a captured signed event.",
    lowerWhen: "The write is a set-to-value, or a unique index on the event or session id makes the second insert fail.",
  },
  "PAY-006": {
    anchor: "critical",
    rationale: "The buyer chooses what to pay or what an action costs.",
    counterevidence: "The request value may be only a selector that is validated against a server catalog before use.",
    raiseWhen: "The server charges or grants exactly the request amount without a lookup.",
    lowerWhen: "The amount is checked against a server-side price or catalog before the charge or grant.",
  },
  "PAY-009": {
    anchor: "medium",
    rationale: "Paying customers are lost silently rather than an attacker gaining anything.",
    counterevidence: "Errors may be logged and retried by a queue or job outside the handler.",
    raiseWhen: "The failed event is the only record of the purchase.",
    lowerWhen: "A reconciliation job re-checks Stripe, or the handler enqueues work before responding.",
  },
  "PAY-008": {
    anchor: "medium",
    rationale: "Skipping the UI works only if the paid data is also readable through the client, which the scan infers rather than proves.",
    counterevidence: "RLS or an RPC may already restrict the paid data by plan in a way the scan could not link to the paywall.",
    raiseWhen: "A direct API read of the paid table succeeds for a free user (confirm with the exploit harness).",
    lowerWhen: "The paid data comes from an authorized server call, or RLS checks the plan.",
  },
  "PAY-005": {
    anchor: "medium",
    rationale: "A user opening the success URL gets the entitlement, but only if the grant really runs from that page.",
    counterevidence: "The page may only display state while a webhook does the grant, or it may verify the session with Stripe before writing.",
    raiseWhen: "The success page writes the plan or credits directly and the session id is not checked.",
    lowerWhen: "The success handler retrieves the Checkout Session from Stripe and checks payment_status.",
  },
  "RACE-001": {
    anchor: "high",
    rationale: "Parallel requests can spend or grant one balance twice, and any signed-in user can send parallel requests.",
    counterevidence: "A row lock, an advisory lock, a serializable transaction or a single-writer queue may serialize the sequence outside what the scan sees.",
    raiseWhen: "The value spent is paid for (LLM calls, credits) and no database constraint backs the balance.",
    lowerWhen: "The path is serialized (SELECT ... FOR UPDATE, an atomic UPDATE, a queue) or the amounts are trivial.",
  },
  "RACE-005": {
    anchor: "high",
    rationale: "Users can edit or skip the balance logic directly.",
    counterevidence: "The browser write may be rejected by RLS or a trigger, and the RPC guard may exist in a wrapper.",
    raiseWhen: "The balance is writable by the user (see SUPA-009) or a negative p_amount credits the caller.",
    lowerWhen: "RLS or a trigger blocks the write, or the RPC validates the amount upstream.",
  },
  "RACE-003": {
    anchor: "medium",
    rationale: "A missing constraint removes a safety net; it is not itself an exploit.",
    counterevidence: "Application code or an RPC may already keep the balance non-negative.",
    raiseWhen: "A race rule (RACE-001, RACE-005) also fires on the same column.",
    lowerWhen: "All writes go through one atomic RPC that enforces the bound.",
  },
  "RACE-002": {
    anchor: "low",
    rationale: "Evidence for this pattern is weak and the loss per event is one call.",
    counterevidence: "Charging after success is often the intended product behavior, so free failures may be by design.",
    raiseWhen: "Failures are attacker-triggerable at no cost against an expensive model.",
    lowerWhen: "Failures are rare or the call is cheap.",
  },
  "RACE-004": {
    anchor: "low",
    rationale: "A fix template; it reports nothing.",
    counterevidence: "Not applicable: this rule is planned and produces no findings.",
    raiseWhen: "Not applicable.",
    lowerWhen: "Not applicable.",
  },
  "EDGE-001": {
    anchor: "high",
    rationale: "Anyone on the internet can invoke privileged server code, but harm depends on what the function does.",
    counterevidence: "The function may do nothing privileged, or may verify the caller in a helper the scan did not follow. Note that verify_jwt = true is also satisfied by the public anon key.",
    raiseWhen: "The function uses the service role to write money, credits or plans.",
    lowerWhen: "The function is a public webhook that verifies its own signature, or does only public reads.",
  },
  "EDGE-003": {
    anchor: "high",
    rationale: "The service role bypasses RLS, so a missing caller check hands out full database rights.",
    counterevidence: "The handler may be reachable only from another trusted function, or may authenticate through a path the scan does not recognize.",
    raiseWhen: "The handler is internet-reachable and writes data.",
    lowerWhen: "The function is not exposed, or a shared secret or signature check exists in a helper.",
  },
  "SUPA-007": {
    anchor: "high",
    rationale: "Callers can act as any other user whose id they know or guess.",
    counterevidence: "The handler may compare the body id with the verified session id before use, or the id may be one the caller is entitled to name.",
    raiseWhen: "User ids are enumerable and the action reads or writes private data.",
    lowerWhen: "The id is checked against the session, or only the caller's own data is reachable.",
  },
  "LLM-001": {
    anchor: "critical",
    rationale: "Anyone can spend the owner's provider budget with no account.",
    counterevidence: "A gateway, WAF or per-IP limit in front of the function may cap abuse, and the route may be intentionally public with a small budget.",
    raiseWhen: "The route forwards arbitrary model, system or message content with the owner's key.",
    lowerWhen: "A hard provider-side spend cap exists and the endpoint is rate limited by IP at the edge.",
  },
  "LLM-003": {
    anchor: "high",
    rationale: "One signed-in user can run up the bill; sign-up is usually open.",
    counterevidence: "Quotas may be enforced by the provider key's budget, an API gateway or a billing plan limit outside the code.",
    raiseWhen: "Sign-up is open and input size is unbounded.",
    lowerWhen: "The provider key has a hard monthly cap that matches your tolerance.",
  },
  "LLM-002": {
    anchor: "medium",
    rationale: "Missing throttling speeds up abuse but does not create it on its own.",
    counterevidence: "Rate limiting may exist at the CDN, platform or gateway layer.",
    raiseWhen: "The route is anonymous or carries a provider key (the rule already raises these).",
    lowerWhen: "An edge rate limit applies to the route.",
  },
  "LLM-004": {
    anchor: "low",
    rationale: "Weak evidence; clients picking an expensive model is a cost issue, not a breach.",
    counterevidence: "The provider key may only have access to cheap models, or the value may be validated against an allowlist the scan missed.",
    raiseWhen: "The route is unauthenticated or the model list includes much costlier models.",
    lowerWhen: "An allowlist or the provider key's model scope limits the choice.",
  },
  "SEC-001": {
    anchor: "critical",
    rationale: "A leaked secret key gives full access to its account for anyone who can read the source or history.",
    counterevidence: "The value may be a test-mode key, a revoked key, a placeholder, or a documentation example.",
    raiseWhen: "The key is live-mode, is still active, and the repository is public.",
    lowerWhen: "The key is test-mode, already rotated or an obvious fixture.",
  },
  "SEC-006": {
    anchor: "critical",
    rationale: "A committed service-role key bypasses every access rule.",
    counterevidence: "The key may be a rotated one left in an old migration, or a local-development key.",
    raiseWhen: "The key is still valid for a production project.",
    lowerWhen: "The key is rotated, or belongs to a local Supabase stack.",
  },
  "SEC-004": {
    anchor: "high",
    rationale: "Everyone with repository access gets the credentials, but only if the file holds real secrets.",
    counterevidence: "The file may contain only placeholders or local-development values.",
    raiseWhen: "The repository is public or the secrets are live production keys.",
    lowerWhen: "The values are placeholders or local-only.",
  },
  "SEC-002": {
    anchor: "critical",
    rationale: "Anything in the client bundle is public, so the secret is effectively published.",
    counterevidence: "The variable name may be misleading: some NEXT_PUBLIC_ and VITE_ values are meant to be public (publishable keys, anon keys).",
    raiseWhen: "The value is a service-role, secret or webhook key.",
    lowerWhen: "The value is a publishable or anon key designed for the browser.",
  },
  "SEC-005": {
    anchor: "critical",
    rationale: "Built output is what users download. This rule is planned and reports nothing yet.",
    counterevidence: "Not applicable: this rule is planned and produces no findings.",
    raiseWhen: "Not applicable.",
    lowerWhen: "Not applicable.",
  },
  "SUPA-005": {
    anchor: "high",
    rationale: "A privileged function can be redirected to attacker-controlled objects, but that needs a schema the attacker can create objects in.",
    counterevidence: "Functions run by trusted roles only, or with no unqualified object references, are not practically redirectable.",
    raiseWhen: "The function is callable by anon or authenticated and references unqualified tables.",
    lowerWhen: "The function qualifies every object name or only trusted roles can call it.",
  },
  "SUPA-012": {
    anchor: "high",
    rationale: "Anonymous callers can read sensitive columns.",
    counterevidence: "Column names such as price or email may describe public catalog data, not private data.",
    raiseWhen: "The columns are PII, tokens or financial data.",
    lowerWhen: "The data is intentionally public, such as a price list.",
  },
  "NEXT-002": {
    anchor: "high",
    rationale: "Middleware does not cover Server Actions, so an unauthenticated call can reach them.",
    counterevidence: "The handler may call an auth helper the scan does not recognize, or the matcher may cover the action route.",
    raiseWhen: "The handler writes data or uses a service-role client.",
    lowerWhen: "Each handler checks the session itself, or the matcher demonstrably covers it.",
  },
  "NEXT-003": {
    anchor: "high",
    rationale: "A caller can set any column, including privileged ones, with the service role's reach.",
    counterevidence: "The body may be validated or filtered to an allowlist before it reaches the query.",
    raiseWhen: "The table has privileged columns such as role, plan or credits.",
    lowerWhen: "The body is parsed with a strict schema that strips unknown keys.",
  },
  "NEXT-001": {
    anchor: "high",
    rationale: "A published CVE with a known bypass of middleware authorization, but only if the app relies on middleware for auth.",
    counterevidence: "The deployed version may differ from the lockfile, the host may strip the bypass header, or auth may not rely on middleware.",
    raiseWhen: "Authorization is enforced only in middleware (see NEXT-002).",
    lowerWhen: "The platform blocks the x-middleware-subrequest header or every handler checks auth itself.",
  },
  "AUTH-001": {
    anchor: "high",
    rationale: "Users can reach admin data by skipping the UI, if the data really is reachable.",
    counterevidence: "RLS may already restrict the admin data by role in a way the scan could not link to the client check.",
    raiseWhen: "A direct API read as a normal user returns admin data.",
    lowerWhen: "RLS or an RPC checks the role.",
  },
  "AUTH-002": {
    anchor: "high",
    rationale: "Anyone can edit the flag or read the credential in the bundle.",
    counterevidence: "The check may be only a UI convenience in front of a real server check.",
    raiseWhen: "The client check is the only gate in front of privileged data or actions.",
    lowerWhen: "The server re-verifies every privileged request.",
  },
  "INPUT-001": {
    anchor: "low",
    rationale: "Noisy and without a demonstrated path to loss.",
    counterevidence: "Database constraints, RLS or types may already restrict the written values.",
    raiseWhen: "The written columns include privileged ones (see NEXT-003).",
    lowerWhen: "Constraints or policies enforce the invariants.",
  },
  "PAY-004": {
    anchor: "low",
    rationale: "Fires on almost every project; retries create duplicates only under failure.",
    counterevidence: "The SDK or a wrapper may add an idempotency key automatically.",
    raiseWhen: "The create call charges money and is retried on timeout.",
    lowerWhen: "The call is not retried, or a wrapper supplies a key.",
  },
  "PAY-002": {
    anchor: "low",
    rationale: "Verification fails closed, so it is a correctness issue, not a loss path.",
    counterevidence: "The body may be re-read as raw text before verification in a way the scan does not see.",
    raiseWhen: "The handler works around the failure by skipping verification (see PAY-001).",
    lowerWhen: "Verification demonstrably succeeds in production.",
  },
  "PAY-007": {
    anchor: "critical",
    rationale: "Whoever has the secret can forge any webhook.",
    counterevidence: "The value may be a test-mode secret, rotated, or a placeholder.",
    raiseWhen: "The secret is live-mode and the code is public.",
    lowerWhen: "The secret is test-mode or already rotated.",
  },
  "PAY-010": {
    anchor: "medium",
    rationale: "An attacker may steer verification, but only toward a secret that exists on the server.",
    counterevidence: "The switch may select between two server-held secrets, and sandbox events may grant nothing in production.",
    raiseWhen: "Sandbox events grant live entitlements.",
    lowerWhen: "The sandbox path writes to a separate database or grants nothing.",
  },
  "SUPPRESSION-001": {
    anchor: "medium",
    rationale: "Silent suppressions hide findings from reviewers; the tool treats the comment as not suppressing.",
    counterevidence: "The comment may be a leftover from another tool that uses the same marker.",
    raiseWhen: "The suppressed rule is critical.",
    lowerWhen: "The comment is unrelated to this tool.",
  },
  "DRIFT-001": {
    anchor: "high",
    rationale: "The deployed access rules differ from the reviewed ones, so migration reviews miss the real exposure.",
    counterevidence: "The difference may be a deliberate hotfix, an extension-managed policy or an ordering artifact of how the introspection normalizes SQL.",
    raiseWhen: "The live-only policy is permissive on a sensitive table.",
    lowerWhen: "The live policy is stricter than the migrations.",
  },
  "DRIFT-002": {
    anchor: "critical",
    rationale: "The repository looks safe while the live table is open to every caller of the public API.",
    counterevidence: "The introspected database may be a different environment from production.",
    raiseWhen: "The table holds PII, money or entitlements.",
    lowerWhen: "The connected database is a scratch or development copy.",
  },
  "DRIFT-003": {
    anchor: "high",
    rationale: "A function the migrations revoked can still be callable in production.",
    counterevidence: "The live difference may be in a role that has no external caller.",
    raiseWhen: "The function changes credits, plans or roles and anon can execute it.",
    lowerWhen: "The live grant is narrower than the migrations.",
  },
  "DRIFT-004": {
    anchor: "medium",
    rationale: "Unreviewed objects are an unknown, not a demonstrated exposure.",
    counterevidence: "The object may be created by an extension or platform feature, not by a person.",
    raiseWhen: "The object is a table with no RLS or a function that is executable by anon.",
    lowerWhen: "The object belongs to an extension or a managed schema.",
  },
};

export function getCalibration(id: string): RuleCalibration | undefined {
  return calibration[id];
}

/** The calibration text a finding carries, without the anchor (which always equals the rule's default severity). */
export function calibrationFor(id: string): FindingCalibration | undefined {
  const c = calibration[id];
  return c ? { rationale: c.rationale, counterevidence: c.counterevidence, raiseWhen: c.raiseWhen, lowerWhen: c.lowerWhen } : undefined;
}
