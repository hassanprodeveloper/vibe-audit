# 05. Implementation options and build-vs-reuse

Retrieval date: 2026-12-15. Scope: engineering feasibility for PRD sections 6 and 7. Existing tools, standards, studies and vendor docs are covered by other research files.

Conventions: every external fact has a URL. "(unverified)" means I could not confirm it from a primary source this session. "(measured)" means I ran it locally (method in section 1.3). Repo facts (stars, license, last push) come from `gh api` on 2026-12-15. Licensing notes are engineering reading, not legal advice.

---

## 0. Executive recommendation (one screen)

| Area | Recommendation |
|---|---|
| TS/JS analysis | Build a custom rule engine on **ts-morph** (it bundles its own TypeScript 6.0.2, so it is insulated from the TypeScript 7 API break). Put it behind a narrow "facts" interface so the parser can be swapped to oxc later. Do NOT build on Semgrep. Offer Semgrep/Opengrep as an optional companion later, not a dependency. |
| SQL | **libpg-query** (WASM, MIT, real Postgres parser). Replay migrations into a unified `Schema` model. Keep `@supabase/pg-parser` as a fallback candidate. |
| Live DB | Vendor-in or re-implement **splinter** lints (PostgreSQL license, one SQL file) and run them on a read-only transaction. Treat read-only mode as defence in depth, not a security boundary. |
| Secrets | Own rule table seeded from gitleaks patterns (MIT) plus Supabase/Stripe-specific formats. Shell out to `git` for history. Do not depend on the gitleaks binary or on isomorphic-git. |
| Output/CI | Hand-built SARIF 2.1.0 typed with `@types/sarif`. **Composite Action** calling a pinned `npx` first, `node24` JS action later if needed. commander + pnpm + changesets + **tsdown** (tsup is unmaintained) + vitest. |
| Dynamic harness | Separate package, supabase-js for two-account flow, undici for concurrency, `stripe.webhooks.generateTestHeaderString` for signing. Hard-gated, never in the Action. |
| Rules | **TS functions plus declarative metadata**, with Semgrep-style `ruleid:`/`ok:` fixture annotations. Not YAML-first. |

---

## 1. TS/JS analysis engine

### 1.1 Candidate facts

| Candidate | Stars | License | Last push / release | Source |
|---|---|---|---|---|
| ts-morph | 6,240 | MIT | push 2026-11-22; v28.0.0 on 2026-04-12 | https://github.com/dsherret/ts-morph |
| TypeScript compiler | 112,050 | Apache-2.0 | `latest` dist-tag is now **7.0.2** | https://github.com/microsoft/TypeScript , https://www.npmjs.com/package/typescript |
| oxc (oxc-parser) | 23,856 | MIT | push 2026-12-14; npm 0.163.0 | https://github.com/oxc-project/oxc |
| swc | 34,225 | Apache-2.0 | push 2026-12-14; `@swc/core` 1.16.30 | https://github.com/swc-project/swc |
| tree-sitter | 27,775 | MIT | push 2026-12-14; `web-tree-sitter` 0.27.3 | https://github.com/tree-sitter/tree-sitter |
| ast-grep | 17,096 | MIT | push 2026-12-14; `@ast-grep/napi` 0.51.4 | https://github.com/ast-grep/ast-grep |
| Babel | 44,092 | MIT | push 2026-12-14; `@babel/parser` 8.1.7 | https://github.com/babel/babel |
| Semgrep CE | 18,335 | LGPL-2.1 | release v1.189.0 on 2026-12-09 | https://github.com/semgrep/semgrep |
| Opengrep | 3,509 | LGPL-2.1 | release v2.1.0 on 2026-11-25 | https://github.com/opengrep/opengrep |
| CodeQL (queries) | 10,495 | MIT (queries); CLI has separate terms | push 2026-12-14 | https://github.com/github/codeql |

### 1.2 Critical finding: TypeScript 7 broke the JS compiler API

- TypeScript 7.0 shipped on 2026-07-08 without a programmatic API. The release post says it "does not ship with an API" and that 7.1 is expected to ship "a new (and different) API". https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
- `@typescript/typescript6` (version 6.0.2) re-exports the TS 6.0 API as a compatibility shim. Same source. typescript-eslint already pins `typescript: >=4.8.4 <6.1.0` in its peer deps. https://www.npmjs.com/package/@typescript-eslint/typescript-estree
- ts-morph 28.0.0 depends on `@ts-morph/common ~0.29.0`, which ships its own TypeScript copy (12.8 MB unpacked), and my run reported `ts.version = 6.0.2`. So it keeps working regardless of the user's installed TypeScript. https://www.npmjs.com/package/@ts-morph/common
- ts-morph's long-term outlook is uncertain. The maintainer's issue thread says he is "working on it" (edited comments), and a TypeScript team member said breaking ts-morph is "explicitly an anti-goal". https://github.com/dsherret/ts-morph/issues/1621 . Last ts-morph release is April 2026, and there is no TS 7.1-API-based release yet (as of this retrieval).
- Implication for the PRD: "ts-morph/TypeScript compiler API wrappers" (section 7) is a viable v1 choice but carries a dated dependency risk. Isolate it.

### 1.3 Measured parse speed (2,000 files)

Method: first 2,000 `.ts`/`.tsx` files (sorted, excluding `.d.ts`) from a shallow clone of https://github.com/shadcn-ui/ui (5.1 MB of source), Node v24.23.0, 12-core macOS machine, no `node_modules` for the corpus (so type resolution is degraded). Warm numbers are the median-ish of 3 repeat runs in one process; cold is a single fresh-process run including module load and warm-up. Single machine, small sample, so treat as order of magnitude only. Scripts lived in a temp dir and are not committed.

