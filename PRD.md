# PRD: Billing and Entitlement Integrity Scanner for AI-Built SaaS

**Working name:** `vibe-sentinel-cli` (rename pending; `vibe-sentinel` is taken on npm, see section 14)

| | |
|---|---|
| Status | Draft v0.3 (re-prioritized against real-code frequency and incident evidence) |
| Date | 2026-12-15 |
| Owner | Hassan |
| Type | Open-source TypeScript CLI + GitHub Action |
| Niche | AI-built app production hardening and rescue (Lovable, Bolt, Cursor output) |
| Evidence base | `research/RESEARCH.md` (OSS tools), `02`–`10` (citations live there) |

**Changes from v0.2:**
- Rules are now tiered by how often they fired in 26 real public repos (`research/09`) and by incident evidence (`research/10`), not by how they sounded.
- Positioning is refined from "billing integrity" to "billing **and entitlement** integrity": where credits, plans, roles and API budget can be taken.
- Several rules are demoted (PAY-002, PAY-007, PAY-004, LLM-004). New rules are added from real patterns (SUPA-008/009, EDGE-003, and others).
- Lovable's two stacks (legacy Vite + Edge Functions, and TanStack Start on Workers since 2026-05-13) are now first-class targets.
- Slices are re-ordered to start with the deterministic SQL rules that fire most.

---

## 1. Summary

The tool statically analyzes Next.js, Vite/React, TanStack Start and Supabase codebases for the defects that let users take money, credits, plans or data from AI-built SaaS products: credit RPCs callable by anyone, balance and plan columns users can write themselves, forged or double-processed Stripe webhooks, non-atomic credit grants and deductions, unprotected LLM routes that burn the owner's API budget, and Supabase access-control mistakes. Each finding includes file and line evidence, severity, confidence, and a concrete SQL or TypeScript fix. Output is a terminal report, JSON, SARIF for GitHub code scanning, and a client-ready Markdown audit report.

It has two jobs:
1. **Product:** a credible open-source scanner developers run locally and in CI.
2. **Sales asset:** a repeatable tool the owner runs on a prospect's repo to produce evidence for a paid hardening engagement. Rescue audits are advertised at roughly $349–$1,500 and full fixes at roughly $6,000–$48,000 (`research/07`; vendor-advertised, not verified transactions).

## 2. Positioning

**"The CI check for how AI-built apps lose money and entitlements."** Billing and entitlement integrity is the product. Secret scanning and live-database lints are integrated, not rebuilt.

Why (details in `research/06`, `09`, `10`):

- **A direct competitor exists.** `buildwithdesi/vibeaudit` (MIT, 4 stars at retrieval, claims 107 broad rules, no SARIF output, no published Action; detection method unverified). We compete on depth in billing/entitlements, deterministic SQL analysis, SARIF and the Action, not breadth.
- **No OSS tool found** detects: owner-writable credit/plan/role columns, credit-granting SECURITY DEFINER RPCs without REVOKE, webhook grant paths without event-level dedupe, client-controlled price, or SQL balance races.
- **Lovable's own scanner is the real incumbent for beginners.** We are positioned as the deterministic, repo-level, fail-the-build complement ("what a platform scan can't be"), citing Lovable's own statements that its scan can't guarantee security. We do not disparage it, and we avoid claiming it only checks that RLS exists (Lovable's blog now describes policy-gap detection).
- **Differentiators validated on real code (`research/09`):** security-definer credit RPCs with no REVOKE appeared in about 10 of 19 credit-bearing repos; permissive `FOR ALL USING (true)` policies named "Service role..." without `TO service_role` in 9 of 24 repos with SQL; owner-updatable credit or plan columns in 8 of 19.

