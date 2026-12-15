# OSS Tool Landscape for vibe-audit-cli

Scope: Part 1 only (existing tools). Standards, studies, incidents and the gap analysis are handled elsewhere. A short per-rule coverage table at the end is the input for that gap analysis.

## 1. Executive summary

- **The space is not empty at the "AI-built app scanner" level.** `buildwithdesi/vibeaudit` (npm `@jackdog668/vibeaudit`, MIT, 4 stars, pushed 2026-11-24) ships 107 rules, including `supabase-missing-rls`, `supabase-service-key-client`, `stripe-webhook-no-verify`, `race-condition` (CWE-362), `missing-rate-limiting`, `ai-cost-exposure`, and a "free-credit" pack (`fca-01`..`fca-09`) about unauthenticated or uncapped paid-AI routes. [README](https://github.com/buildwithdesi/vibeaudit). It has almost no adoption, and no SARIF or Action (output is terminal, json, markdown, html). Rule depth and detection method (regex or AST) are unverified.
- **Name collision.** npm `vibe-audit` is taken by someone else (a different "agent session auditor", v0.1.0). `vibe-audit-cli` on npm returns 404 "Unpublished on 2026-06-15". A PyPI-style `vibe-audit` also exists (`ApacheWang/vibe-audit`, 0 stars). `vibeaudit` (unscoped) is not on npm. Check names before committing to the brand. See section 4.
- **Supabase's own linter (splinter) already covers the DB-side half of SUPA-001/002/005/006** against a live database: `rls_disabled_in_public` (0013), `policy_exists_rls_disabled` (0007), `rls_enabled_no_policy` (0008), `rls_policy_always_true` (0024), `security_definer_view` (0010), `function_search_path_mutable` (0011), `public_bucket_allows_listing` (0025), anon/authenticated SECURITY DEFINER executable (0028/0029). It cannot see app code. Your differentiator for SUPA-001..003 is **static migration analysis in CI without a DB**, not novelty.
- **Several small community RLS linters already do migration-level RLS checks** (`nestedbit/check`, `TibJnt/supabase-rls-linter`, `vibepreflight-cli`), all with 0-1 stars. None cover Stripe/race/LLM.
- **Secret scanning (SEC-001, SEC-004, partly SEC-003) is a solved problem.** gitleaks (MIT, 31.8k stars) has a Stripe rule (`(?:sk|rk)_(?:test|live|prod)_...`); trufflehog (AGPL, 30.1k) has Stripe and Supabase-token detectors with live verification; GitHub secret scanning covers Stripe keys, Stripe webhook secrets and Supabase `sb_secret_` keys with push protection. Reuse them, do not rebuild. Gap: none of them know a *public* `NEXT_PUBLIC_` exposure or "secret imported into a `"use client"` module" (SEC-002/003/005); the legacy Supabase `service_role` is a plain JWT that only a JWT-claim check (`role: service_role`) catches.
- **Generic SAST has almost nothing for Stripe webhooks, Supabase, or credit races.** The Semgrep rules repo has no Supabase rules and no `constructEvent` rule (searched via GitHub code search: 0 hits for "supabase", 0 for "constructEvent"). It does have a Stripe key regex rule and an `openai-missing-max-tokens` / `anthropic-missing-max-tokens` rule family (partial LLM-003). CodeQL JS has `js/missing-rate-limiting` (CWE-770) and `js/file-system-race` (CWE-367), but nothing for SQL-level TOCTOU.
- **Race detection for balance deduction (RACE-001..003): no OSS static tool found.** Only in-process Node event-race detectors (NodeRacer, NRace; academic) and vibeaudit's generic `race-condition` rule. This is the strongest white space, but also the hardest to do with low false positives.
- **LLM tooling is on the wrong axis.** garak (10.4k stars) and promptfoo (28.4k) test model behaviour (jailbreaks, injection), not route auth, rate limits or spend caps. The fix-side tools (Upstash ratelimit, LiteLLM budgets, Vercel firewall) are what LLM-002/003 should recommend.
- **Lovable ships its own scanner** (automatic checks plus a slower "advanced" code review), so on Lovable apps SUPA-001/002 is partly covered by the platform. Its docs say checks "can't guarantee" security. It is closed source.
- **BeevR (Kite/Nebula) and Triple Minds are verified, but they are services, not scanners.** BeevR's Kite is an MIT-licensed agent framework and Nebula an Apache-2.0 in-browser GraphRAG; BeevR sells audits at about $299-$3,000. Triple Minds sells a $499 "vibe code security audit". Neither is an OSS competitor. They are useful as price anchors for the paid-audit funnel. See section 3.7.

## 2. Method and retrieval date

- Retrieved **2026-12-15**. Star counts, licenses, `pushed_at` and language come from the GitHub REST API (`gh api repos/<owner>/<repo>`), authenticated, on that date. "Last push" is the repo-level `pushed_at`, which includes non-code pushes; for projects where it matters I note the latest release.
- Rule inventories come from reading the repos directly (gitleaks `cmd/generate/config/rules`, trufflehog `pkg/detectors`, semgrep-rules file tree on `develop`, CodeQL `javascript/ql/src/Security`, splinter `lints/`).
- Doc pages were fetched with WebFetch. Where a fetch tool summarised a page I treat the figure as lightly verified and say so.
- Anything I could not confirm is marked **unverified**. No figure here was estimated.
- Not done: I did not run any tool against a corpus. "Detects" means "documented or visible in source", not "measured recall".

## 3. Tool landscape

### 3.1 Ranked summary table

Ranked by (popularity x relevance to the PRD rule catalog). Stars as of 2026-12-15.

| # | Tool | Type | Stars | License | Last push | Lang | Method | Supabase / Next.js / Stripe / LLM-route aware? | SARIF | GitHub Action |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | [Semgrep CE](https://github.com/semgrep/semgrep) + [rules](https://github.com/semgrep/semgrep-rules) | General SAST | 18,335 / 1,332 | LGPL-2.1 engine; rules under Semgrep Rules License v1.0 | 2026-12-14 | OCaml / YAML | AST pattern + taint | Stripe key regex; OpenAI/Anthropic `max_tokens` rules; no Supabase, no Stripe webhook | Yes (unverified in this pass; widely documented) | Official `semgrep-action` repo is archived (76 stars, last push 2024-04-09); use container/CLI |
| 2 | [CodeQL](https://github.com/github/codeql) | General SAST | 10,495 | MIT (queries); engine proprietary-licensed, free for OSS | 2026-12-14 | QL | Dataflow DB | `js/missing-rate-limiting`, `js/hardcoded-credentials`, `js/missing-jwt-verification`, `js/file-system-race`; nothing Supabase/Stripe | Native | [codeql-action](https://github.com/github/codeql-action) (1,690 stars, active) |
| 3 | [gitleaks](https://github.com/gitleaks/gitleaks) | Secrets | 31,796 | MIT | 2026-12-09 (latest release v8.30.1, 2026-03-21) | Go | Regex + keywords + entropy | Stripe `sk/rk_(test|live|prod)_`; OpenAI, Anthropic; generic JWT rule; no Supabase-specific rule | Yes (`--report-format sarif`) | [gitleaks-action](https://github.com/gitleaks/gitleaks-action) (695 stars; license NOASSERTION, commercial terms for orgs: unverified) |
| 4 | [trufflehog](https://github.com/trufflesecurity/trufflehog) | Secrets | 30,063 | AGPL-3.0 | 2026-12-14 | Go | Detectors + live verification | `stripe`, `stripepaymentintent`, `supabasetoken` (`sbp_`), `openai`, `anthropic`, `jwt` detectors | Listed in README | Yes (GitHub Action + pre-commit in README) |
| 5 | [Supabase splinter](https://github.com/supabase/splinter) / Database Advisors | DB linter | 300 | PostgreSQL license | 2026-11-27 | PL/pgSQL | SQL queries over catalog on a live DB | Supabase-specific, DB only | No (SQL results; Studio, CLI `supabase db advisors`, MCP `get_advisors`) | No |
| 6 | [promptfoo](https://github.com/promptfoo/promptfoo) | LLM red team | 28,395 | MIT | 2026-12-14 | TS | Dynamic probes against model/app | LLM behaviour, not route limits | n/a | CI integration documented |
| 7 | [garak](https://github.com/NVIDIA/garak) | LLM red team | 10,438 | Apache-2.0 | 2026-12-14 | Python | 190+ probes against model/app | Same | n/a | n/a |
| 8 | [LiteLLM](https://github.com/BerriAI/litellm) | LLM gateway (fix side) | 65,045 | MIT core; `enterprise/` dir under separate license | 2026-12-14 | Python | Budgets, rate limits per key/user | Fix-side only | n/a | n/a |
| 9 | [Bearer CLI](https://github.com/Bearer/bearer) | SAST + privacy | 2,813 | Elastic License 2.0 (source-available, not OSI) | 2026-12-14 (latest release v2.1.3, 2026-10-28) | Go | AST + dataflow, JS/TS supported | General; no Supabase/Stripe-specific rules found | Yes | Yes |
| 10 | [OpenGrep](https://github.com/opengrep/opengrep) | SAST engine (Semgrep fork) | 3,509 | LGPL-2.1 | 2026-12-14 (release v1.16-ish; latest tag v2.1.0 per API, 2026-11-25: partly unverified) | OCaml | Semgrep-rule compatible, cross-file taint | Same rule gaps as Semgrep | Yes | Binary installers; Action unverified |
| 11 | [eslint-plugin-security](https://github.com/eslint-community/eslint-plugin-security) | Linter | 2,381 | Apache-2.0 | 2026-10-30 | JS | ESLint rules, "finds a lot of false positives" (README) | Node patterns only | via ESLint formatter | via ESLint |
| 12 | [njsscan](https://github.com/ajinabraham/njsscan) / nodejsscan | Node SAST | 463 / 2,574 | LGPL-3.0 / GPL-3.0 | njsscan 2026-10-27; nodejsscan **archived** | Python | libsast + semgrep | Express-era Node patterns | Yes (`--sarif`) | No |
| 13 | [detect-secrets](https://github.com/Yelp/detect-secrets) | Secrets | 4,691 | Apache-2.0 | 2026-04-02 (last commit) | Python | Plugins + entropy + baseline | `stripe`, `openai`, `jwt` plugins | No | pre-commit |
| 14 | [stripe-cli](https://github.com/stripe/stripe-cli) | Stripe dev tool | 2,249 | Apache-2.0 | 2026-12-14 | Go | Local webhook forwarding, `trigger` | Test fixture tool, not a scanner | n/a | n/a |
| 15 | [theory/pgTAP](https://github.com/theory/pgtap) + [supabase-test-helpers](https://github.com/usebasejump/supabase-test-helpers) | DB test framework | 1,182 / 133 | pgTAP license not reported by API / MIT | 2026-09-27 / **2024-05-15** | SQL | Write your own RLS tests | Supabase | n/a | n/a |
| 16 | [raroque/vibe-security-skill](https://github.com/raroque/vibe-security-skill) | Agent skill (prompt) | 1,292 | MIT | 2026-03-15 | n/a | LLM reads checklist | Covers RLS, trusted client prices etc. | No | No |
| 17 | [benavlabs/vibe-check](https://github.com/benavlabs/vibe-check) | Checklist + external scanner | 180 | MIT | 2026-09-18 | Python | HTTP probing of a running app | Exposed `.env`/`.git`, headers, CORS | No | No |
| 18 | [buildwithdesi/vibeaudit](https://github.com/buildwithdesi/vibeaudit) | Closest direct competitor | 4 | MIT | 2026-11-24 | JS | Rule engine (regex vs AST **unverified**) | Yes: Next.js, Supabase, Stripe webhook, AI cost | No (terminal/json/md/html) | Example workflow only; no published Action found |
| 19 | [nestedbit/check](https://github.com/nestedbit/check) | RLS linter | 0 | MIT | 2026-11-19 | TS | SQL parse of migrations (or catalog JSON) | Supabase RLS | Unverified | Unverified |
| 20 | [vibepreflight-cli](https://github.com/dvqn-neyugn/vibepreflight) | RLS + secrets | 1 | MIT (Pro tier exists) | 2026-12-09 | JS | Local scan; URL header audit | Supabase RLS, `NEXT_PUBLIC_` secrets, Stripe/service_role hardcodes | JSON only (listed) | No |
| 21 | [TibJnt/supabase-rls-linter](https://github.com/TibJnt/supabase-rls-linter) | RLS linter | 0 | MIT | 2026-06-01 | JS | Heuristics over migration SQL | Supabase RLS | No | No |
| 22 | [MikeRoss27/supahunt](https://github.com/MikeRoss27/supahunt) | Offensive RLS tester | 2 | MIT | 2026-06-17 | Python | Live probing from anon key; finds keys in JS bundles | Supabase (dynamic) | No | No |

Popularity caveat: stars are not a quality signal for the vibe-coding tools. Most were created in 2026 and have under 20 stars.

### 3.2 General SAST

**Semgrep** ([repo](https://github.com/semgrep/semgrep), 18,335 stars, LGPL-2.1, pushed 2026-12-14). The open rules repo ([semgrep-rules](https://github.com/semgrep/semgrep-rules), 1,332 stars) is under the *Semgrep Rules License v1.0* ([LICENSE](https://semgrep.dev/legal/rules-license)), not an OSI license. Check its terms before vendoring rules into an MIT project (I did not read the full terms; treat reuse as **unverified**).
- Relevant rules found in the file tree (`develop` branch, 2026-12-15):
  - `generic/secrets/security/detected-stripe-api-key.yaml` (regex `sk_live_[0-9a-zA-Z]{24}`, confidence LOW), `detected-stripe-restricted-api-key.yaml`, `generic/secrets/gitleaks/stripe-access-token.yaml`, `openai-api-key.yaml`, `jwt.yaml`.
  - `ai/ai-best-practices/openai-missing-max-tokens` (JS and Python) and `anthropic-missing-max-tokens`, `agent-unbounded-loop`, `llm-api-key-in-source`, `openai-missing-safety-identifier`, `openai-missing-user-parameter`. The JS max_tokens rule is `pattern: $CLIENT.chat.completions.create({...})` minus calls with `max_tokens`. Covers part of LLM-003 for the OpenAI SDK. [rule](https://github.com/semgrep/semgrep-rules/blob/develop/ai/ai-best-practices/openai-missing-max-tokens/openai-missing-max-tokens-javascript.yaml)
  - JS/TS: Express audit rules, `react-jwt-in-localstorage`, etc.
- **Not found**: any rule mentioning Supabase, `constructEvent`, or Stripe webhooks (GitHub code search on semgrep-rules returned 0 and 0). A Next.js ruleset page exists on the registry (surfaced in search) but I could not fetch its contents, so Next.js-specific coverage is **unverified**. Semgrep's proprietary Pro rules (cross-file) may differ; not assessed.
- Community Semgrep rulesets for Supabase/Stripe: none found in search (a `cleibl/semgrep-rules` and `mongodb/semgrep-rules` repo surfaced, not relevant on inspection of titles only: **unverified**).
- Opportunity: ship PAY-001/PAY-002 and SUPA-004 *also* as a Semgrep/OpenGrep rule pack; low cost and a distribution channel.

**OpenGrep** ([repo](https://github.com/opengrep/opengrep), 3,509 stars, LGPL-2.1, pushed 2026-12-14). A Semgrep fork backed by Aikido, Amplify, Endor Labs, Kodem and Orca (README). Claims 30+ languages, cross-function/cross-file taint, SARIF output, Semgrep rule compatibility. Same rule gaps.

**CodeQL** ([repo](https://github.com/github/codeql), 10,495 stars, MIT queries, pushed 2026-12-14). Relevant JS queries in `javascript/ql/src/Security`:
- `CWE-770/MissingRateLimiting.ql` (`js/missing-rate-limiting`, precision high, security-severity 7.5): request handler doing expensive operations without rate limiting. Recognises Express-style rate limiter middleware; whether it recognises Next.js route handlers or Upstash is **unverified**. Covers the *concept* of LLM-002 only generically.
- `CWE-798/HardcodedCredentials.ql`, `CWE-347/MissingJWTKeyVerification.ql`, `CWE-367/FileSystemRace.ql` (file-system TOCTOU only), `CWE-352/MissingCsrfMiddleware.ql`.
- No query for Supabase RLS, Stripe signatures or SQL read-modify-write.
- Free for public repos; private repos need GitHub Advanced Security (licensing note, not verified in this session).

**njsscan / nodejsscan** ([njsscan](https://github.com/ajinabraham/njsscan): 463 stars, LGPL-3.0, last commit 2026-10-27; [nodejsscan](https://github.com/ajinabraham/nodejsscan): 2,574 stars, GPL-3.0, **archived**). libsast pattern matcher plus Semgrep; `--sarif` supported (README). Oriented to Express/Node patterns; no Next.js/Supabase/Stripe content found.

**eslint-plugin-security** ([repo](https://github.com/eslint-community/eslint-plugin-security), 2,381 stars, Apache-2.0). README: "finds a lot of false positives which need triage by a human". Rules are generic Node hotspots (child_process, eval, non-literal regex/fs). Irrelevant to the PRD catalog.

**Bearer CLI** ([repo](https://github.com/Bearer/bearer), 2,813 stars, **Elastic License 2.0**, i.e. source-available, cannot be embedded in a competing hosted service). Supports JS/TS; README lists SARIF, GitHub Action, pre-commit. Rule list I could not enumerate (tree path returned 404): no Supabase/Stripe content found, **unverified**. Now part of Cycode's "Cygives" family (README).

### 3.3 Secret scanners

| Tool | Stripe `sk_live`/`rk_live` | Stripe webhook secret `whsec_` | Supabase legacy `service_role` JWT | Supabase new `sb_secret_` | Notes |
|---|---|---|---|---|---|
| gitleaks | Yes: `(?:sk|rk)_(?:test|live|prod)_[a-zA-Z0-9]{10,99}` ([stripe.go](https://github.com/gitleaks/gitleaks/blob/master/cmd/generate/config/rules/stripe.go)) | Not found | Only via generic `jwt` rule (does not distinguish anon vs service_role) | No dedicated rule found | Custom rules via TOML; SARIF output |
| trufflehog | Yes: `[rs]k_live_[a-zA-Z0-9]{20,247}` (`stripe` detector, excludes test keys); also `stripepaymentintent` | Not found | `jwt` detector only | `supabasetoken` detector targets `sbp_` Management API tokens, not project secret keys | Live verification of some keys |
| detect-secrets | `stripe` plugin | Not found | `jwt` plugin | No | Baseline file workflow; last commit 2026-04-02 |
| GitHub secret scanning | Stripe API Key, Live/Test Restricted Key, Test Secret Key; **Stripe Webhook Signing Secret** (partner + user alerts; no push protection) | Yes (alert only) | Not listed | **Supabase Secret Key**: user alerts and push protection; Supabase PAT also | [supported patterns](https://docs.github.com/en/code-security/secret-scanning/introduction/supported-secret-scanning-patterns) |
| Semgrep rules | `sk_live_[0-9a-zA-Z]{24}` only (LOW confidence) and restricted-key rule | No | `jwt.yaml` generic | No | |

What none of them do (the PRD's actual SEC differentiator): decide whether a secret *reaches the browser*. They match a token string. They will not flag `process.env.SUPABASE_SERVICE_ROLE_KEY` read inside a `"use client"` module or a `NEXT_PUBLIC_SUPABASE_SERVICE_KEY` variable name, since no secret literal exists in source. Legacy Supabase service_role keys are JWTs with a `role` claim, so detection needs JWT decode (decode payload, check `"role":"service_role"`), which generic JWT rules do not do. Supabase docs state the legacy `anon`/`service_role` keys are being deprecated "in early 2027" and are replaced by `sb_publishable_` / `sb_secret_` keys ([API keys doc](https://supabase.com/docs/guides/api/api-keys)), so SEC rules must support both formats.

### 3.4 Supabase-specific

**Splinter / Database Advisors** ([repo](https://github.com/supabase/splinter), 300 stars, PostgreSQL license, pushed 2026-11-27). "Uses SQL queries to identify common database schema issues" (README). Lints present in the repo `lints/` directory on 2026-12-15 and in the [linter docs](https://supabase.com/docs/guides/database/database-linter):

| Lint | Meaning (docs title) | Overlaps PRD |
|---|---|---|
| 0013 `rls_disabled_in_public` | Table publicly accessible | SUPA-001 |
| 0007 `policy_exists_rls_disabled` | Security policy not enforced | SUPA-001/002 |
| 0008 `rls_enabled_no_policy` | No access rules defined | SUPA-002 |
| 0024 `rls_policy_always_true` (docs list as `permissive_rls_policy`) | Security policy allows unrestricted access | SUPA-002 |
| 0015 `rls_references_user_metadata` | Policy relies on user-editable data | not in PRD; **add** |
| 0010 `security_definer_view` | View bypasses RLS | not in PRD; **add** |
| 0002 `auth_users_exposed` | User data exposed through a view | not in PRD |
| 0011 `function_search_path_mutable` | Unsecured function search path | SUPA-005 |
| 0028/0029 `anon`/`authenticated_security_definer_function_executable` | SECURITY DEFINER function callable | SUPA-005 |
| 0031/0032 dynamic SQL function callable | | not in PRD |
| 0025 `public_bucket_allows_listing` | Public bucket listing | SUPA-006 (partial) |
| 0023 `sensitive_columns_exposed` | Sensitive data publicly accessible | SUPA-001 adjacent |
| 0026/0027 pg_graphql table exposed | | not in PRD |
| 0012 `auth_allow_anonymous_sign_ins` | Anonymous sign-ins enabled | not in PRD |

Method: catalog queries over a **live database**. Run via Studio (Security/Performance Advisor), `supabase db advisors` CLI, MCP `get_advisors` or the Management API ([advisors doc](https://supabase.com/docs/guides/database/database-advisors)). It is not a static migration linter, and it cannot see: policies that are present but semantically wrong for the app (not scoped to `auth.uid()`: SUPA-003), `user_id` trusted from the client (SUPA-007), service key in the bundle, or any Stripe/race/LLM issue. The Supabase RLS doc itself warns not to use `user_metadata` for authorization and states that with RLS on and no policies, the publishable key gets no data ([RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)).

SUPA-003 (policy not scoped to `auth.uid()`) has no splinter equivalent. The `rls_policy_always_true` lint only catches literal always-true predicates.

**Supabase Security Advisor** = the Studio front-end for the security subset of the above (same source). Not separately open source beyond splinter.

**Testing frameworks**: pgTAP ([theory/pgtap](https://github.com/theory/pgtap), 1,182 stars) and [supabase-test-helpers](https://github.com/usebasejump/supabase-test-helpers) (133 stars, MIT, **last push 2024-05-15, stale**) let teams write RLS tests (`tests.authenticate_as`). Manual authoring; no auto-generated two-account matrix. This is the closest analogue to PRD 6.7's IDOR harness, which is automated.

**Community Supabase/RLS tools** (GitHub search 2026-12-15; all tiny):

| Repo | Stars | Lic. | Push | Does |
|---|---|---|---|---|
| [nestedbit/check](https://github.com/nestedbit/check) | 0 | MIT | 2026-11-19 | `rls` command lints migrations (tables readable by public key, policies letting any signed-in user write any row, `user_metadata` in policies, security definer views/functions, open storage buckets, slow policies); never connects to a DB; can ingest a catalog JSON. Also an MCP checker. Closest to SUPA-001..003/005/006 as CLI |
| [dvqn-neyugn/vibepreflight](https://github.com/dvqn-neyugn/vibepreflight) | 1 | MIT + paid Pro ($19/mo or $79 per README) | 2026-12-09 | Multi-file SQL RLS audit (`USING (true)`, `GRANT anon`, `SECURITY DEFINER`), `NEXT_PUBLIC_`/`VITE_` secrets, hardcoded Stripe/`service_role` keys, CORS, sourcemaps, URL header audit |
| [TibJnt/supabase-rls-linter](https://github.com/TibJnt/supabase-rls-linter) | 0 | MIT | 2026-06-01 | No RLS, no policies, `USING (true)`, policies without `auth.uid()`, missing `WITH CHECK`, public policies on sensitive table names. Conservative heuristics, no SQL execution |
| [MikeRoss27/supahunt](https://github.com/MikeRoss27/supahunt) | 2 | MIT | 2026-06-17 | **Offensive**: finds anon key + URL in JS bundles, enumerates tables, tests SELECT/INSERT/UPDATE/DELETE, flags leaked service keys. Overlaps PRD 6.7 exploit harness and its safety concerns |
| [Securify-AI/Supabase-RLS-Extension](https://github.com/Securify-AI/Supabase-RLS-Extension) | 5 | MIT | 2026-10-29 | Burp Suite extension |
| [OmxKamesh/supabase-rls-tester](https://github.com/OmxKamesh/supabase-rls-tester) | 0 | MIT | 2026-10-20 | Claude Code skill + Python CLI: check user A cannot read user B's data (the two-account test) |
| [anymikey/supabase-security-audit](https://github.com/anymikey/supabase-security-audit) | 2 | MIT | 2026-09-10 | Claude Code skill; hunts business-logic RLS gaps (paywall bypass, missing tenant isolation, write without `WITH CHECK`, over-broad grants); writes fix migrations |
| [Perufitlife/supabase-security-mcp](https://github.com/Perufitlife/supabase-security-mcp) | 1 | MIT | 2026-05-09 | MCP: audit, preview fix, apply fix (needs a Supabase access token with read+write) |

The "two-account IDOR tester" is an already-occupied niche in toy form (`supabase-rls-tester`, `supahunt`), but with ~0 adoption.

**Lovable built-in scanner** (commercial platform feature; closed source). Per [Lovable docs](https://docs.lovable.dev/features/security-view): the Security view has "automatic checks" (a few seconds; "check your database's access rules and settings", known-vulnerable packages, open MCP servers) and "advanced checks" (read all app code, 3-15 minutes; covers data visible to the wrong people, app actions anyone can trigger, unsafe input, payment/sign-in flaws, leaked secrets). Docs state "Checks catch common problems, but they can't guarantee that your app is secure". Only the main version is checked, not drafts; only critical dependency vulns are reported. Another Lovable page says "Any project built with Lovable includes a free security scan before publishing" (quoted in [The Register](https://www.theregister.com/2026/02/27/lovable_app_vulnerabilities), via search snippet; the underlying article not read). A third-party Medium post claims the check tests RLS existence not policy correctness (outside view, unverified: [post](https://medium.com/@jacobp96/i-scanned-over-50-lovable-apps-for-security-vulnerabilities-d05b2ad94006)). Implication: Lovable-hosted founders already get an RLS-existence check; the PRD's value there is correctness (SUPA-002/003/007), Stripe, races and LLM spend, which the docs do not claim to cover beyond "payment ... flaws" in the advanced scan.

**Commercial tools** (not OSS; claims are vendor claims, I did not test):
- Aikido, Snyk (Snyk Studio), Escape.tech: broad AppSec platforms with AI-coding-assistant integrations. Whether they check Supabase RLS specifically is **unverified** (search snippets did not confirm).
- URL-based vibe scanners: vibeappscanner.com, vibe-eval.com ("Vibe Code Scanner"), security.provibecoding.app, VibeScan variants. These probe deployed apps for exposed keys, open databases and missing auth. I did not open them; feature depth is **unverified**.
- Services: BeevR audit ($299-$900 quick; ~$3,000 in-depth, from its own blog), Triple Minds ($499), others on freelance marketplaces (Upwork listing at $149 surfaced in search).

### 3.5 Stripe / webhook / billing checks

- **Official stripe-cli** ([repo](https://github.com/stripe/stripe-cli), 2,249 stars, Apache-2.0): `listen`, `trigger`, `events resend` for testing, not auditing.
- **Stripe docs state the exact checks the PRD wants**: verify the `Stripe-Signature` using the raw body ([webhooks](https://docs.stripe.com/webhooks), [signature errors](https://docs.stripe.com/events/manage-webhook-endpoints)); default tolerance 5 minutes, "Don't use a tolerance value of 0"; dedupe by event ID ("Webhook endpoints might occasionally receive the same event more than once... logging the event IDs"; also duplicates can be two distinct events, de-dupe by `data.object.id` + `type`); do not rely on event order; return 2xx quickly; retries for up to three days in live mode; Next.js App Router needs raw body (`await req.text()`), Pages Router needs `bodyParser` disabled. Idempotent requests: key up to 255 chars, keys pruned after at least 24 hours, all POSTs accept keys, GET/DELETE do not ([idempotent requests](https://docs.stripe.com/api/idempotent_requests)). So PAY-004 is only meaningful on POST create calls, and PAY-003's schema check should be on `event.id` or `data.object.id`+`type`.
- **No OSS static checker for Stripe webhook verification found** in Semgrep, CodeQL, Bearer or njsscan. Three tools do it, all small:
  - `react.doctor` / `oxlint-plugin-react-doctor` (repo `cremillionco/react-doctor`, 15,319 stars, license reported as "other", pushed 2026-12-14): rule `webhook-signature-risk` ([doc](https://www.react.doctor/docs/rules/react-doctor/webhook-signature-risk)). Textual, single-file heuristic: fires on an exported `POST`/`handler` in a file mentioning "webhook" that reads the request and shows no evidence of verification (`constructEvent`, `stripe.webhooks`, `createHmac`+`timingSafeEqual`, `svix`, `webhookSecret`, signature header). The page itself says it cannot see verification in shared middleware. It also has a `supabase-rls-policy-risk` rule (page surfaced in search, not read). This is a larger, more popular neighbour than the vibe-audit tools; its remit is React linting, not a billing-integrity product. Maintainer and license text **unverified**.
  - `buildwithdesi/vibeaudit` rule `stripe-webhook-no-verify` (CWE-345) and generic `unverified-webhook`.
  - `vibepreflight` hardcoded Stripe keys (secrets only).
- **Idempotency of event handling (PAY-003), outbound idempotency keys (PAY-004), amount from request body (PAY-006), entitlement from success URL (PAY-005)**: no OSS rule found anywhere. vibe-security-skill (prompt-based) mentions "trusting client-submitted prices" (README), but it is an LLM checklist, not a deterministic scanner.

### 3.6 LLM / AI route abuse

- **Red-team tooling (model behaviour, not route economics):** garak ([repo](https://github.com/NVIDIA/garak), 10,438 stars, Apache-2.0; "more than 190 probes": hallucination, data leakage, prompt injection, jailbreaks) and promptfoo ([repo](https://github.com/promptfoo/promptfoo), 28,395 stars, MIT; evals + red teaming). Neither inspects whether a route is authenticated, rate-limited or spend-capped. They map to OWASP LLM categories about content, not LLM10 Unbounded Consumption as a *code* property (per their READMEs; promptfoo's coverage of resource-consumption plugins is **unverified**).
- **Static detection of the code-level issue:** Semgrep's AI rules (`*-missing-max-tokens`, `agent-unbounded-loop`), CodeQL `js/missing-rate-limiting` (generic), and vibeaudit's `ai-cost-exposure` + `fca-03/05/06/07` (auth, per-user cap, limiter stored in `Map`/`globalThis`, no dollar ceiling before provider call). That `fca-06` check ("in-memory limiter on serverless") is a good idea the PRD lacks. Vibeaudit's detection method is **unverified**.
- **Fix-side tools to recommend (not detect):**
  - [Upstash `@upstash/ratelimit`](https://github.com/upstash/ratelimit-js) (2,051 stars, MIT, pushed 2026-11-30): HTTP-based limiter for serverless/edge.
  - [LiteLLM](https://github.com/BerriAI/litellm) (65,045 stars; MIT core with separate-license `enterprise/` dir): proxy with per-key/user budgets and rate limits (budget feature set and which tier gates them: **unverified in this pass**).
  - Vercel Firewall rate limiting (`@vercel/firewall`): product docs not fetched; **unverified** here.
  - Provider-side hard budget caps (OpenAI/Anthropic project limits): not verified here.
- **Key-theft side ("LLMjacking") is covered by another agent**, not here.

### 3.7 BeevR (Kite / Nebula) and Triple Minds

- **BeevR** ([beevr.ai](https://beevr.ai/)): a software studio. Its homepage lists *Kite* ("our open-source agent framework") and *Nebula* ("in-browser GraphRAG"); a search-result snippet gives licenses (Kite MIT, "treats the LLM as untrusted, with kernel validation, a kill switch and idempotency"; Nebula Apache-2.0, "430+ tests") but the homepage fetch showed no license or GitHub link, so licenses and any repo are **unverified**. GitHub search for "beevr" found no matching org repos (only unrelated `BeeVR` projects and an `api-evangelist/beevr-ai` company profile with 0 stars). Neither is a vulnerability scanner. BeevR sells fixed-price audits: [blog](https://beevr.ai/blog/vibe-coded-app-to-production) (author Thien Nguyen, 2026-10-06) lists audits "from about $299 to $3,000", rescue sprints from about $6,000, rebuilds $15,000-$50,000 (vendor pricing, checked 2026-10-07 per the post). The post cites: a 1,645-project Lovable scan (303 vulnerable endpoints across 170 projects, ~10.3%; CVE-2025-48757), Escape.tech (5,600+ apps, 2,000+ vulnerabilities, 400+ exposed secrets, 175 instances of exposed PII), Veracode 2025 (45% flawed), and a Georgia Tech "Vibe Security Radar" (312 CVEs traced to AI code at 2026-09-26). I only read these through a page summary; they are secondary citations and belong to Part 2 for primary verification. Its checklist includes "Hard spend caps per user and per day on LLM calls".
  - Verdict: **BeevR is a service competitor and a content source, not an OSS tool competitor.**
- **Triple Minds** ([tripleminds.co](https://tripleminds.co/ai/vibe-code-security-audit/), Mohali, India per search summary): sells a "Vibe Code Security Audit" combining SAST, DAST, secret scan and dependency audit plus manual review; claims 240+ audited apps, mapping to OWASP/SOC 2/PCI. A third-party comparison lists it at $499, ~5 days ([designme.agency](https://www.designme.agency/insights/best-agencies-to-fix-a-vibe-coded-mvp), via snippet). Self-reported claims; no independent reviews or published reports found. **Not an OSS tool**; I did not find a public repo.
  - Both are useful as price anchors for PRD open question 6 ($499 tier is in line with Triple Minds).

### 3.8 Race condition / TOCTOU detection

- No OSS tool found that statically flags read-then-write balance updates over SQL/Supabase/Prisma. Search surfaced:
  - **NodeRacer** ([brics.dk](https://www.brics.dk/noderacer/)) and **NRace** ([paper](https://changxiaoning.github.io/files/2021-ase-nrace.pdf)): academic dynamic detectors for in-process Node.js event races. Not DB-level. Research artefacts, not CI tools. Maintenance state **unverified**.
  - CodeQL `js/file-system-race` (CWE-367): file-system only.
  - `buildwithdesi/vibeaudit` `race-condition` (CWE-362, "check-then-act without atomicity", critical, CVSS 8.1). Scope and precision unverified.
  - Doyensec's DB race-condition playground (training environment, not a detector; contents unverified).
- Standard remedies in the practitioner literature: single conditional UPDATE or row lock in a transaction, plus concurrency tests (blog write-ups surfaced in search; not primary sources).

### 3.9 Other "vibe" scanners (broader sweep)

| Repo | Stars | Lic. | Notes |
|---|---|---|---|
| [raroque/vibe-security-skill](https://github.com/raroque/vibe-security-skill) | 1,292 | MIT | Agent skill (markdown checklist), no deterministic scanning |
| [benavlabs/vibe-check](https://github.com/benavlabs/vibe-check) | 180 | MIT | AGENTS.md + external black-box script; quotes "Carnegie Mellon... 61% functionally correct, only 10.5% secure" (README claim, unverified) |
| [haraldalder-vibemogger/vibe-audit](https://github.com/haraldalder-vibemogger/vibe-audit) | 109 | unverified | Russian-language "vibe-audit" project. Another name collision |
| [LadyKerr/Vibe-Security-Skill](https://github.com/LadyKerr/Vibe-Security-Skill) | 50 | MIT | 30-point agent skill |
| [ApacheWang/vibe-audit](https://github.com/ApacheWang/vibe-audit) | 0 | MIT | Python CLI `vibe-audit`; collides with proposed name |
| [digitaldonusum/vibebreaker](https://github.com/digitaldonusum/vibebreaker) | 43 | unverified | "20-pass adversarial audit... Injection, IDOR, races..." (description only) |
| [abenstirling/VibeSecurity](https://github.com/abenstirling/VibeSecurity) | 14 | MIT | Website header/TLS scanner, not code |

Pattern: the "vibe scanner" repos are overwhelmingly prompts/skills or black-box URL probers, not deterministic AST + schema analysers.

## 4. Naming risk (PRD open question 1)

- npm `vibe-audit`: exists (v0.1.0, an "agent session auditor", different purpose). vibeaudit's own maintainers hit this exact collision (commit 2026-11-24 changed docs to the scoped name because `npx vibe-audit` "downloads and runs somebody else's program").
- npm `vibe-audit-cli`: `npm view` returns 404 "Unpublished on 2026-06-15". Someone published and removed it. Whether you can re-claim it: **unverified** (npm policy; check before launch).
- npm `vibeaudit`: 404 Not Found (currently unregistered).
- GitHub: `haraldalder-vibemogger/vibe-audit` (109 stars), `ApacheWang/vibe-audit`, `buildwithdesi/vibeaudit` all exist. `npx vibe-audit` in the PRD's sample UX would run another package today.

## 5. Per-rule coverage table (input for the gap analysis)

Legend: **Full** = existing OSS tool detects the same defect with a comparable method; **Partial** = detects a subset, only in one setting (e.g. live DB only), or only a generic version; **Naive** = vibeaudit-style claim that exists but method/precision is unverified; **None** = no OSS tool found. "Verified" means I read the rule or README; "claimed" means README-level only.

### SUPA

| PRD rule | Covered by | How well | Notes |
|---|---|---|---|
| SUPA-001 table without RLS | splinter 0013 (live DB, Full for the live case); nestedbit/check, TibJnt/supabase-rls-linter, vibepreflight (migration SQL, claimed); vibeaudit `supabase-missing-rls` ("may lack", claimed); Lovable built-in (closed) | **Full** for DB; **Partial/claimed** for static migrations | Differentiation is quality and drift detection, not existence. Needs to handle cross-migration `ENABLE RLS` ordering (nestedbit says it does) |
| SUPA-002 RLS no policy / permissive policy | splinter 0008, 0007, 0024 (live); nestedbit/check, TibJnt linter, vibepreflight (static, claimed) | **Full** (live), **Partial** (static) | `TO anon` on writes and `GRANT`-level exposure only partly covered. Supabase doc: grants persist when policies are added |
| SUPA-003 policy not scoped to `auth.uid()` / owner column | TibJnt linter (heuristic "policy without `auth.uid()`", claimed); nestedbit (tenant checks unverified); anymikey skill (LLM-based) | **Partial** | No splinter lint. Column + policy cross-analysis is rare |
| SUPA-004 service_role in client code / `NEXT_PUBLIC_*` | vibeaudit `supabase-service-key-client` (claimed); vibepreflight (claimed); supahunt (dynamic, from deployed JS); GitHub secret scanning (only `sb_secret_` literal) | **Partial / claimed** | Import-graph tracing to a `"use client"` module: not seen anywhere. Legacy JWT form needs claim decoding |
| SUPA-005 SECURITY DEFINER without `search_path`, or anon-executable | splinter 0011, 0010, 0028/0029/0031 (live); nestedbit, vibepreflight (static `SECURITY DEFINER`, claimed) | **Full** (live) | |
| SUPA-006 storage buckets public / no policies | splinter 0025 (listing via broad SELECT policy); nestedbit (open buckets, claimed) | **Partial** | |
| SUPA-007 client trusts user-supplied `user_id` | None found (anymikey skill covers write-without-`WITH CHECK` in DB, not client code) | **None** | Genuine gap; hard to do with low false positives |
| (not in PRD) `user_metadata` in policies | splinter 0015; nestedbit | Full | Candidate to add |
| (not in PRD) security-definer **views** | splinter 0010 | Full | Candidate to add |

### SEC

| PRD rule | Covered by | How well | Notes |
|---|---|---|---|
| SEC-001 Stripe `sk_live`/`rk_live` in source/history | gitleaks, trufflehog (verified), detect-secrets, GitHub secret scanning + push protection, Semgrep regex rule, vibeaudit `git-history-secrets` | **Full** | Do not rebuild; shell out to / ship gitleaks-compatible patterns |
| SEC-002 secret imported into client module | vibeaudit `fca-02` / `supabase-service-key-client` (claimed); Semgrep: none | **None-to-claimed** | Import-graph reachability is the differentiator; verify vibeaudit's method |
| SEC-003 secret behind `NEXT_PUBLIC_`/`VITE_` | vibepreflight (claimed); vibeaudit (claimed) | **Partial / claimed** | |
| SEC-004 `.env` committed / not gitignored | gitleaks (content), vibepreflight (`.env` scan, claimed); trivial to implement | **Full-ish** | Low value to differentiate |
| SEC-005 secrets in build output | vibe-check (black-box on deployed app), supahunt (bundles), Escape-type commercial scanners | **Partial** | Local `.next/` grep: no dedicated OSS tool found |

### PAY

| PRD rule | Covered by | How well | Notes |
|---|---|---|---|
| PAY-001 webhook without signature verification | react.doctor `webhook-signature-risk` (single-file text heuristic, verified), vibeaudit `stripe-webhook-no-verify` (claimed) | **Partial** | No Semgrep/CodeQL/Bearer rule. A dominance-based AST check (verification before action, middleware aware) would be stronger than both |
| PAY-002 `req.json()` before verification | None found | **None** | Stripe docs say raw body required; real, common Next.js bug |
| PAY-003 no event-ID dedupe | None found (Stripe docs recommend it) | **None** | |
| PAY-004 outbound create without `idempotencyKey` | None found | **None** | Only POST create calls matter (Stripe docs); lowest-severity rule, consider cutting |
| PAY-005 entitlement from success URL | None found | **None** | Heuristic, higher false-positive risk |
| PAY-006 price/amount from request body | None deterministic (raroque skill is prompt-based) | **None** | Strong value: direct revenue loss |

### RACE

| PRD rule | Covered by | How well | Notes |
|---|---|---|---|
| RACE-001 read-then-write balance | vibeaudit `race-condition` (generic, claimed) | **Naive/claimed** | No SQL-aware tool found |
| RACE-002 deduction after LLM call | None found | **None** | |
| RACE-003 no `CHECK (credits >= 0)` | None found | **None** | Simple SQL rule; easy win |
| RACE-004 atomic RPC fix | n/a (fix template) | n/a | |

### LLM

| PRD rule | Covered by | How well | Notes |
|---|---|---|---|
| LLM-001 provider call without auth | vibeaudit `fca-03`, `missing-auth`, `nextjs-server-action-exposure` (claimed); CodeQL: not auth-aware for this | **Partial / claimed** | |
| LLM-002 no rate limit | CodeQL `js/missing-rate-limiting` (generic, Express-style, Next support unverified); vibeaudit `missing-rate-limiting`, `fca-05/06` (claimed) | **Partial** | In-memory limiter on serverless (`fca-06`) is an extra idea |
| LLM-003 no per-user spend cap / `max_tokens` | Semgrep `openai-missing-max-tokens`, `anthropic-missing-max-tokens` (verified, SDK call sites only); vibeaudit `ai-cost-exposure`, `fca-07` (claimed) | **Partial** | Per-user spend caps: only vibeaudit (claimed) |
| LLM-004 client-controlled `model` / `max_tokens` | None found | **None** | |
| LLM-005 provider key client-side | gitleaks/trufflehog/GitHub (OpenAI, Anthropic key literals); Semgrep `llm-api-key-in-source`; vibeaudit `fca-02` | **Full** for literals; **Partial** for env-var reachability | Same gap as SEC-002 |

### Summary of white space (from this research only; gap analysis proper is separate)

- Strongest white space (nothing found): PAY-002, PAY-003, PAY-005, PAY-006, RACE-002, RACE-003, SUPA-007, LLM-004, plus reachability-based SEC-002/003.
- Already commoditised: SEC-001, SEC-004 (secret regexes); SUPA-001/002/005 against a live DB (splinter).
- Contested but thin: SUPA-001..003 static migration linting (3 small OSS tools), PAY-001 (react.doctor, vibeaudit), LLM-002/003 (Semgrep/CodeQL generic, vibeaudit).
- Biggest risk to the "no one does this" narrative: `buildwithdesi/vibeaudit` claims most of the catalog (not SARIF/Action, tiny adoption). Read its rules before positioning. A hands-on comparison on a seeded vulnerable app is the next verification step.

## 6. Source list

GitHub API (retrieved 2026-12-15): repos listed in the table above, e.g. https://github.com/semgrep/semgrep, https://github.com/semgrep/semgrep-rules, https://github.com/opengrep/opengrep, https://github.com/github/codeql, https://github.com/ajinabraham/njsscan, https://github.com/ajinabraham/nodejsscan, https://github.com/eslint-community/eslint-plugin-security, https://github.com/Bearer/bearer, https://github.com/gitleaks/gitleaks, https://github.com/trufflesecurity/trufflehog, https://github.com/Yelp/detect-secrets, https://github.com/supabase/splinter, https://github.com/usebasejump/supabase-test-helpers, https://github.com/theory/pgtap, https://github.com/NVIDIA/garak, https://github.com/promptfoo/promptfoo, https://github.com/upstash/ratelimit-js, https://github.com/BerriAI/litellm, https://github.com/stripe/stripe-cli, https://github.com/buildwithdesi/vibeaudit, https://github.com/nestedbit/check, https://github.com/dvqn-neyugn/vibepreflight, https://github.com/TibJnt/supabase-rls-linter, https://github.com/MikeRoss27/supahunt, https://github.com/raroque/vibe-security-skill, https://github.com/benavlabs/vibe-check.

Docs and pages:
- Supabase database linter: https://supabase.com/docs/guides/database/database-linter
- Supabase advisors: https://supabase.com/docs/guides/database/database-advisors
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase API keys: https://supabase.com/docs/guides/api/api-keys
- Supabase securing data: https://supabase.com/docs/guides/database/secure-data
- GitHub supported secret scanning patterns: https://docs.github.com/en/code-security/secret-scanning/introduction/supported-secret-scanning-patterns
- Stripe webhooks: https://docs.stripe.com/webhooks ; https://docs.stripe.com/events/manage-webhook-endpoints ; idempotency: https://docs.stripe.com/api/idempotent_requests
- Lovable Security view: https://docs.lovable.dev/features/security-view
- react.doctor rule: https://www.react.doctor/docs/rules/react-doctor/webhook-signature-risk
- BeevR: https://beevr.ai/ ; https://beevr.ai/blog/vibe-coded-app-to-production
- Triple Minds: https://tripleminds.co/ai/vibe-code-security-audit/
- NodeRacer: https://www.brics.dk/noderacer/ ; NRace: https://changxiaoning.github.io/files/2021-ase-nrace.pdf
- CodeQL queries: https://github.com/github/codeql/tree/main/javascript/ql/src/Security
- Semgrep Rules License: https://semgrep.dev/legal/rules-license
- NVD CVE-2025-48757 (incident detail belongs to another section): https://nvd.nist.gov/vuln/detail/CVE-2025-48757