| Engine | Cold (ms) | Warm (ms) | Peak RSS (MB, cold) | Notes |
|---|---|---|---|---|
| oxc-parser (`parseSync`) | 1,178 | ~250 | 192 | 0 parse errors in 2,000 files; AST only |
| @swc/core `parseSync` | 1,241 | ~920 | 145 | 0 errors |
| @babel/parser (ts + jsx, error recovery) | 656 | ~330 | 162 | 0 errors |
| TypeScript `createSourceFile` (via ts-morph's bundled 6.0.2) | 1,010 | ~450 | 194 | parse only, no binding |
| ts-morph: add 2,000 files to Project | 3,008 | n/a | 447 | no type check |
| ts-morph: + enumerate 14,845 call expressions | 3,035 | n/a | 569 | |
| ts-morph: + `getSymbol()` on every callee | 6,184 | n/a | 766 | 8,069 of 14,845 callees resolved to a declaration; the rest unresolved because dependencies were not installed |

Takeaways:
- All engines finish a 2k-file project in single-digit seconds. Speed is not the deciding criterion for a CLI that scans one repo. The 3x oxc-vs-swc claim from oxc's docs (https://oxc.rs/docs/guide/usage/parser.html) held only in the warm case versus swc in my run; against Babel and TypeScript the gap was small. A third-party JS-binding benchmark also shows swc slower than oxc through Node (https://github.com/oxc-project/bench-javascript-parser , vendor-run).
- ts-morph with symbol resolution costs about 6 s and 770 MB RSS on this corpus. Fine for a CLI, notable for a 7 GB-limited CI runner on monorepos. Resolve symbols lazily (only for call sites a rule asks about).
- With dependencies not installed, only 54% of callees resolved. The tool must not assume `node_modules` exists (scanning a fresh clone in CI before `npm ci` is plausible). Rules should match by import specifier text (`from "stripe"`, `npm:stripe`) first, and use the type checker as an upgrade, not a requirement. This directly supports the PRD's "downgrade to confidence: low" rule.

### 1.4 Comparison table

| Criterion | ts-morph | TS compiler API (direct) | oxc-parser | swc | tree-sitter / ast-grep | Babel | Semgrep CE / Opengrep | CodeQL |
|---|---|---|---|---|---|---|---|---|
| Speed (2k files, parse) | ~3 s project (measured) | ~0.5-1 s parse (measured) | fastest warm, ~0.25 s (measured) | ~0.9 s warm (measured) | not measured; native, fast (unverified) | ~0.3 s warm (measured) | not measured (unverified) | database build is slow, minutes (unverified) |
| Type info / import and call resolution | Yes, full checker (needs deps installed for best results) | Yes, same checker | No semantic API documented for JS users on the docs page I read (https://oxc.rs/docs/guide/usage/parser.html); `oxc-resolver` (MIT, 11.25.0) does module resolution only | No | No | No (scope analysis only) | Semgrep "type-aware matching" in Opengrep README (https://github.com/opengrep/opengrep), depth unverified | Yes, strong |
| Data-flow | Build your own | Build your own | Build your own | Build your own | Build your own | Build your own | Taint mode; CE is **intraprocedural only**; cross-function and cross-file are Pro (https://docs.semgrep.dev/semgrep-code/semgrep-pro-engine-intro). Opengrep claims cross-function/cross-file taint (https://github.com/opengrep/opengrep) | Yes, best in class |
| Deno / edge functions | Parses TS fine; `npm:`, `jsr:`, URL imports and import maps do not resolve in the checker. Needs a custom resolver that records the specifier string. Env source is `Deno.env.get` (https://supabase.com/docs/guides/functions/secrets) | same | parses TS fine; specifiers are plain strings | same | same | same | parses TS regardless of runtime | JS/TS extraction assumes Node-style resolution (unverified) |
| TSX | Yes | Yes | Yes (`.ts(x)`; docs say 99% of Babel/TS tests pass) | Yes | Yes (separate grammar) | Yes (jsx plugin) | Yes (TSX listed by Opengrep) | Yes |
| Install size / `npx` friction | ~1.4 MB + 12 MB common, pure JS, no native | pure JS | ~3 MB, per-platform native optional dep | ~10 MB native, postinstall script (npm warned about install scripts in my install) | native or WASM (4.7 MB `web-tree-sitter` unpacked) plus grammar files; `tree-sitter-typescript` is 38 MB unpacked | 0.6 MB pure JS | **No npm package**: Semgrep on PyPI/brew; Opengrep ships standalone binaries via script (https://github.com/opengrep/opengrep). Cannot be `npx`-only | Separate multi-hundred-MB CLI (unverified), restricted license |
| License | MIT | Apache-2.0 | MIT | Apache-2.0 | MIT | MIT | engine LGPL-2.1; rules are separate (section 1.5) | CLI terms forbid private/commercial CI use and redistribution (https://github.com/github/codeql-cli-binaries/blob/main/LICENSE.md) |
| Maintenance | Single maintainer, last release Apr 2026, TS 7 risk | Microsoft, but JS API changing | very active | very active | very active | very active | very active | active |

### 1.5 Build on Semgrep instead of a custom AST engine?

Findings:
- Semgrep CE engine is LGPL-2.1. Rules in the `semgrep-rules` repo fall under Semgrep Rules License v1.0: "available only for internal business use", and vendors "cannot use Semgrep-maintained rules in competing products or SaaS offerings". Third-party registry rules inherit their repo's license (example given: Trail of Bits rules are AGPL-3.0). Embedding Semgrep in your own tool is routed to `partnerships@semgrep.com`. https://docs.semgrep.dev/licensing
- GitHub shows `semgrep/semgrep-rules` as license `NOASSERTION` and its `LICENSE` file contains a pointer to the Rules License v1.0. https://github.com/semgrep/semgrep-rules
- Taint mode has sources, sinks, sanitizers and propagators; custom propagators and interprocedural taint are Pro; interfile requires `--pro` and about 8 GB per core is recommended. https://docs.semgrep.dev/writing-rules/data-flow/taint-mode/overview
- Opengrep is a fork of Semgrep v1.100.0 "created by Semgrep Inc." per its README, LGPL-2.1, with cross-function and cross-file taint, Windows binaries, SARIF and JSON output. The README does not state its rules license. https://github.com/opengrep/opengrep

Why not make Semgrep the core:
1. **Wrong shape for half the rules.** SUPA-001..006 and RACE-003 need a SQL schema model and cross-artifact joins (column from migration A, policy from migration B, live-DB drift). PAY-003 joins code to schema. Semgrep rules match one language file at a time. (Reasoning, not a sourced claim.)
2. **Dominance and ordering rules** (PAY-001 "verification dominates the code path", RACE-002 "deduction after LLM call") are control-flow ordering queries. Taint mode answers "does X reach Y", not "is check C on every path to Y". Possible with pattern-not-inside tricks but brittle (reasoning).
3. **Install friction.** The PRD's UX is `npx vibe-audit`. Semgrep is Python or a binary and Opengrep is a binary downloaded by script; neither is installable as a normal npm dependency.
4. **Rule redistribution.** You cannot ship Semgrep-maintained rules in an open-source competing scanner. You would need to write all rules yourself anyway, so the "free rule corpus" benefit mostly disappears.
5. **CE depth.** Intraprocedural only in CE; cross-function needs Pro or the Opengrep fork.

Where Semgrep/Opengrep still helps: as an **optional companion** (`--engine semgrep` or SARIF ingestion) that users who already run it can merge. Shipping our own pattern-style rules under our license, runnable by Opengrep, is a possible v2 distribution channel. Keep our rule metadata able to export a Semgrep-compatible subset. Rule format dependency stays one-way.

CodeQL: rejected. CLI license forbids use on private repos and commercial CI and forbids redistribution, which conflicts with a tool aimed at solo founders with private repos. https://github.com/github/codeql-cli-binaries/blob/main/LICENSE.md

### 1.6 Recommendation

- **v1 engine: ts-morph**, pinned to the bundled TypeScript, used mostly syntactically (call sites, imports, route handler discovery) with the checker as an optional upgrade for resolving call targets when dependencies are installed.
- **Facts layer:** `ast/` exposes a small interface (`routes()`, `callsTo(importSpecifier, member)`, `envReads()`, `importGraph()`, `controlOrder(fn, a, b)`) so rules never touch ts-morph types. This is the swap point for oxc-parser + oxc-resolver if ts-morph stalls.
- **Optional fast prefilter:** oxc-parser or ast-grep to skip files that cannot match (no "stripe", "supabase" or "openai" substring). Not needed for speed at 2k files, so defer.
- **Deno/Supabase Edge Functions:** custom resolver that normalises `npm:stripe@x`, `jsr:@supabase/supabase-js`, `https://esm.sh/stripe` and `deno.json` import maps to canonical package names. This is a rule of thumb from general Deno knowledge, not re-verified here (unverified). Add `Deno.env.get` as an env-read source. Supabase's current docs list `SUPABASE_PUBLISHABLE_KEYS`/`SUPABASE_SECRET_KEYS` as defaults with `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` as legacy, so both name families must be tracked (https://supabase.com/docs/guides/functions/secrets).

---

## 2. SQL parsing

### 2.1 Candidates

| Package | License | Runtime | Latest / activity | PG versions | Notes |
|---|---|---|---|---|---|
| `libpg-query` 18.3.0 | MIT | **WASM-only build, no node-gyp** per README | published 2026-11-26; upstream C lib `pganalyze/libpg_query` 1,498 stars, BSD-3, release 18.1.0 (2026-09-30) | 13-18; "full API on PG 18+, parse-only on 13-17" | Real PG grammar. Bundlers (Next/Webpack/Turbopack) may need help locating `.wasm`; irrelevant for a Node CLI. Sync wrappers need an initial async call. https://github.com/launchql/libpg-query-node , https://github.com/pganalyze/libpg_query |
| `pgsql-parser` 18.4.10 | MIT | wraps libpg-query + deparser | 2026-12-12 (repo `constructive-io/pgsql-parser`, 241 stars) | follows libpg-query | Adds deparse; typed AST via `@pgsql/types` 18.0.0. https://github.com/constructive-io/pgsql-parser |
| `@supabase/pg-parser` 0.1.7 | MIT | WASM, works in Node/Deno/Bun/browser | published 2026-06-03; repo `supabase-community/pg-parser` has 15 stars (very young) | 15, 16, 17 at runtime | Multi-version, Deno-friendly (relevant if the scanner ever runs in Deno). https://github.com/supabase-community/pg-parser |
| `@pgsql/parser` 1.6.6 | MIT | WASM multi-version | 2025-11 | multiple | Same family as pgsql-parser. https://www.npmjs.com/package/@pgsql/parser |
| `pg-query-emscripten` 5.1.0 | MIT | emscripten WASM | last publish 2024-09-04 | old | Stale. Skip. https://www.npmjs.com/package/pg-query-emscripten |
| `sql-parser-cst` 0.48.0 | **GPL-2.0-or-later** | pure JS | active | multi-dialect | Preserves comments/whitespace, but GPL forces the whole CLI to be GPL-compatible. Skip. https://github.com/nene/sql-parser-cst |
| `pglast` | GitHub reports no SPDX license (405 stars) | Python wrapper of libpg_query | active | PG | Wrong language for an npm CLI. https://github.com/lelit/pglast |
| Postgres Language Server | MIT, 5,267 stars, 0.28.2 (2026-10-14) | Rust binary, npm wrapper `@postgrestools/postgrestools` 0.28.2 | active | PG | Has migration linting and database linting, ported from Squawk/splinter. Candidate reference or companion, not a library for our schema model. https://github.com/supabase-community/postgres-language-server |

### 2.2 Ability to parse Supabase migrations

All libpg-query-family parsers use the real PostgreSQL grammar, so `CREATE TABLE`, `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`, `CREATE POLICY`, `CREATE FUNCTION ... SECURITY DEFINER`, `CREATE VIEW`, `GRANT`, `CREATE INDEX` all parse into typed statement nodes (e.g. `CreatePolicyStmt`). I did not run a parse of real Supabase migrations this session (unverified in practice). Known gaps to design around (reasoning):
- **PL/pgSQL function bodies** are strings. The README says PL/pgSQL parsing needs the PG 18 build, so dynamic-SQL detection (`EXECUTE format(...)`) requires `libpg-query@18`.
- **psql meta-commands** (`\connect`, `\set`) appear in `pg_dump` files and make the whole file unparsable. Need a pre-splitter and a per-statement try/catch that records a `parse-failed` diagnostic rather than aborting.
- **Statement ordering:** replay migrations in filename (timestamp) order. Support `supabase/schemas/*.sql` declarative files too (unverified how common).
- **Privileges matter.** Splinter's RLS lint checks `has_table_privilege('anon'|'authenticated', ..., 'SELECT')` plus schemas in `pgrst.db_schemas`, not just `relrowsecurity` (https://github.com/supabase/splinter/blob/main/lints/0013_rls_disabled_in_public.sql). A static replay must therefore model `GRANT`/`REVOKE` and Supabase's default privileges, else SUPA-001 will over-report tables that anon cannot reach and under-report others. Add this to the `Schema` model.
- WASM startup cost is small; cache one parser instance.

**Recommendation:** `libpg-query` (via `pgsql-parser` only if deparse is wanted for fix generation) with `@pgsql/types`. Keep `@supabase/pg-parser` as a documented fallback, but its 15-star repo and 0.1.x version make it the riskier primary.

---

## 3. Live DB introspection

### 3.1 What to query

- `pg_class.relrowsecurity` and `relforcerowsecurity`, `pg_policies` (columns `schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check`; https://www.postgresql.org/docs/current/view-pg-policies.html), `pg_proc` (`prosecdef`, `proconfig` for `search_path`), `information_schema.columns`, plus `has_table_privilege`/`has_function_privilege` for anon/authenticated.
- Catalog visibility to a low-privilege role: pg_class and pg_policies readable without special grants is standard behaviour but I did not re-verify it in this session (unverified). `information_schema.table_privileges` only shows grants relevant to the current role (unverified), so prefer `has_*_privilege` and `aclexplode(relacl)`.

### 3.2 Can the tool just run splinter's SQL?

Yes, and this is the best build-vs-reuse win in this document.
- `supabase/splinter` is licensed "PostgreSQL" (permissive), 300 stars, release 2026.11.0 (2026-11-17). https://github.com/supabase/splinter
- A single query with every lint is in `splinter.sql` (about 93 KB), and each lint returns a fixed shape: `name, title, level, facing, categories, description, detail, remediation, metadata, cache_key`. Individual lints are in `lints/` (about 30 as of retrieval, including `0013_rls_disabled_in_public`, `0008_rls_enabled_no_policy`, `0024_rls_policy_always_true`, `0011_function_search_path_mutable`, `0028/0029_*_security_definer_function_executable`, `0023_sensitive_columns_exposed`, `0025_public_bucket_allows_listing`, `0010_security_definer_view`, `0015_rls_references_user_metadata`).
- These map directly onto SUPA-001, SUPA-002, SUPA-005, SUPA-006 and add checks the PRD lacks (user_metadata in RLS, exposed auth.users, security-definer views, sensitive columns exposed). Add them to PRD scope or credit splinter as the live-mode source.
- Caveat from the README: API-exposure lints depend on `pgrst.db_schemas`, which is absent in a plain `psql` connection and defaults to `public`. The tool should `SET LOCAL pgrst.db_schemas = '...'` inside its read-only transaction from `supabase/config.toml` (`[api] schemas`, unverified key name).
- Hosted alternative: Management API `GET /v1/projects/{ref}/advisors/security` returns the same `lints` array, needs OAuth scope `database:read` or fine-grained `advisors_read`, and is labeled experimental (https://supabase.com/docs/reference/api/v1-get-security-advisors). A search result described it as deprecated; the doc page I read did not (conflicting; treat as unstable). `POST /v1/projects/{ref}/database/query` accepts a `read_only` boolean and is Beta (https://supabase.com/docs/reference/api/v1-run-a-query). Users have to mint a personal access token, which is a higher-privilege credential than a read-only DB role, so prefer `--db-url`.

### 3.3 Read-only safety

- PostgreSQL docs: a read-only transaction disallows INSERT/UPDATE/DELETE/MERGE/COPY FROM on non-temp tables, all CREATE/ALTER/DROP, COMMENT, GRANT, REVOKE, TRUNCATE; but "This is a high-level notion of read-only that does not prevent all writes to disk." https://www.postgresql.org/docs/current/sql-set-transaction.html
- Recommended defence in depth (design, not sourced): (1) `BEGIN READ ONLY` per scan (works through transaction-mode poolers where session settings may not stick, unverified); (2) also pass `options=-c default_transaction_read_only=on` when allowed; (3) `statement_timeout` and `lock_timeout`; (4) only run our own static, parameterless queries (no user-provided SQL), so read-only mode is a backstop, not the main control; (5) refuse and exit 2 if `rolsuper`, `rolbypassrls` or membership in `service_role`/`postgres`-like roles; (6) document a copy-paste `CREATE ROLE vibe_audit_ro LOGIN ...` with `GRANT USAGE` only; (7) never print the connection string; redact in logs.
- Functions with side effects (e.g. `nextval`, advisory locks, `dblink`) are not blocked by READ ONLY in every case (unverified). Our fixed query set avoids them.

---

## 4. Secret detection

### 4.1 Options

| Option | Fit |
|---|---|
| gitleaks (MIT, 31,796 stars, v8.30.1 on 2026-03-21) | Go binary, so not an npm dependency. Its rules are a good pattern source. It has `stripe.go` (regex `(?:sk|rk)_(?:test|live|prod)_[a-zA-Z0-9]{10,99}`, entropy 2) plus `jwt.go`, `openai.go`, `anthropic.go`, `generic.go`, and supports baselines. 132 files in its rules dir. No Supabase-specific rule file found in that directory listing. https://github.com/gitleaks/gitleaks |
| secretlint (MIT, 1,516 stars, 14.1.0) | Node-native, plugin architecture, SARIF formatter package exists. Its packages listing shows only a handful of first-party rules (no-dotenv, no-homedir, k8s secret, secp256k1); most provider rules live in other packages I did not enumerate (unverified). https://github.com/secretlint/secretlint |
| trufflehog | AGPL-3.0. Do not link or vendor. https://github.com/trufflesecurity/trufflehog |
| Own regex table | Needed anyway for Supabase and vibe-coding specifics, and for the PRD's redaction and finding schema. |

### 4.2 Formats to detect (vendor-documented)

- Stripe: publishable `pk_`; secret `sk_`; restricted `rk_`; live `sk_live_`/`rk_live_`; organization keys `sk_org_live_`/`sk_org_test_`; webhook secrets are separate (`whsec_`, in the Dashboard under each endpoint). https://docs.stripe.com/keys . The PRD's SEC-001 lists only `sk_live_`/`rk_live_`; add `sk_org_live_`. Webhook signing secret `whsec_` prefix is from Stripe SDK knowledge and not on the page I fetched (unverified).
- Supabase: new keys `sb_publishable_` and `sb_secret_` (short strings, not JWTs); legacy `anon`/`service_role` are JWTs starting `eyJ`. A secret key is blocked by User-Agent in browsers but "this block isn't a security boundary". https://supabase.com/docs/guides/api/api-keys . For legacy keys, decode the JWT payload (no verification needed) and flag `role: "service_role"`. That is far more precise than any entropy heuristic and cheap.
- SUPA-004 and SEC-003 should flag `sb_secret_` and decoded `service_role` JWTs under `NEXT_PUBLIC_*`/`VITE_*`, plus any `sb_secret_` string literal.
- Entropy: use as a tiebreaker for generic patterns only (gitleaks uses per-rule entropy floors, e.g. 2 for Stripe). Do not rely on entropy for prefixed formats.

### 4.3 Git history

- gitleaks itself shells to `git log -p -U0 [--full-history --all --diff-filter=...]` and parses the patch stream. https://github.com/gitleaks/gitleaks/blob/master/sources/git.go
- isomorphic-git (8,414 stars, npm MIT 1.45.12; GitHub shows NOASSERTION) is a pure-JS git implementation (https://github.com/isomorphic-git/isomorphic-git). It has no built-in "patch per commit" stream; you'd walk trees and diff blobs yourself, which is slower and more code (reasoning, not benchmarked).
- **Recommendation:** shell out to the user's `git` with `execFile` (no shell, fixed args), stream `git log -p -U0 --all` with a size cap and a `--since`/`--max-commits` option, and degrade to a warning if `git` is absent. In the Action, remember `actions/checkout` is shallow by default, so history scans need `fetch-depth: 0` (reasoning from checkout defaults, unverified here).
- Findings in history must say "rotate the key" first, "remove from history" second, since a pushed secret is already compromised.

---

## 5. Output and integration

### 5.1 SARIF

- `@types/sarif` 2.1.7 (MIT) gives types. `node-sarif-builder` 5.0.0 (MIT) is a builder. `@microsoft/sarif-multitool` 5.10.0 on npm is a stub (2 KB unpacked) that wraps a .NET tool, useful for validating, not for generation. https://www.npmjs.com/package/@types/sarif , https://www.npmjs.com/package/node-sarif-builder , https://www.npmjs.com/package/@microsoft/sarif-multitool
- **Recommendation:** generate by hand with `@types/sarif` (the output is a small JSON document; fewer dependencies, deterministic ordering for baselines) and validate in CI against the official JSON schema or the multitool.
- GitHub code scanning limits (https://docs.github.com/en/code-security/code-scanning/integrating-with-code-scanning/sarif-support-for-code-scanning): 10 MB gzip per file; 20 runs per file; 25,000 results per run (only top 5,000 shown, by severity); 25,000 rules per run; locations per result capped (docs conflict: 1,000 with 100 shown, or 10). Only `version: 2.1.0`. Required: `$schema`, `runs[].tool.driver`, `results[].message.text`, `locations[]`, `partialFingerprints`; empty strings are not allowed in required fields. Only `primaryLocationLineHash` is used for matching. `security-severity` must be >0 and <=10 (>9 critical, 7-8.9 high, 4-6.9 medium, 0.1-3.9 low). Each `run` may hold results for one tool only.
- Design implications: map Critical/High/Medium/Low to e.g. 9.5/8.0/5.0/2.0; set `partialFingerprints.primaryLocationLineHash` from our stable finding fingerprint (also use it for `--baseline`); put `fix` and `whyItMatters` into rule `help.markdown`; cap and sort findings before emission; never put unredacted secrets in `snippet`/`message`.
- Whether code scanning is available on private repos without paid GitHub security licensing is not confirmed here (unverified). Check before promising the SARIF path to private-repo users; keep job summary and PR comment as the free path.
- Forks: GitHub's page says uploading for `pull_request` events is always allowed in code scanning, but a fork-PR token being read-only and failing the upload step was only inferred, not confirmed (unverified). Test it.

### 5.2 GitHub Action packaging

| Option | Pros | Cons | Source |
|---|---|---|---|
| Composite (steps: setup-node, `npx -y vibe-audit-cli@x.y.z`, `github/codeql-action/upload-sarif`) | No committed `dist/`, Linux/macOS/Windows, can reuse upload-sarif, trivially version-pinned | `shell:` required on each `run` step; inputs via `inputs` context, not `INPUT_*` env | https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax |
| JavaScript action (`runs.using: node24`, bundled with ncc or tsdown) | Faster than Docker, all three OSes, can call the checks/annotations API directly | Must commit bundled `dist/`; must track Node runtime | https://docs.github.com/en/actions/sharing-automations/creating-actions/about-custom-actions |
| Docker action | Pinned environment | Linux only, slowest | same page |

- Node 20 is no longer available on Actions runners; JS actions must declare `node24`. https://github.blog/changelog/2026-09-24-node-20-is-no-longer-available-in-github-actions/ (exact removal day conflicts between GitHub changelog entries). `runs.using` accepts `node20` or `node24` per the metadata docs, but target `node24`.
- `vercel/ncc` 0.45.1 (MIT, 9,835 stars) is active; tsdown can also bundle. https://github.com/vercel/ncc
- Marketplace: public repo, a single root `action.yml`, unique name, accept the Developer Agreement, publish via release with 2FA; no GitHub review. Branding colour and Feather icon are optional. https://docs.github.com/en/actions/sharing-automations/creating-actions/publishing-actions-in-github-marketplace
- **Recommendation:** ship a composite Action first (pinned `npx` version, `--format sarif`, upload step, `$GITHUB_STEP_SUMMARY` markdown). Move to a bundled `node24` JS action only if you need richer PR feedback. Use a distinct `category` per upload so runs do not clobber each other (unverified detail).

### 5.3 PR annotations

- Workflow commands (`::error file=...,line=...::`) create annotations with `file`, `line`, `endLine`, `col`, `title` params. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands . The Checks API says Actions is limited to **10 warning and 10 error annotations per step**, and a request takes at most 50 annotations; creating check runs needs a GitHub App. https://docs.github.com/en/rest/checks/runs
- So annotations cannot carry a full report. Use SARIF (code scanning alerts and PR check), a sticky PR comment (needs `pull-requests: write`), and the job summary. Annotate only the top N Critical/High.

### 5.4 CLI and monorepo tooling

| Tool | Facts | Verdict |
|---|---|---|
| commander | 28,469 stars, MIT, 15.1.0 (2026-11-09), push 2026-12-14 | Use. https://github.com/tj/commander.js |
| citty | 1,450 stars, MIT, 0.2.2 | Small and fine, but 0.x. https://github.com/unjs/citty |
| clipanion | MIT, 4.0.0-rc.4, last publish 2024-09-06 | Stale. Skip. https://github.com/arcanis/clipanion |
| pnpm | 37,268 stars, MIT, 12.29.0 | Use for workspaces. https://github.com/pnpm/pnpm |
| changesets | 12,621 stars, MIT | Use for versioning/publish. https://github.com/changesets/changesets |
| tsup | README: "not actively maintained anymore. Please consider using tsdown" | **Replace with tsdown** (4,369 stars, MIT, 0.23.10, pre-1.0). https://github.com/egoist/tsup , https://github.com/rolldown/tsdown |
| vitest | 17,608 stars, MIT, 5.1.2 | Use. https://github.com/vitest-dev/vitest |

---

## 6. Dynamic harness

### 6.1 Two-account IDOR

- Sign in each test user with `supabase.auth.signInWithPassword({ email, password })` and use the returned session client. The docs warn that errors "may be ambiguous" about wrong password vs missing account vs social-only accounts. https://supabase.com/docs/reference/javascript/auth-signinwithpassword (`@supabase/supabase-js` 2.120.0, MIT).
- Rate limits: token endpoint 150 requests per 5 minutes per IP, sign-ups/OTP 30 per 5 minutes, built-in SMTP sends 2 emails per hour. https://supabase.com/docs/guides/auth/rate-limits . So: **sign in once per user and reuse tokens**; do not let the tool create accounts (needs email confirmation or the service role). Require pre-provisioned test users and fail with instructions otherwise.
- Test matrix per table: A inserts, B select/update/delete by id, and anon select. Use unique marker values and a cleanup step that only deletes rows the tool created. Default to `select` (read) probes first; write probes need an explicit flag.

### 6.2 Race testing

- Use `undici` (8.14.1, MIT, Node-core-adjacent, 7,827 stars) with a connection `Pool` and a start barrier (`Promise.all` after warmed connections). `autocannon` (MIT, 9.0.0) is for load measurement, not synchronised races; **k6 is AGPL-3.0** (https://github.com/grafana/k6), do not embed.
- Jitter matters. PortSwigger's research shows last-byte sync gives a median spread of about 4 ms for 20 requests and the HTTP/2 **single-packet attack** about 1 ms, making "20-30 requests arrive at the server simultaneously". https://portswigger.net/research/smashing-the-state-machine . Whether undici can reproduce single-packet batching (HTTP/2 option `allowH2`) is unverified; plan on plain concurrent HTTP/1.1 plus many attempts, and report `not reproduced` as inconclusive, never as safe.
- RACE-001 confirmation = start with balance B, send N parallel deductions of x, expect final = B - N*x only if guarded; any final balance higher than that, or negative, confirms. Run only against local/staging; cap N (e.g. 20) and cost (LLM endpoints cost money; require a stub or mock mode).

### 6.3 Stripe webhook forging

- `stripe-node` (MIT, 23.3.0) exposes `stripe.webhooks.generateTestHeaderString` and `generateTestHeaderStringAsync` plus `constructEventAsync`; verified in source. https://github.com/stripe/stripe-node/blob/master/src/Webhooks.ts
- Harness: (a) POST with no `stripe-signature`; (b) POST with a forged signature using a random secret; (c) optionally a correctly signed event with the user-provided test webhook secret to verify the endpoint works at all (control). Report PAY-001 confirmed only if (a) or (b) returns 2xx **and** the control passes, to avoid false confirmation from an endpoint that returns 200 on everything. Use only test-mode IDs and fake events.

### 6.4 Safety and ethics for shipping this in OSS

Comparable-tool evidence (what I could verify):
- sqlmap embeds a legal disclaimer string in source: "Usage of sqlmap for attacking targets without prior mutual consent is illegal. It is the end user's responsibility to obey all applicable local, state and federal laws..." https://github.com/sqlmapproject/sqlmap/blob/master/lib/core/settings.py
- nuclei: its README has no "Disclaimer" section in what I fetched; it warns that running nuclei as a service "may pose security risks". https://github.com/projectdiscovery/nuclei (a search suggested a disclaimer heading exists; I could not confirm its text)
- garak: README describes itself like nmap/Metasploit for LLMs and I found no explicit authorization language in README or SECURITY.md (SECURITY.md is NVIDIA's vulnerability-reporting policy). https://github.com/NVIDIA/garak

Conclusion: norms vary, so write our own. Proposed guardrails (design):
1. Separate package/command (`@vibe-audit/exploit`), never imported by `scan`, never in the Action.
2. Allowlist of loopback, RFC1918 and `*.local` hosts by default; any other host needs `--i-own-this-target` AND a typed confirmation of the hostname (not just a flag).
3. Refuse well-known SaaS hosts for Supabase/Stripe production domains? Practical rule: warn when the Supabase project URL is not the one found in the user's own repo `.env`/`config.toml` (target-ownership heuristic).
4. Test-mode Stripe only; refuse `sk_live_`; refuse `whsec_` that look live where detectable (unverified).
5. Rate and count caps, `--dry-run` that prints the plan, a banner with legal text modelled on sqlmap's, and a `RESPONSIBLE_USE.md` + `SECURITY.md` with a disclosure contact.
6. Output is a reproduction (curl/supabase-js) for the owner's own app; no scanning-by-domain, no target lists, no crawling.
7. No telemetry; no upload of tokens; redact all JWTs and keys in reports.

---

## 7. Rule format and testing

### 7.1 Declarative vs TS functions

| Dimension | Declarative YAML (Semgrep-like) | TS functions with metadata |
|---|---|---|
| Fit for our rules | Good for "call X with arg pattern Y" (PAY-004, LLM-003 `max_tokens`) | Needed for cross-artifact joins (SUPA-003), ordering/dominance (PAY-001, RACE-002), schema+code (PAY-003), drift |
| Contributor barrier | Low for simple rules | Moderate; TypeScript is the target audience's language |
| Type safety / refactor | None | Full |
| Tooling cost | Must build a matcher DSL and its bugs | None |
| Ecosystem | Reuse Semgrep docs/habits, optional export | Own ecosystem |

**Recommendation:** rules are TS modules `{ meta, detect(ctx) }` where `meta` is plain serialisable data (id, title, severity, confidence rules, CWE/OWASP refs, `whyItMatters`, fix template, fixture paths). That matches PRD "data plus a function". Provide a small helper library of common queries (`ctx.calls('stripe', 'paymentIntents.create')`), so most rules are 20-40 lines. Add a declarative "pattern rule" shortcut later only if contributors ask.

### 7.2 Fixture testing

- Semgrep's convention: comments immediately before the line: `ruleid: <id>` (must report), `ok: <id>` (must not), `todoruleid:`/`todook:` (known gaps, non-failing); `semgrep --test` pairs rule and test file by name. https://docs.semgrep.dev/writing-rules/testing-rules
- ESLint RuleTester: `valid` / `invalid` arrays, `errors` by `messageId`, `output` for fix results. https://eslint.org/docs/latest/integrate/nodejs-api#ruletester . typescript-eslint publishes `@typescript-eslint/rule-tester` (8.76.0) if we want a ready harness. https://www.npmjs.com/package/@typescript-eslint/rule-tester
- **Recommendation:** adopt the Semgrep-style annotation in fixture files (`// ruleid: PAY-001`, `// ok: PAY-001`, `-- ruleid: SUPA-001` in SQL) because it works across TS, SQL and `.env` fixtures with one runner, and keeps the vulnerable/safe pair side by side. Layer on: (1) a `fix` test that applies the fix and re-scans to assert the finding disappears, (2) a coverage test that every rule has at least one `ruleid` and one `ok` fixture (matches PRD 6 preamble), (3) snapshot tests of SARIF/JSON for determinism, (4) a fuzz/regression folder of real-world false positives.

### 7.3 Benchmark corpus

Existing, verified:
| Corpus | License | Stars | Last push | Use |
|---|---|---|---|---|
| OWASP Juice Shop | MIT | 14,768 | 2026-12-14 | Express/Angular, not Supabase or Stripe; useful for generic secrets/authz noise checks. https://github.com/juice-shop/juice-shop |
| OWASP NodeGoat | Apache-2.0 | 2,096 | 2024-06-15 | Stale; Node/Express. https://github.com/OWASP/NodeGoat |
| OpenSSF CVE Benchmark | MIT | 176 | 2024-03-12 | Real JS CVEs with fixed/vulnerable commits; stale; pattern for labeling. https://github.com/ossf-cve-benchmark/ossf-cve-benchmark |
| Intentionally vulnerable Supabase repos | mixed/unclear | 0-1 stars each | 2026-08 to 2026-12 | `HW006-J/rls-red-alert-demo-target`, `vibeshield-sec/rlsclamp-demo`, `nmduc22112007-design/rls-lab`. Found via `gh search repos`; license not checked; tiny and unvetted. Treat as inspiration, write our own fixtures. |

No established, maintained "vulnerable Supabase/Stripe/Next.js" benchmark showed up, so the project's `examples/vulnerable-lovable-saas` is likely the first of its kind (absence of evidence from my searches only).

Building a labeled corpus of public vibe-coded repos, ethically:
1. **Source:** GitHub search for repos containing `lovable-tagger` in `package.json`, `.cursorrules`, `.bolt`, etc., filtered by OSI license (`license:mit`, `apache-2.0`...), non-fork, non-archived. Store only repo URL + commit SHA + labels, not copies, unless the license allows (respect attribution).
2. **Local static analysis only.** Never run `exploit`, never contact the deployed app, never hit a Supabase URL found in the repo, never use a key found in the repo. Findings that reveal live credentials: stop, do not test them, and notify the owner privately (and use the provider's rotation channel). Do not publish repo names with unfixed critical findings; publish aggregate stats and anonymised examples (check with the research-ethics guidance in the studies file).
3. **Labeling:** two independent labelers per sampled finding, adjudicate disagreements, record Cohen's kappa; sample stratified by rule and severity; report per-rule precision (from sampled findings) and recall (from seeded vulnerabilities injected into clean repos plus known-vulnerable fixtures), with confidence intervals. Never claim recall from found-in-the-wild data alone.
4. **Seeded corpus:** take clean repos, programmatically inject known defects (remove `ENABLE ROW LEVEL SECURITY`, move `constructEvent` after `req.json()`), giving ground truth without exploiting anything.
5. **Hold-out:** keep 20% of the corpus unseen until release to avoid tuning to it.
6. Publish methodology and the script, not the target list.

---

## 8. Recommended architecture (reuse vs build)

```
packages/
  core/
    project/   BUILD  file discovery, framework/builder detection, env graph
    ast/       BUILD on REUSE ts-morph (bundled TS 6.0.2); facts interface; Deno specifier resolver
    sql/       REUSE libpg-query (WASM) + BUILD replay -> Schema (incl. GRANT/default privileges)
    db/        REUSE splinter SQL (PostgreSQL license, vendored with attribution) + BUILD read-only runner using `pg`/`postgres`
    secrets/   BUILD rule table (seeded from gitleaks MIT patterns) + Supabase/Stripe formats; git via `execFile('git')`
    rules/     BUILD  TS modules {meta, detect}; fixtures with ruleid/ok annotations
    report/    BUILD  pretty/json/markdown; SARIF by hand with @types/sarif
  cli/         REUSE commander
  exploit/     REUSE supabase-js, undici, stripe-node; BUILD gating + matrix + repro output
  action/      BUILD composite action first, node24 JS action later
tooling: pnpm, changesets, tsdown, vitest
```

Reuse list: ts-morph, libpg-query, splinter lints, gitleaks patterns (as data, MIT), commander, @types/sarif, supabase-js, undici, stripe-node, pnpm/changesets/tsdown/vitest.
Build list: rule engine and facts layer, Schema model and drift diff, data-flow-lite (intraprocedural + one-hop), the 30-odd rules, redaction, baseline/fingerprints, report renderers, gating for exploit, fixture runner.
Do not use: Semgrep rules (license), CodeQL (license), sql-parser-cst (GPL), k6/trufflehog (AGPL), clipanion/tsup (stale/unmaintained), pg-query-emscripten (stale).
Project licence: MIT or Apache-2.0 is compatible with all reuse choices above; splinter and libpg_query (BSD-3) need attribution notices in a `THIRD_PARTY_NOTICES` file.

---

## 9. Risks

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| 1 | ts-morph stalls on TS 7.1's new API | Medium / High | Facts-interface isolation; pinned bundled TS 6.0.2; prototype oxc-parser + oxc-resolver spike early |
| 2 | Type resolution fails when deps not installed (54% callee resolution in my run) | High / Medium | Specifier-text matching first, checker optional, confidence downgrade |
| 3 | Static SQL replay disagrees with live state (grants, default privileges, applied-by-hand SQL) | High / High | Model GRANT/REVOKE; drift diff in `--db-url`; label static results `confidence: medium` when grants unknown |
| 4 | Splinter lints change upstream | Medium / Low | Vendor a pinned version; refresh script; test against `splinter` fixtures |
| 5 | Libpg-query PG-version coverage (PL/pgSQL only on PG 18 build) | Medium / Low | Use 18 build; per-statement failure tolerance |
| 6 | SARIF upload surprises: private-repo availability, fork PR tokens, result truncation at 5,000 | Medium / Medium | Test early; summary+PR-comment fallback; sort by severity before cap |
| 7 | Exploit harness misuse against third parties (legal/reputational) | Medium / High | Separate package, hostname confirmation, local-only default, no Action integration, banner, RESPONSIBLE_USE.md |
| 8 | Race tests give false "not reproduced" | High / Medium | Report as inconclusive; repeat; document single-packet limitation |
| 9 | False positives destroy trust (regex-era problem) | High / High | Fixtures with `ok:` cases, per-rule precision tracking on corpus, confidence levels |
| 10 | Semgrep/Opengrep ecosystem makes a custom engine look redundant | Medium / Medium | Position on cross-artifact (code + schema + live DB + billing logic) checks Semgrep cannot do |
| 11 | Corpus building exposes real credentials or harms owners | Medium / High | Static only, no testing of found creds, private notification, publish aggregates |
| 12 | Action runtime churn (Node 20 removal) | Low / Medium | Composite action first; `node24` when bundling |
| 13 | Supply chain: `npx` in CI pulling a compromised release | Low / High | Pin exact version, npm provenance, lockfile, signed releases |
| 14 | Memory use on big monorepos (766 MB RSS at 2k files with symbol resolution) | Medium / Low | Lazy symbol resolution, file-scoped Projects, `--max-files` |

---

## 10. PRD changes

1. **Section 7 runtime:** change "Node 20+" to Node 22+ (Node 20 is gone from Actions runners; Action must declare `node24`). Section 7 "Built with `tsup`" -> `tsdown` (tsup self-declares unmaintained).
2. **Section 7 ast/:** replace "ts-morph/TypeScript compiler API wrappers" with "ts-morph (bundled TS 6.x) behind a facts interface; do not depend on the user's `typescript` package; no TS 7 API dependency". Add Deno specifier resolver and `Deno.env.get` as env source.
3. **Section 7 sql/:** name `libpg-query` explicitly; add GRANT/REVOKE and default-privilege modelling to the `Schema` object; add per-statement parse-failure diagnostics.
4. **Section 6.1 / db/:** state that live mode runs vendored **splinter** SQL (credit and license notice) inside `BEGIN READ ONLY`, sets `pgrst.db_schemas`, refuses superuser/BYPASSRLS roles, and note read-only mode is defence in depth. Add rules from splinter missing today: RLS referencing `user_metadata`, exposed `auth.users`, security-definer views, sensitive columns exposed, public bucket listing, always-true policies.
5. **Section 6.2:** add `sb_secret_` (new Supabase secret key), decoded legacy `service_role` JWT, `sk_org_live_`/`rk_` formats; keep `sb_publishable_` and anon JWT as informational only. History scan via `git log -p`, with `fetch-depth: 0` note for Action.
6. **Section 6.6 finding schema:** add `fingerprint` (stable hash used for baselines and SARIF `partialFingerprints.primaryLocationLineHash`), `cwe`, numeric `security-severity` mapping, and `ruleHelpUrl`. State SARIF caps (5,000 shown results) and sorted truncation.
7. **Section 5/8 Action:** composite action first with pinned `npx` version; JS `node24` action later; PR feedback = SARIF + summary + sticky comment (annotation limit of 10 error + 10 warning per step). Document `permissions: security-events: write, contents: read, pull-requests: write`.
8. **Section 6.7 exploit:** require pre-provisioned test users (no account creation; Supabase auth rate limits); sign in once and reuse tokens; PAY-001 "confirmed" only when a signed control request succeeds; race results are "reproduced / inconclusive", never "safe"; hostname-typed confirmation; test-mode Stripe only; cap N and cost; add `RESPONSIBLE_USE.md`.
9. **Section 7 rules:** specify fixture annotation syntax `ruleid:`/`ok:`/`todoruleid:` across TS, SQL and env fixtures; rule-coverage test; fix-then-rescan test; seeded-mutation corpus.
10. **Section 9 (metrics):** require precision measured on a labeled sample (two labelers) and recall on a seeded corpus; report confidence intervals; do not publish repo lists.
11. **Section 10 (risks):** add the TypeScript 7 API risk, static-vs-live drift, and corpus-ethics items above.
12. **Licensing:** state the project licence (MIT or Apache-2.0), add `THIRD_PARTY_NOTICES`, and add a "do not depend on" list (Semgrep rules, CodeQL CLI, GPL/AGPL libs).
13. **New non-goal:** "No Semgrep/CodeQL embedding in v1." Optional later: export a Semgrep-compatible rule subset and ingest external SARIF.

## 11. Open items I could not verify

- Real parse of actual Supabase migration files with libpg-query (no run this session).
- Semgrep/Opengrep scan speed and memory on the same 2k-file corpus (neither installed).
- SARIF upload behaviour on private repos and fork PRs.
- undici HTTP/2 single-packet capability.
- Whether pg catalogs and `information_schema` give a minimal-privilege role everything needed (standard Postgres behaviour, not re-checked).
- Deno import-specifier handling details and `supabase/config.toml` key for exposed schemas.
- nuclei's exact disclaimer wording.