**Evidence discipline (binding on all marketing and README text):**
- Documented losses are mostly **exposed or leaked API keys and unprotected LLM paths** (Gemini bills of $82,314, €54k and $67k from exposed keys; METR about $600k over three weeks), plus RLS exposure (CVE-2025-48757, disputed by Lovable; Moltbook per Wiz).
- Webhook forgery, credit races and entitlement tampering are **proven vulnerability classes** (Stripe bounty for a discount redeemed 30 times in parallel; 2026 webhook-verification CVEs in n8n, a WooCommerce plugin and an LLM gateway), but **no verified vibe-coded victim was found**. Describe them that way, never as mass incidents.
- Prevalence figures in this niche are mostly vendor-grade. Do not quote "170/1,645", "1 in 5", "80%" or "7.1%" without provenance. Safest citations: Lovable's own docs, the CVE, The Register, The Next Web, Wiz, OWASP.
- The sample (26 public repos) is biased toward repos that already have credits, Stripe and LLM calls; frequencies are not population estimates.

## 3. Problem

AI builders ship working demos fast and repeatedly produce the same production defects:

- Credit-granting or balance-changing database functions callable by `anon`/`authenticated` because they are `SECURITY DEFINER` with no `REVOKE`.
- Owner-scoped UPDATE policies on tables that also hold `credits`, `plan` or `role`, so users edit their own balance, plan or role.
- Permissive policies (`USING (true)`) with names like "Service role can manage X" but no `TO service_role`, which opens the table to everyone.
- Stripe webhooks that skip verification, or whose grant path has no event-level dedupe, so at-least-once delivery double-grants credits. Error-swallowing handlers lose events.
- Prices or credit costs taken from the request body; balances mutated from browser code.
- Read-then-write credit updates that parallel requests can race, and fail-open credit checks.
- LLM routes (often Edge Functions with `verify_jwt = false`) with no auth, quota or rate limit.
- Paywalls and admin gates enforced only in React.

## 4. Goals and Non-Goals

### Goals
- G1. Detect the Tier 1 rules (section 7) with a false-positive rate below 15% on the benchmark corpus. Race and dedupe findings carry explicit `confidence`.
- G2. Every finding includes evidence, severity, confidence, impact statement and a concrete fix.
- G3. Scan about 2,000 files in under 30 s in static mode with no database. Data-flow degrades to `confidence: low` when imports can't be resolved (research measured 54% callee resolution without installed dependencies); one-hop import resolution is required because auth is often in custom helpers.
- G4. Ship `npx` CLI and a reusable GitHub Action with SARIF, annotations, severity gate and baseline.
- G5. Produce a client-ready `audit-report.md` and ship `sample-audit-report.md` on a vulnerable starter app.
- G6. Be the best **static** analyzer for Supabase migrations (RLS, policies, grants, definer functions, final-state replay across repeated and dropped policies).
- G7. Treat repo-versus-database drift as a headline feature: Lovable's git sync does not deploy changed Edge Functions or run new migration files (`research/07`).

### Non-Goals (v1)
- Not a general SAST tool, pentest or generic secret scanner.
- No auto-fix writing to production; fixes are printed or written as patch and migration files only.
- Not Firebase/Firestore, Base44, Convex, Auth.js, Clerk-only, Lemon Squeezy or Paddle (see section 14 for the v2 candidates).
- No hosted SaaS or dashboard. No scanning of arbitrary live sites.
- Does not replicate splinter's full lint list; vendors the relevant lints for live mode.
- Does not try to detect inverted business logic (non-goal for static analysis).

## 5. Users and Use Cases

| Persona | Need | Primary use |
|---|---|---|
| Founder with a Lovable/Bolt app | "Can someone take my credits or run up my API bill?" | Scan, read the report, paste fixes into their AI tool |
| Freelance rescue engineer (owner) | Fast, credible evidence on a sales call | Run on a cloned prospect repo, export the report |
| Dev team using Cursor | Prevent regressions | GitHub Action on every PR |
| Agency / consultant | Branded deliverable | Markdown report with client name |

## 6. Product Scope: Surfaces

1. **CLI:** `scan`, `report`, `explain <rule-id>`, `init`, later `exploit` (opt-in).
2. **GitHub Action:** composite first; SARIF, PR summary, severity gate, baseline.
3. **Library:** `scan(path, config)` returning typed findings.
4. **Docs and sample:** README, rule reference, vulnerable starter app, `sample-audit-report.md`.

**Project profiles (auto-detected):**
- `lovable`: `lovable-tagger`, `src/integrations/supabase/client.ts`, `supabase/functions/**`, `supabase/config.toml`; or TanStack Start (`@tanstack/react-start`, `createServerFn`, `*.server.ts`, wrangler config). Both layouts, and mixed, are one profile.
- `bolt`: `.bolt/prompt`; Stripe webhooks typically in Supabase Edge Functions (Deno), not Next routes.
- `next`: App Router and Pages Router, including `proxy.ts` (Next 16).
- `cursor`: hint only.
Other layout fingerprints (for example `.lovable/`) are unverified and only used as hints.

## 7. Rule Catalog

**Tiers.** Tier 1 ships at launch and drives the sample report. Tier 2 ships after launch. Tier 3 is off by default. Every rule ships with vulnerable and safe fixtures built from real shapes in `research/09` (re-created synthetically, since most source repos carry no license).

"Real-code frequency" is from the 26-repo sample in `research/09` and is directional only.

### 7.1 Entitlement and credit integrity in the database (Tier 1, Core)

| ID | Rule | Detection | Severity | Real-code signal |
|---|---|---|---|---|
| SUPA-008 | `SECURITY DEFINER` function that changes credits, balances, plans or roles, executable by `anon`/`authenticated` (no `REVOKE`, no in-body `auth.uid()`/role check) | SQL parse of function bodies and grants; replay migrations to final state | Critical | about 10 of 19 credit repos |
| SUPA-009 | Owner-writable privileged columns: an UPDATE/INSERT policy lets the row owner set `credits`, `plan`, `role` or similar, with no trigger, column revoke, or pinned `WITH CHECK` | Column plus policy cross-analysis | Critical | 8 of 19 credit repos; also the "self-writable role" pattern |
| SUPA-002 | Permissive policy: `USING (true)`/`WITH CHECK (true)`, anon writes, or a policy **named** "service role..." with no `TO service_role` or role check | SQL parse of `CREATE POLICY`, final-state replay | Critical | 9 of 24 repos with SQL |
| SUPA-001 | Table reachable by `anon`/`authenticated` without RLS | Parse `CREATE TABLE`, `ENABLE ROW LEVEL SECURITY` **and GRANT/REVOKE** | Critical | Supabase stops auto-granting new `public` tables on existing projects from 2026-10-30, so grants matter |
| SUPA-003 | Owner-column table whose policy only checks "authenticated" (`auth.role() = 'authenticated'`, `auth.uid() IS NOT NULL`) instead of `auth.uid() = owner` | Policy plus column analysis | High | Redefined: the plain "not scoped" form fired about 0 times; this named variant is the most-cited miss of Lovable's scan (`research/07`) |
| SUPA-011 | RPC called from code but not defined in committed SQL, or no migrations committed (unknown security posture and drift) | Cross-reference `.rpc()` calls with migrations | Medium | 8 of 26 repos |

Corrections already folded in: RLS enabled with no policy is deny-all and INFO in Supabase's own lint, so it is not flagged as Critical.

### 7.2 Stripe webhooks and checkout (Tier 1, Core)

Must scan Next route handlers **and** Deno Edge Functions (`supabase/functions/**`, `Stripe.createFetchHttpClient`, `constructEventAsync`, `req.text()`) **and** TanStack server routes.

| ID | Rule | Detection | Severity | Notes |
|---|---|---|---|---|
| PAY-001 | Webhook acts on events without verifying the signature | Recognize verification primitives: `constructEvent`/`constructEventAsync` **and** hand-rolled HMAC with timing-safe compare. A vulnerable twin checks only header presence | Critical | 3 of 25 webhooks verify without `constructEvent`, including Lovable's managed `payments-webhook`; a naive rule would false-positive |
| PAY-003 | Grant path with no event-level dedupe | Accept real dedupe shapes: literal `event.id`, session id, ledger unique key, unique-insert with `23505`, derived idempotency key inside an RPC. Flag check-then-act as `confidence: medium` | High | Only about 8 of 25 dedupe on `event.id` literally; framing is accidental double grants from at-least-once delivery, not attacker replay |
| PAY-006 | Amount, price or credit cost taken from the request body rather than a server catalog or Stripe price lookup | AST data-flow | Critical | Rare in the sample but high impact |
| PAY-009 | Webhook returns 2xx after swallowing handler errors, or runs the handler after responding (lost events) | AST | Medium | New (seen in 2 repos) |
| PAY-008 | Paywall or entitlement enforced only in client code while the paid data is readable via the Supabase client | `src/**` plus policies | Medium (`confidence: medium`) | New; evidence is vendor-level (n=2 audited apps) |
| PAY-005 | Entitlement granted from a success page with no webhook confirmation | Heuristic | Medium | Reframed: webhook plus success page, or checking status directly with Stripe (Lovable's default), are acceptable designs |

### 7.3 Credit races (Tier 1 for grants, Tier 2 for the rest)

| ID | Rule | Detection | Severity | Notes |
|---|---|---|---|---|
| RACE-001 | Read-then-write balance update outside a transaction or atomic statement | AST: select then update on the same table/column | High | Racy updates are mostly in **grant** paths (webhooks, admin grants); most spend paths already use locking or atomic RPCs. Ship `confidence: medium` |
| RACE-005 | Balance mutated from browser code; credit cost from the request body; RPC missing a `p_amount > 0` guard; fail-open credit check (error fetching the balance means continue) | AST and SQL | High | New, from 4 repos |
| RACE-003 | No `CHECK (balance >= 0)` on balance or credit columns | SQL parse | Medium | Cheap and reliable |
| RACE-002 | Deduction after the paid LLM call, or skipped on failure paths | AST ordering | Low | Tier 3: weak evidence |
| RACE-004 | Fix template only: `UPDATE ... SET credits = credits - $1 WHERE id = $2 AND credits >= $1 RETURNING` | | n/a | |

### 7.4 LLM route abuse and Edge Function auth (Tier 1, Core)

| ID | Rule | Detection | Severity | Notes |
|---|---|---|---|---|
| EDGE-001 | Edge Function with `verify_jwt = false` and no in-code signature or shared-secret check, doing privileged work | `supabase/config.toml` plus function AST. An absent block is treated per Lovable's actual default (**verify against real exports first**) | High | 28% of Edge functions set `verify_jwt = false`; finding text must note that the anon key is itself a valid JWT, so `verify_jwt = true` alone doesn't prove a signed-in user |
| EDGE-003 | Handler uses a service-role client and never calls `auth.getUser()`/`getClaims()` | AST with one-hop import resolution (auth often lives in helpers) | High | New |
| SUPA-007 | `user_id` taken from the request body instead of the verified session | AST | High | |
| LLM-001 | Route calls an LLM provider with no authentication; includes anonymous passthrough proxies that forward arbitrary `messages`/`model`/`system` | AST, one-hop helper resolution | Critical | Highest-yield LLM rule on the Lovable stack; documented cost losses come from exposed keys and unprotected paths |
| LLM-003 | No per-user quota or budget check before the call, plus unbounded input size | AST | High | Redefined: `max_tokens` doesn't affect Anthropic rate limits and OpenAI deprecated it for `max_completion_tokens` |
| LLM-002 | No rate limit on the route | AST and dependency heuristics | Medium | Fires on 84% of handlers as written, so it needs a severity model (higher for anonymous or provider-key-bearing routes) before launch |
| LLM-004 | Client-chosen `model` or parameters passed through | Data-flow | Low | Tier 3: weak evidence |

### 7.5 Secrets and exposure (Tier 2, Integrated)

| ID | Rule | Detection | Severity | Notes |
|---|---|---|---|---|
| SEC-001 | Stripe/Supabase secrets in source or history | **Integrate gitleaks output**, or ship a minimal rule set for `sk_live_`, `rk_live_`, `sk_org_live_`, `sb_secret_`, `whsec_` and service_role JWTs | Critical | 0 Stripe/LLM key literals in the sample; do not build generic detection |
| SEC-006 | Service-role JWT or secret embedded in SQL migrations (`pg_cron`/`pg_net` jobs) or in backup env files (`.env*.backup`, `.bak`) | File and SQL scan | Critical | New; real finding class (2 of 26) |
| SEC-004 | `.env` committed | File and git check | High | **Must not fire** when the file holds only the public Supabase URL and publishable/anon key (Lovable requires it committed). Decode JWT-shaped values and flag only `service_role` |
| SEC-002 | Secret reaches the client bundle: hardcoded literals, `NEXT_PUBLIC_`/`VITE_` secrets, secrets as RSC props | AST | Critical | Next.js replaces non-public env vars with an empty string, so importing one is not a value leak; low frequency until tracing into client modules works |
| SEC-005 | Secrets in built output | Run the secret scanner over `.next/`/`dist/` | Critical | Documented, not built bespoke |

### 7.6 Other Tier 2/3 rules

| ID | Rule | Tier | Severity | Notes |
|---|---|---|---|---|
| SUPA-005 | `SECURITY DEFINER` without pinned `search_path`; views bypassing RLS without `security_invoker` | 2 (live mode reuses splinter) | High | |
| SUPA-012 | Public SELECT (`USING (true)`, `TO anon`) on a table with money or PII columns | 2 | High | New |
| NEXT-002 | Auth enforced only in middleware/`proxy.ts`; route handlers and Server Actions lack their own check | 2 | High | Matchers don't cover Server Actions; needs allow-lists |
| NEXT-003 | Mass assignment: `.update(body)`/`.insert(body)` with a service-role client in a route handler | 2 | High | New |
| NEXT-001 | Next.js version vulnerable to CVE-2025-29927 (fixed in 15.2.3, 14.2.25, 13.5.9, 12.3.5) | 3 (Basic) | High | 1 of 12 Next repos |
| AUTH-001 | Admin or role gating only in client code, with admin data reachable via RLS or RPC | 2 (`confidence: medium`) | High | New |
| AUTH-002 | Client-side credential comparison or a `localStorage` auth flag | 2 | High | New; the named pattern from the Wiz write-up |
| INPUT-001 | No server-side validation (request JSON written straight to the DB) | 3, off by default | Low | New; noisy |
| PAY-004 | Stripe POST creates without `idempotencyKey` | 3, off by default | Low | Fires about 100% and means little |
| PAY-002 | Body parsed before verification (raw body lost) | 3, cheap check | Low | 0 of 25; fails closed, so weak as a loss risk |
| PAY-007 | Hardcoded or client-exposed `whsec_` | 3 | Critical if hit | 0 of 26; covered by SEC-001 |
| PAY-010 | Webhook secret or Stripe environment chosen by request data (sandbox/live switch by query param) | 3 | Medium | Verify exact source before shipping |

### 7.7 Output, configuration and reporting
- **Formats:** `pretty`, `json`, `sarif`, `markdown`.
- **Finding schema:** `id`, `ruleId`, `severity`, `confidence`, `file`, `line`, redacted `snippet`, `message`, `whyItMatters`, `fix`, `references` (OWASP, CWE per `research/02`).
- **Config:** `vibe-sentinel.config.ts`/`.json`: enable/disable rules, severity overrides, ignores, profile override; inline suppression requires a reason.
- **Baseline:** existing debt doesn't fail CI; new findings do.
- **Exit codes:** 0 clean, 1 findings at or above `--fail-on`, 2 tool error.
- **Report (`--format markdown`) as audit artifact:** executive summary, risk score, findings table, per-finding evidence, repro (for example an anon-key probe) and fix SQL/TS, before/after comparison. Built so agencies and founders can hand it over.
- Secrets are always redacted (first 4 and last 2 characters).

### 7.8 Drift and live introspection (headline feature)
- **Static drift (slice 6):** `.rpc()` calls to functions missing from migrations (SUPA-011), no migrations committed, repeated or later-dropped policies replayed to final state.
- **Live drift (slice 9, `--db-url`, opt-in):** vendor splinter's lint SQL; read-only transaction; refuse superuser or write-capable roles; diff deployed policies, grants and functions against migrations.

### 7.9 Exploit reproduction harness (`exploit`, opt-in, slice 9)
Safety-gated and run only against local or staging targets the user owns. Webhook (unsigned/forged), race (N concurrent requests, compare final balance), and two-account IDOR/entitlement (user A and user B via supabase-js, including "can B set their own credits"). Never runs in the Action; refuses non-local hosts without an explicit ownership flag; ships with a responsible-use policy.

## 8. Technical Approach

**Runtime:** TypeScript, ESM, Node 22+ (Node 20 is no longer available on GitHub Actions). Build with **tsdown** (tsup says it is unmaintained), vitest, pnpm workspace.

**Key decisions (`research/05`):**
- **Engine:** custom, on **ts-morph behind a facts interface** so the parser can be swapped (TypeScript 7 shipped without a JS compiler API; ts-morph bundles TS 6.0.2). Not built on Semgrep (rules license bars redistribution in competing tools, CE taint is single-function, no npm package); may become an optional companion.
- **SQL:** libpg-query (WASM) → a `Schema` model (tables, columns, RLS, policies, grants, functions, roles) built by **replaying migrations to final state** (handles re-emitted and dropped policies).
- **Live:** vendored splinter SQL in a read-only transaction, same `Schema` model.
- **Secrets:** integrate gitleaks or a minimal Stripe/Supabase rule set.
- **Rules:** TypeScript functions with plain-data metadata, tested with `ruleid:`/`ok:` fixture annotations, **recognizing multiple safe shapes** (the corpus shows hand-rolled HMAC, ledger keys, RPC-internal idempotency). Unresolved imports downgrade to `confidence: low`, never silently dropped.
- **Action:** composite first. **Privacy:** local-only, no telemetry, no upload. Deterministic output ordering.

```
packages/
  core/      scan(path, config) → Finding[]
    project/   discovery, profile detection (lovable|bolt|next), env graph
    ast/       ts-morph facts: handlers (Next, Edge/Deno, TanStack), calls, ordering, one-hop resolution
    sql/       libpg-query → Schema model with final-state replay
    db/        optional read-only introspection (vendored splinter)
    rules/     supa/, pay/, race/, edge/, llm/, sec/, next/, auth/
    report/    pretty, json, sarif, markdown
  cli/  action/  exploit/
fixtures/    vulnerable and safe sample per rule, from real shapes
examples/    vulnerable-lovable-saas
```

## 9. Deliverables That Sell

1. **`examples/vulnerable-lovable-saas`:** a deliberately vulnerable Lovable-style app (Vite + Edge Functions, Supabase, Stripe, credits, LLM call) seeding every Tier 1 rule. Fake keys only, clear warning banner.
2. **`sample-audit-report.md`** linked from the README, generated by the tool and annotated:
   - Executive summary and before/after risk score.
   - **Lead story:** a user sets their own `credits` or `plan` (SUPA-009); calls a credit RPC they shouldn't (SUPA-008); a double-processed webhook grants credits twice (PAY-003); an unauthenticated Edge Function drains the LLM budget (LLM-001/EDGE-001).
   - Two-account reproduction with exact commands and outputs (slice 9).
   - Exact SQL migrations (REVOKE, pinned policies, atomic RPC, idempotency table, `CHECK`) and TS diffs.
   - After-scan showing findings resolved.
3. **README:** demo, quickstart, rule table, authority citations (OWASP Top 10 2025 A01, API Top 10 2023 API1/API4/API6, LLM Top 10 2025 unbounded consumption, CWE Top 25 2025, NIST SP 800-228-upd1; see `research/02`), the evidence-discipline wording from section 2, and the sales-call workflow.
4. **Rule reference pages:** vulnerable, safe, fix, standards mapping.

## 10. Success Metrics

| Metric | Target |
|---|---|
| Recall on seeded corpus (starter app and fixtures) | 100% of seeded Tier 1 issues |
| Head-to-head against `vibeaudit` on the same fixtures | Documented; we detect every Tier 1 rule it misses |
| False-positive rate on 20+ public AI-generated repos, pinned to commit SHAs, manually triaged | Below 15% |
| Safe-shape fixtures that must NOT fire (hand-rolled HMAC webhook, public-only committed `.env`, public newsletter function) | 0 false positives |
| Scan time, typical repo, static mode | Under 30 s |
| Clone to shareable report | Under 2 minutes |
| GitHub stars / weekly installs after 90 days | 500+ / 1,000+ |
| Audit leads attributable to the tool (owner-tracked) | 5+ in 90 days |

## 11. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| `vibeaudit` is stronger than its star count suggests | Slice 0 teardown; compete on entitlement depth, SQL replay, SARIF, Action |
| Lovable's built-in scanner improves and covers more | Position as the deterministic, repo-level CI complement; drift detection and payments depth are what a platform scan can't do |
| Lovable and platforms change generated output quickly (TanStack Start shift in 2026) | Rules key on Supabase, Stripe and Deno APIs, profiles are hints, fixtures pinned to SHAs |
| False positives from non-standard safe shapes (hand-rolled HMAC, RPC-internal dedupe, custom auth helpers) | Multiple safe-shape recognizers, one-hop resolution, confidence levels, mandatory "must not fire" fixtures |
| Static race/dedupe detection is noisy | `confidence: medium/low`, optional dynamic confirmation in slice 9 |
| Evidence is thin for billing incidents; Reddit/HN/Discord sources were unreachable | Evidence-discipline rules in section 2; revisit when better sources are available |
| Sample bias in `research/09` | Treat frequencies as directional; grow the corpus as part of slice 0 and slice 10 |
| ts-morph long-term outlook | Facts interface isolates the parser |
| Name collision on npm and GitHub | Decide and reserve a new name before first publish |
| Prospect's secrets / live DB credentials | Redaction everywhere, local-only, read-only transaction, refuse superuser |
| Misuse of the exploit harness | Opt-in, local/staging only, ownership flag, excluded from Action, responsible-use policy |
| Unverified research citations (some were search snippets only) | Spot-check every URL before it appears in the README |
| "Audit" liability | Report disclaimer: automated, not a guarantee, not a manual review |

## 12. Delivery Plan: Vertical Slices

Each slice is end to end (CLI to detection to output), demoable, and split into small commits. Order follows real-code yield: deterministic SQL rules first, then webhooks and Edge Functions.

| # | Slice | Outcome |
|---|---|---|
| 0 | **Teardown and empirical checks (research, no product code)** | Run `vibeaudit` on candidate fixtures. Verify against real exported Lovable repos: default `verify_jwt` when absent, whether the generated Stripe webhook uses `constructEventAsync`, `client.ts` on TanStack Start, whether `.lovable/` exists. Choose the name. Pin the benchmark corpus to SHAs |
| 1 | **Walking skeleton + credit RPC and column exposure (SUPA-008, SUPA-009)** | `npx` scan of migrations builds the Schema model (final-state replay), flags credit-granting definer RPCs without REVOKE and owner-writable `credits`/`plan`/`role` columns, prints SQL fixes, sets the exit code. Includes monorepo, CI, fixture harness, JSON output |
| 2 | **Stripe webhooks across stacks (PAY-001, PAY-003, PAY-009)** | Next route, Deno Edge Function and TanStack server-route webhooks; recognizes hand-rolled HMAC and ledger/RPC dedupe shapes; SARIF output lands here |
| 3 | **Policies and RLS (SUPA-001, SUPA-002, SUPA-003, SUPA-011)** | Grants-aware RLS, service-role-named permissive policies, authenticated-only policies, RPC-not-in-migrations drift |
| 4 | **Edge Function auth and LLM abuse (EDGE-001, EDGE-003, SUPA-007, LLM-001, LLM-002, LLM-003)** | `verify_jwt` and in-code auth with one-hop resolution; anonymous and unbounded LLM routes; LLM-002 with a severity model |
| 5 | **GitHub Action** | Composite Action with PR annotations, severity gate, baseline |
| 6 | **Credit races and price tampering (RACE-001, RACE-003, RACE-005, PAY-006)** | Grant-path races, client-trusted amounts, browser-side balance writes, fail-open checks, atomic RPC fix template |
| 7 | **Secrets and hygiene (SEC-001/004/006, SEC-002, NEXT-002/003, AUTH-001/002)** | gitleaks integration or minimal rules, public-only `.env` exemption, service-role JWT in migrations, client-side gating |
| 8 | **Markdown audit report + before/after diff** | Client-ready report with risk score and repro snippets |
| 9 | **Live introspection, drift and exploit harness** | Vendored splinter lints, repo-vs-database drift, webhook/race/two-account reproduction with safety gates |
| 10 | **Starter app, sample report, docs launch** | Sales asset, README with evidence discipline, rule docs, demo, npm publish |

Minimum credible launch: slices 0–4, 6 and 10. Slice 10's sample report grows incrementally as each slice adds its section.

## 13. Out of Scope for This Document
Pricing and packaging of the paid audit is a business decision. Market context: advertised rescue audits of about $349–$1,500 (vendor pricing); Triple Minds' $499 figure is self-reported; BeevR is a paid service, not a scanner. The report footer reserves a call-to-action slot.

## 14. Open Questions and Defaults Applied

The owner decided the billing-integrity positioning. Items below were not decided and have a default; change any and the plan adjusts.

| # | Question | Default in this draft |
|---|---|---|
| 1 | **Name** (`vibe-sentinel` taken on npm; `vibe-sentinel-cli` unpublished 2026-06-15, reclaimability unverified) | Working name; decide in slice 0 |
| 2 | **Scope** | Lovable (Vite + Edge Functions and TanStack Start), Bolt Edge-Function webhooks and Next.js all in v1 |
| 3 | **v2 stack candidates** | Firestore rules and Base44 (Base44 uses a managed backend with `base44/` entities and `@base44/sdk`, so Supabase rules don't apply). Convex, Auth.js, MongoDB builders, Lemon Squeezy and Paddle stay out unless evidence appears |
| 4 | **Exploit harness** | Slice 9 |
| 5 | **License** | MIT |
| 6 | **Scoring model** | Simple weighted severity sum, documented |
| 7 | **Real-app sample** | Synthetic starter only; a real app needs owner consent |
| 8 | **`--fix` mode** | Not in v1 |
| 9 | **Open empirical checks** (slice 0) | Default `verify_jwt` when absent from `config.toml`; Lovable's generated webhook verification primitive; whether a Bolt corpus can be found (none was found in `research/09`) |
