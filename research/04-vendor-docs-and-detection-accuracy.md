# 04 - Vendor docs and detection accuracy

Retrieved: 2026-12-15. Scope: technical accuracy of PRD section 6 rules, from vendor primary docs. Every claim has a URL. Items marked **[UNVERIFIED]** were not confirmed from a primary source in this pass. Page text came through a summarizing fetch tool, so quotes are as relayed; re-check exact wording before putting anything in user-facing rule docs.

---

## 1. Supabase

### 1.1 RLS semantics

Source: https://supabase.com/docs/guides/database/postgres/row-level-security

- RLS on, no policy: "Once RLS is enabled, no data is accessible through the API when using a publishable key, until you create policies." So enabled-with-no-policy is **deny**, not a vulnerability. Grants are a separate layer: "Adding policies doesn't take those grants back."
- Linter agrees: lint `0008_rls_enabled_no_policy` is level **INFO**, "No rows are readable or writable through the APIs"; resolution suggests an explicit `using (false)` policy to document intent (https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).
- service_role: "A secret key authorizes access through the `service_role` Postgres role, which has the `bypassrls` attribute." Nuance: "A secret key bypasses RLS only when the request carries no user access token."
- Roles: `anon` = unauthenticated request; `authenticated` = signed in. "Using the `anon` Postgres role is different from an anonymous user in Supabase Auth." (Anonymous sign-ins get role `authenticated`; see lint 0012 below.)
- `auth.uid()` returns null for any JWT without a `sub` claim, including every anon request. The docs warn that `or auth.uid() is null` returns every row to anyone without a user ID.
- Performance pattern `(select auth.uid())`: wrapping lets Postgres cache per statement instead of per row. Lint `0003_auth_rls_initplan` (WARN, performance) flags the unwrapped form. Not a security issue; do not report as one.
- `USING` decides which existing rows can be touched; `WITH CHECK` decides what the resulting row may look like. If `WITH CHECK` is omitted on an UPDATE/ALL policy, `USING` is used for both. An `UPDATE` needs a matching `SELECT` policy.
- Views: "Views bypass RLS by default because they are usually created with the `postgres` user." On Postgres 15+, `security_invoker = true` makes the view obey the caller's RLS. Lint `0010_security_definer_view` is **ERROR**.
- SECURITY DEFINER functions run as the creator; docs say set `search_path = ''` and never create them in an exposed schema.

### 1.2 Storage

Source: https://supabase.com/docs/guides/storage/security/access-control

- "Storage denies every file operation until a policy on the `storage.objects` table allows it."
- "A public bucket exposes every file it holds to anyone who has the file's path, whatever policies you write." Public-bucket downloads skip policy checks. Policies still govern upload, list, move, copy, update, delete and signed-URL creation.
- Secret-key requests skip every policy.
- Config: `[storage.buckets.<name>] public` defaults to false (https://supabase.com/docs/guides/local-development/cli/config). So a bucket is public only if explicitly set in `config.toml` or created public via SQL (`storage.buckets.public = true`).
- Lint `0025_public_bucket_allows_listing` (WARN): public bucket with broad SELECT policy makes it listable.
- Shared-upload pitfall from the docs: an `insert` policy for any signed-in user combined with a per-user read policy lets users write into others' folders.

### 1.3 API key model (status as of 2026-12-15)

Source: https://supabase.com/docs/guides/api/api-keys

- New: publishable `sb_publishable_...` (safe in browser/source, maps to `anon`/`authenticated`) and secret `sb_secret_...` (maps to `service_role`, bypasses RLS, backend only).
- Legacy `anon` / `service_role` keys are long-lived JWTs starting `eyJ`. Docs: "Supabase is deprecating the `anon` and `service_role` keys in early 2027." Both systems run in parallel until the user disables legacy keys in Settings > API Keys.
- Secret/publishable keys are "short strings, not JWTs"; send in `apikey` header, not `Authorization: Bearer`.
- Secret keys carry a User-Agent browser check that returns 401 from a browser, but the docs state a leaked key still must be rotated.
- JWT signing keys (https://supabase.com/docs/guides/auth/signing-keys): legacy single shared JWT secret (HS256) signs anon, service_role and user tokens; "No longer recommended". Asymmetric (ES256 preferred, RS256) published via `/auth/v1/.well-known/jwks.json`. A leaked legacy JWT secret lets an attacker mint tokens and impersonate users; docs warn against putting shared secrets in `NEXT_PUBLIC_`/`VITE_` variables. Also: "Turn off 'Verify JWT' on Edge Functions, and verify with `supabase.auth.getClaims()`" before rotating away from the legacy secret.

Scanner implications:
- A service_role key leak is detectable two ways: `sb_secret_` prefix (high confidence), or a JWT whose decoded payload has `"role":"service_role"`. A plain `eyJ...` regex without decoding will flag the harmless anon key. Decode the middle segment (base64url) and check `role`.
- The legacy JWT secret itself (env names like `SUPABASE_JWT_SECRET`, `JWT_SECRET`) in client code or `NEXT_PUBLIC_`/`VITE_` is Critical; it is a distinct rule from service_role.
- Do not flag `sb_publishable_` or anon JWTs; they are designed to be public.

### 1.4 Database linter (splinter): security lints

Sources: https://supabase.com/docs/guides/database/database-linter (list), https://github.com/supabase/splinter (implementation; `splinter.sql` at repo root, one view per lint). Level "Category" below is inferred from topic where the page does not state it. Lint pages: `https://supabase.com/docs/guides/database/database-linter?lint=<id>`.

| ID | Level | Topic |
|---|---|---|
| 0002_auth_users_exposed | ERROR | view exposes `auth.users` |
| 0006_multiple_permissive_policies | WARN | multiple permissive policies (listed under security; also perf) |
| 0007_policy_exists_rls_disabled | INFO | policies exist, RLS off (policies not enforced) |
| 0008_rls_enabled_no_policy | INFO | RLS on, no policy (deny) |
| 0010_security_definer_view | ERROR | public view runs as definer, bypasses RLS |
| 0011_function_search_path_mutable | WARN | function without fixed search_path |
| 0012_auth_allow_anonymous_sign_ins | INFO | anonymous sign-ins can match "authenticated" policies |
| 0013_rls_disabled_in_public | ERROR | public table with RLS off |
| 0014_extension_in_public | WARN | extension in public schema |
| 0015_rls_references_user_metadata | ERROR | policy trusts user-editable `user_metadata` |
| 0016_materialized_view_in_api | WARN | matview exposed, cannot be RLS-protected |
| 0017_foreign_table_in_api | WARN | foreign table exposed |
| 0019_insecure_queue_exposed_in_api | ERROR | pgmq queue exposed |
| 0022_extension_versions_outdated | WARN | outdated extension |
| 0023_sensitive_columns_exposed | ERROR | likely-sensitive columns API-accessible without RLS |
| 0024_permissive_rls_policy | WARN | always-true policy (`USING (true)`, `WITH CHECK (true)`, `1=1`, no clause) |
| 0025_public_bucket_allows_listing | WARN | listable public bucket |
| 0026_pg_graphql_anon_table_exposed | WARN | object visible in GraphQL schema to anon |
| 0027_pg_graphql_authenticated_table_exposed | WARN | same for authenticated |
| 0028_anon_security_definer_function_executable | WARN | definer function callable by anon |
| 0029_authenticated_security_definer_function_executable | WARN | callable by authenticated |
| 0031_anon_dynamic_sql_function_executable | ERROR/WARN | anon-callable function that EXECUTEs caller-supplied SQL |
| 0032_authenticated_dynamic_sql_function_executable | ERROR/WARN | same for authenticated |

Non-security lints exist (0001, 0003, 0004, 0005, 0009, 0018, 0020, 0021, 0030, plus four `log_*_error_rate_high` health entries). IDs 0001-0032 are all present; no later ID found on the page. The fetch tool truncated the page once, so a lint after 0032 is possible **[UNVERIFIED]**.

Lint 0024 documents its own false positive: intentionally public tables (blog posts, catalogs). Lint 0013 lists no false positives.

### 1.5 Security Advisor and production checklist

- Advisors UI: security/performance/health pages under the dashboard (`https://supabase.com/dashboard/project/_/advisors/security`).
- Production checklist (https://supabase.com/docs/guides/security/production-checklist): "Enable Row Level Security (RLS) on every table"; RLS on replicated tables (RLS does not filter Postgres Changes `DELETE` events; use Broadcast with Realtime Authorization); SSL enforcement; network restrictions; MFA; email confirmations; remove test phone numbers; OTP expiry <= 3600s; custom SMTP; threat review. The page has no dedicated secrets item.

### 1.6 PostgREST exposure, grants and RPC

Source: https://supabase.com/docs/guides/api/securing-your-api, https://supabase.com/docs/guides/database/functions

- Exposed schemas default (CLI `config.toml`): `schemas = ["public", "storage", "graphql_public"]`.
- On existing projects, new objects in `public` get default grants to `anon`, `authenticated`, `service_role`: tables (select/insert/update/delete/truncate/references/trigger, maintain on PG17), functions `execute`, sequences usage/select/update. "Default privileges don't bypass RLS."
- **Functions:** new functions are executable by every role because Postgres grants `EXECUTE` to `PUBLIC`; a schema-level revoke cannot remove this; "RLS doesn't apply to functions." Fix: `revoke execute on function ... from anon` (and from `public`), grant back selectively. Functions called from RLS policies break if you revoke from PUBLIC without re-granting.
- Prefer `security invoker` (default); if definer, set `search_path`, check ownership in body.
- **Platform default change (important, dated):** per https://github.com/orgs/supabase/discussions/45329 : new tables in `public` stop being auto-granted to Data API roles. Timeline: 2026-04-28 opt-out at creation for new projects; 2026-05-30 opt-out becomes default for new projects; **2026-10-30 applies to existing projects** (only tables created after that date; existing tables keep grants). Missing grant yields `42501` permission denied. Replaying migrations (`supabase db reset`, preview branches) can re-enable automatic grants if the migration history contains default-privilege statements (community reports, not official). Status of the Oct 30 cutover on a given project is **[UNVERIFIED]** from the docs; the securing-your-api page itself says only "Supabase is changing the platform default".

Implication: "table without RLS" is no longer always "world-writable." Exposure = RLS off AND grants to anon/authenticated AND schema exposed. A migration-only scanner should parse `GRANT`/`REVOKE`/`ALTER DEFAULT PRIVILEGES` and set confidence accordingly; live introspection (`information_schema.role_table_grants`, `pg_default_acl`) is the only authoritative source.

### 1.7 Edge Functions auth

Sources: https://supabase.com/docs/guides/functions/auth, https://supabase.com/docs/guides/local-development/cli/config

- `verify_jwt` defaults to true; disable with `[functions.<name>] verify_jwt = false` in `supabase/config.toml` (the CLI `--no-verify-jwt` flag also overrides it, per the config page). Docs do not say whether an anon-key JWT passes the platform check **[UNVERIFIED]**; treat `verify_jwt = true` as "any valid project JWT", not "signed-in user". Signed-in user checks need `getClaims()`/`getUser()` or the `withSupabase` helper in the handler.
- Entrypoint default: `supabase/functions/<name>/index.ts`.

---

## 2. Stripe

### 2.1 Webhook signature verification

Source: https://docs.stripe.com/webhooks

- Verify using payload, `Stripe-Signature` header and `whsec_` secret via official libraries. "Stripe requires the raw body of the request to perform signature verification... Any manipulation to the raw body of the request causes the verification to fail."
- Per-endpoint secrets: "Stripe generates a unique secret key for each endpoint." Test vs live endpoints differ. Secrets can be rolled with up to 7 days overlap, during which the header carries multiple `v1` signatures.
- Replay: signed `t=` timestamp; "Our libraries have a default tolerance of 5 minutes." "Don't use a tolerance value of `0`... disables the recency check entirely." stripe-node confirms: `DEFAULT_TOLERANCE` = 300s, tolerance 0 skips the timestamp check; `constructEvent`/`constructEventAsync` accept `string | Uint8Array`, otherwise error says payload "must be provided as a string or a Buffer" (https://raw.githubusercontent.com/stripe/stripe-node/master/src/Webhooks.ts). Both reject thin events (`v2.core.event`); thin events use `client.parseEventNotification` (Python doc example on the webhooks page; JS equivalent **[UNVERIFIED]**).
- Docs also say use IP allowlisting and signature verification; IP allowlisting is not detectable in app code.
- Do not authenticate from the debug entries (`secret`, `destination`, `payload`) in the header.

Next.js specifics:
- App Router Route Handler: read with `await request.text()`; "unlike API Routes with the Pages Router, you do not need to use `bodyParser`" (https://nextjs.org/docs/app/api-reference/file-conventions/route). `await request.json()` then re-stringifying breaks verification.
- Pages Router: `export const config = { api: { bodyParser: false } }` is needed to verify raw body (https://nextjs.org/docs/pages/building-your-application/routing/api-routes).
- Edge/Deno/Workers (including Supabase Edge Functions): stripe-node's sync crypto provider throws `CryptoProviderOnlySupportsAsyncError` with a hint to use `constructEventAsync` (Webhooks.ts above). The error is runtime-conditional; the exact Deno trigger is **[UNVERIFIED]**, but `constructEventAsync` is the safe choice there.

### 2.2 Idempotent requests

Source: https://docs.stripe.com/api/idempotent_requests

- Header `Idempotency-Key`; SDK option `idempotencyKey`. Keys up to 255 chars; V4 UUIDs suggested; avoid sensitive data.
- API v1: "Stripe automatically removes keys after they're at least 24 hours old." Saved response (including 500s) is replayed; mismatched params error.
- "For API v1, all `POST` requests accept idempotency keys. Don't send idempotency keys in `GET` and `DELETE` requests because it has no effect."
- Results are saved only after execution begins; validation failures and concurrent-conflict responses are not saved.
- stripe-node: automatic retries (default 1 since v13, `maxNetworkRetries`) and "Idempotency keys are added where appropriate to prevent duplication" (https://github.com/stripe/stripe-node/blob/master/README.md). The SDK's own retry is already protected; a manual `idempotencyKey` protects against app-level retries and double submits.

### 2.3 Event delivery semantics

Source: https://docs.stripe.com/webhooks

- Retries: up to three days with exponential backoff in live mode; sandbox: three retries over a few hours. Manual resend: Dashboard up to 15 days; CLI up to 30 days.
- Duplicates: "Webhook endpoints might occasionally receive the same event more than once... logging the event IDs you've processed." Sometimes two distinct Event objects are generated; dedupe on `data.object.id` + `event.type`.
- Ordering: "Stripe doesn't guarantee the delivery of events in the order that they're generated." `created` is in seconds and must not be used for ordering.
- Return 2xx quickly before complex logic; use an async queue. Redirects (3xx) count as failures.
- Wording "at-least-once" does not appear verbatim in the pages read; the semantics follow from the retry and duplicate statements. Do not quote it as Stripe's phrase.

### 2.4 Fulfillment: webhook vs success_url

Source: https://docs.stripe.com/checkout/fulfillment.md?ui=full-page

- "You can't rely on triggering fulfillment only from your checkout landing page, because it's not guaranteed customers visit that page." Webhooks "required" for subscriptions and delayed payment methods.
- Recommended design is BOTH: webhook plus landing-page trigger, with one idempotent `fulfill_checkout(session_id)` that "might be called multiple times, possibly concurrently". Steps: retrieve Session with `line_items` expanded, check `payment_status`, fulfill, record status.
- Events: `checkout.session.completed`; for delayed methods `checkout.session.async_payment_succeeded` (and `..._failed`).
- Docs' sample checks `payment_status != 'unpaid'`; "paid" vs "no_payment_required" semantics for free trials not confirmed here **[UNVERIFIED]**.
- Hosted Checkout waits up to 10s for the webhook response before redirecting to `success_url` (not for org-level endpoints).

So PAY-005 as written ("granted from success URL instead of webhook") is only wrong when the success page is the **only** fulfillment path, or when it trusts `session_id` from the query without server-side retrieval/verification.

### 2.5 Keys and prefixes

Sources: https://docs.stripe.com/keys, https://docs.stripe.com/keys-best-practices

- `pk_test_`/`pk_live_` publishable (safe). Secret keys: `sk_` (full access) or `rk_` (restricted, limited permissions); live: `sk_live_`, `rk_live_`; sandbox `sk_test_`, `rk_test_` (the `rk_test_` form is implied; page explicitly lists `pk_test_`, `sk_test_`, `pk_live_`, `rk_live_`, `sk_live_`).
- Organization keys: `sk_org_live_`, `sk_org_test_`. Not in the PRD.
- Webhook signing secrets: `whsec_`; separate from API keys.
- Restricted keys can still be dangerous (Money-movement permissions flagged "elevated risk"); treat `rk_live_` as Critical-or-High, not safe. Stripe also says it may proactively deactivate keys it detects, but "doesn't guarantee detection."
- Full key length/charset regex is **[UNVERIFIED]** (not stated in docs). Use GitHub's published Stripe patterns (linked from keys-best-practices) as the reference rather than inventing a length.

### 2.6 Price/amount tampering

I could not retrieve a Stripe page that explicitly states "never trust client-supplied amounts" (the `how-checkout-works` page was an index stub). **[UNVERIFIED]** as a Stripe quote. What is verified: Stripe's own Checkout examples create Sessions with `line_items[0][price]={{PRICE_ID}}` (https://docs.stripe.com/checkout/fulfillment.md?ui=full-page) and fulfillment re-retrieves the Session server-side with `line_items`. The rule is sound security practice but the cited basis is the OWASP-style principle, not a Stripe statement.

---

## 3. Next.js (and Vite)

### 3.1 Client bundle exposure

- `NEXT_PUBLIC_*` vars are inlined at build time: "replacing all references to `process.env.[variable]` with a hard-coded value." Dynamic lookups (`process.env[name]`, `const env = process.env; env.X`) are **not** inlined. Values freeze at build (https://nextjs.org/docs/app/guides/environment-variables).
- In client code, non-prefixed variables are replaced with an empty string: "only environment variables prefixed with `NEXT_PUBLIC_` are included in the client bundle. If variables are not prefixed, Next.js replaces them with an empty string." (https://nextjs.org/docs/app/getting-started/server-and-client-components). **Consequence for SEC-002:** importing a module that reads `process.env.STRIPE_SECRET_KEY` into a client component does not by itself leak the value; it breaks at runtime and exposes the code. Real leak vectors are (a) hardcoded literals, (b) `NEXT_PUBLIC_` prefix, (c) server-to-client props/serialization, (d) Server Action return values and closures, (e) a secret copied to a public-prefixed var in build scripts. Severity for "import-graph reaches secret env read" should be High with explanation, Critical only for literals/public-prefix.
- `"use client"` declares the server/client module-graph boundary: everything the file imports and the components it directly renders go in the client bundle; server components passed as `children`/props do not. Props passed from server to client are serialized into the RSC payload (same page).
- `server-only` package: build error if a module is imported in a client environment; Next handles it internally, installing the npm package is optional (same page). A lack of `import 'server-only'` in a file that reads a secret is a weak signal, not a finding.
- Taint APIs `experimental_taintObjectReference`/`taintUniqueValue` behind `experimental.taint` (https://nextjs.org/docs/app/guides/data-security).
- `.env*` files: default `create-next-app` gitignores them; `.env.test` is intended to be committed, `.env*.local` ignored (environment-variables page). So SEC-004 must not flag committed `.env.example`, `.env.test`, or `.env.development` blindly; check for real-looking values.
- Vite: only `VITE_`-prefixed vars reach client code; `import.meta.env` is statically replaced at build; "`VITE_*` variables should _not_ contain sensitive information such as API keys"; add `*.local` to `.gitignore` (https://vite.dev/guide/env-and-mode). The `envPrefix` option can change the prefix; a claim that an empty `envPrefix` is dangerous was **not** on the page fetched **[UNVERIFIED]** (but follows from the rule: any prefix match is exposed). A scanner must read `envPrefix` from `vite.config.*`.

### 3.2 Server Actions and Route Handlers

Source: https://nextjs.org/docs/app/guides/data-security

- "By default, when a Server Action is created and exported, it is reachable via a direct POST request, not just through your application's UI." Unused actions are dead-code-eliminated and get encrypted non-deterministic IDs, but "you should still treat Server Actions as reachable via direct POST requests and verify authentication and authorization inside each one."
- "A page-level authentication check does not extend to the Server Actions defined within it." Auth must be re-checked in the action, plus authorization on the resource (IDOR).
- Return values are serialized to the client; return only needed fields. Closed-over variables are encrypted but "We don't recommend relying on encryption alone."
- Origin vs Host comparison provides CSRF protection for actions; `serverActions.allowedOrigins` for proxies.
- Docs suggest rate limiting expensive operations and refer to a Backend-for-Frontend guide.
- Audit checklist from the docs: `"use client"` props too broad; `"use server"` args validated, re-authorized, ownership checked, return filtered; `[param]` folders are user input; `proxy.ts` and `route.ts` "have a lot of power".
- Route Handlers (`app/**/route.ts`) export `GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS`; `GET` handlers are dynamic by default since v15 (https://nextjs.org/docs/app/api-reference/file-conventions/route). Pages Router `pages/api/*` are "a public API" and same-origin only by default (CORS not set) (api-routes page).

### 3.3 Middleware / proxy

- **Rename:** "The `middleware` file convention is deprecated and has been renamed to `proxy`" in v16.0.0; Proxy defaults to Node.js runtime (https://nextjs.org/docs/app/api-reference/file-conventions/proxy). A scanner must look for both `middleware.ts|js` and `proxy.ts|js` (also `src/`), and for `proxy.page.ts` variants if `pageExtensions` is customized.
- Coverage pitfall (docs): Server Functions "are handled as POST requests to the route where they are used, so a Proxy matcher that excludes a path will also skip Server Function calls on that path... A matcher change or a refactor that moves a Server Function to a different route can silently remove Proxy coverage."
- Without a `matcher`, proxy runs on every request including static assets; common negative matchers exclude `api`, which would leave API routes unprotected if auth lives only in the proxy.
- `_next/data` routes are always invoked even if excluded.
- **CVE-2025-29927:** `x-middleware-subrequest` header could bypass middleware. Patched in 15.2.3, 14.2.25, 13.5.9, 12.3.5. Vercel-hosted not affected; self-hosted `next start`/standalone were. Mitigation: upgrade, or strip the header at the edge. CVE made public 2025-03-21 (https://vercel.com/blog/postmortem-on-next-js-middleware-bypass). CVSS score not retrieved **[UNVERIFIED]**. Scanner rule: read `next` version from `package.json`/lockfile, flag if auth is in middleware and version is below patched for its major line. Because lockfile-resolved version matters, ranges like `^15.0.0` are low confidence.

### 3.4 Telling server from client in the App Router (reliably)

Rules a scanner can implement, from the docs above:
1. Files under `app/` are Server Components by default unless first statement is `"use client"` (directive must be at top, above imports). Directive in file X makes X and its transitive imports client.
2. Compute the client module graph: start from every file with `"use client"`, follow static `import`s (including re-exports and barrel files, `export * from`). Dynamic `import()` and `next/dynamic` also pull modules into the client graph when called from client files.
3. Modules with `import 'server-only'` anywhere in client graph are build errors; treat as safe-ish signal.
4. `"use server"` at file top: all exports are Server Actions (public POST endpoints). Inline `"use server"` inside function bodies makes that function an action. Both can be imported into client components, but their bodies stay on the server.
5. `pages/` Router: everything except `getServerSideProps`/`getStaticProps`/`getInitialProps` bodies and `pages/api/*` is client-bundled; Next tree-shakes the data functions out of the client bundle (stated in the Pages Router docs; not re-verified in this pass **[UNVERIFIED]**).
6. Limits: path aliases (`@/`) need `tsconfig` `paths` resolution; barrel files over-approximate; `"use client"` placed after imports is silently not a directive; files can be used from both graphs (shared modules are evaluated per environment). A shared util reading `process.env.SECRET` is not a leak by itself (empty string on client) but is a smell.

---

## 4. Credit-deduction races

Sources: https://www.postgresql.org/docs/current/transaction-iso.html, https://www.postgresql.org/docs/current/explicit-locking.html, https://www.postgresql.org/docs/current/ddl-constraints.html, https://supabase.com/docs/guides/database/functions

- Read Committed (Postgres default): when a concurrent updater has changed a row, "the would-be updater will wait for the first updating transaction to commit or roll back... The search condition of the command (the `WHERE` clause) is re-evaluated to see if the updated version of the row still matches." Hence `UPDATE t SET credits = credits - $1 WHERE id = $2 AND credits >= $1 RETURNING credits` is atomic and race-safe at Read Committed. Zero rows returned = insufficient funds.
- The unsafe pattern is read in application code then write a computed value: `select credits` then `update set credits = <n - x>`; two requests both read the same n.
- Repeatable Read: a conflicting concurrent update raises `could not serialize access due to concurrent update`; the app must retry the whole transaction. (Serializable not fetched.)
- `SELECT ... FOR UPDATE` locks selected rows; other `UPDATE`/`DELETE`/`FOR UPDATE` on them block until the transaction ends; in Read Committed the updated row version is returned. It works only inside a transaction that spans the later UPDATE; `supabase-js` cannot hold a transaction across calls, so the locking pattern must live in a Postgres function (RPC) or use a direct connection (Prisma `$transaction`, `pg`).
- `CHECK (credits >= 0)`: satisfied if true OR NULL, so pair with `NOT NULL`; evaluated on insert/update of that row. It is a backstop (turns an overdraft into an error), not a substitute for atomic update, and the failing request surfaces a 23514 error you must handle.
- Supabase RPC: functions are called via `supabase.rpc()`; default security invoker; if definer, set `search_path` and check ownership; by default any role incl. `anon` can execute: revoke from `anon`/`public` and grant to `authenticated` or only `service_role` (a deduction function callable by the client with a user-supplied user_id is itself a vulnerability).
- Idempotency of the deduction: even an atomic decrement double-charges on retries; use a unique `(user_id, request_id)` ledger row or insert-then-decrement in one function.

### What an AST rule can and cannot reliably detect

Can (medium confidence):
- Within one function body: a Supabase `.from('t').select(...credits...)` followed by `.update({ credits: <expr using value from select> })` on the same table/column, or Prisma `findUnique` then `update({data:{credits: x}})` (not using `{decrement: n}`). Prisma `update({ data: { credits: { decrement: n } } })` is a single atomic `SET credits = credits - n` (Prisma docs, **[UNVERIFIED]** here) but has no `WHERE credits >= n` guard unless in `where`.
- SQL migrations: numeric balance column without CHECK; functions that `SELECT` then `UPDATE` without `FOR UPDATE`.

Cannot / high false-positive risk:
- Read and write split across helper functions, services, or queued jobs (needs inter-procedural analysis). Do not report on proximity alone.
- Read-then-write that is safe because a surrounding `BEGIN ... FOR UPDATE`, advisory lock, or `SERIALIZABLE` transaction exists in an RPC (SQL body not visible from TS).
- Non-balance columns (`views_count`, `likes`) where lost updates are harmless: restrict to names matching credit/balance/token/quota/coins/points and let config extend.
- Admin-only or single-writer paths (cron job) that cannot run concurrently.
- A DB trigger or CHECK that already enforces the invariant.
- RACE-002 (deduct after LLM call): ordering across `await`s is detectable in one function, but "refund on failure" or reserve-then-settle designs are legitimate. Report only when no deduction/reservation precedes the provider call and no compensating logic exists; mark confidence medium/low.
- Dynamic confirmation requires the exploit harness; static result should be `confidence: medium` max.

---

## 5. LLM routes

### 5.1 Rate limiting options

- Upstash `@upstash/ratelimit`: HTTP-based (serverless/edge friendly); algorithms fixed window (cheap, boundary bursts), sliding window (approximate, more cost), token bucket (burst smoothing; not supported by `MultiRegionRatelimit`) (https://upstash.com/docs/redis/sdks/ratelimit-ts/algorithms). Constructor: `new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.fixedWindow(10, "10 s") })`. Feature list includes a timeout where, if Redis does not respond in time, "the request is allowed by default" (fail-open) (https://upstash.com/docs/redis/sdks/ratelimit-ts/overview). Identifier choice (IP vs user id) is the app's job; the `.limit(identifier)` call shape was not confirmed from the docs fetched **[UNVERIFIED]**.
- Vercel WAF rate limiting: on all plans; Hobby 1 rule/project; counting keys IP and JA4 digest on Hobby/Pro (User Agent/arbitrary header keys on Enterprise); fixed window all plans, token bucket Enterprise; window 10s-10min (1hr Enterprise); "Rate limit counters are tracked on a per-region basis"; actions 429/log/deny/challenge. For per-user limits use the Rate Limiting SDK (https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting). The Vercel doc names `/docs/vercel-firewall/vercel-waf/rate-limiting-sdk` and the package name `@vercel/firewall` was not independently confirmed in this pass **[UNVERIFIED]**. WAF rules live in the Vercel dashboard (a "Log" action blocks nothing): not visible from repo source. Whether rules can be committed in `vercel.json` was not checked **[UNVERIFIED]**.
- Vercel AI SDK: `maxOutputTokens` (no default stated), `abortSignal`, `maxRetries` default 2 (https://ai-sdk.dev/docs/ai-sdk-core/settings). The AI SDK itself provides no auth or rate limiting. Next.js docs example `app/api/chat/route.ts` has no auth or limits, which is exactly the vibe-coded baseline (https://nextjs.org/docs/app/api-reference/file-conventions/route).
- Next.js data-security guide recommends rate limiting for expensive operations.

### 5.2 Provider-side controls

- OpenAI (https://developers.openai.com/api/docs/guides/rate-limits): limits at organization and project level, not user level. Spend alert "Sends a notification; API traffic continues"; a hard spend limit makes affected requests return 429. Tiers have monthly caps (Build $500, Launch $5,000, Grow $200,000 as relayed). How to set a per-project budget was not on that page (it links to a spend-limit guide) **[UNVERIFIED]** in detail. Key scoping: project keys, with RBAC permissions (e.g. `api.model.read`); fine-grained restricted-key details not captured.
- Anthropic (https://platform.claude.com/docs/en/api/rate-limits): tier monthly spend caps (Start $500, Build $1,000, Scale $200,000); at the cap requests return 429 `rate_limit_error` with `error_code: enforced_spend_limit_reached` and no `retry-after`. A self-set org limit returns **400** `invalid_request_error`. Workspaces can have their own spend and rate limits; "If not set, workspace limits match the organization's limit"; org limits always apply. A spend limit on the default workspace might not stop some usage (Console, Managed Agents). Rate limits are token-bucket per RPM/ITPM/OTPM.
- Implication: provider caps are an account-level backstop (a single leaked key or abused route can drain the whole org/project budget), so per-user quotas in the app are still needed. A scanner cannot see these dashboard settings; the report should say "cannot verify provider budget" rather than assert absence.

### 5.3 `max_tokens` semantics (corrects PRD LLM-003)

- Anthropic: `max_tokens` is part of the Messages API request and the rate-limit page states "The `max_tokens` parameter does not factor into OTPM rate limit calculations." (its required-ness is **[UNVERIFIED]** from this pass but widely documented in the Messages API reference). So "missing max_tokens" is not a finding for Anthropic direct calls; the finding is an unbounded **value** (client-controlled or very large constant).
- OpenAI Chat Completions: `max_tokens` is deprecated "in favor of `max_completion_tokens`, and is not compatible with o-series models"; `max_completion_tokens` counts visible output plus reasoning tokens (https://developers.openai.com/api/reference/resources/chat). Default when unset not stated on the part fetched. Responses API uses `max_output_tokens` (name from general knowledge, **[UNVERIFIED]** here). A rule must accept all three names plus AI SDK `maxOutputTokens`, and SDK-level wrappers.
- Input size is the other unbounded cost: no limit on request body message length/count is a more common abuse than output tokens. A rule for unbounded prompt input (messages array from `req.json()` passed straight to the provider) is more useful than output-cap only.

### 5.4 What static analysis can detect

Reasonable: provider SDK/`fetch` call (`api.openai.com`, `api.anthropic.com`, `generativelanguage.googleapis.com`, `openrouter.ai`, `streamText/generateText` from `ai`) inside a route handler/Server Action with no preceding auth call (`supabase.auth.getUser/getClaims`, `auth()`, `getServerSession`, JWT verify, header check); client-supplied `model`/`max_tokens` flowing from `await req.json()`; presence of `@upstash/ratelimit` / `@vercel/firewall` import and `.limit(` call in the handler or its proxy.
Not reliably: rate limits at the WAF/CDN/API-gateway level, auth enforced in `proxy.ts` (possible but must match path), auth hidden in wrapper HOFs (`withAuth(handler)`), provider-side budgets, Supabase Edge Function `verify_jwt` on (config file, so detectable) but anon-key bypass. Mark results `confidence: low` when a wrapper/unknown call precedes the provider call, as the PRD already proposes.

---

## 6. Lovable / Bolt / Cursor fingerprints and scanner scope

Sources are thinner here; most fingerprints are community-known rather than vendor-documented.

Verified:
- `lovable-tagger`: a Vite plugin that tags JSX/TSX components with `data-component-id` for debugging; appears in `package.json` devDependencies and `vite.config.*` (https://npmjs.com/package/lovable-tagger). Lovable's `lovite` wrapper injects it in dev (search summary; **[UNVERIFIED]** beyond that).
- Lovable + Supabase: schema changes are saved under `supabase/migrations/`; types regenerated; edge functions are written/deployed by Lovable; secrets live in Supabase (not in repo); Lovable's own pre-publish checks cover RLS gaps, permissive rules, leaked-password protection, public MCP tool access, vulnerable deps; advanced code checks cover sign-in, access permissions, private data, keys and passwords, payments (https://docs.lovable.dev/integrations/supabase.md, https://docs.lovable.dev/features/security). Lovable states its checks "can't guarantee that your app is secure", and "Automatic checks don't review application code." These are positioning hooks: the scanner complements, not duplicates, Lovable's checks. Lovable also supports a built-in backend as an alternative to external Supabase (same docs).
- Bolt: `.bolt/prompt` is a project instruction file (Bolt support docs, via search result https://support.bolt.new/); Bolt runs on StackBlitz WebContainers. No documented `.bolt/config.json` found.
- Supabase Edge Functions are Deno: default entrypoint `supabase/functions/<name>/index.ts`, per-function `verify_jwt` in `supabase/config.toml`.

Unverified (community/convention; confirm against real exported repos before shipping):
- `src/integrations/supabase/client.ts` and `types.ts` as the Lovable layout. A third-party site lists it for a "Vite SPA" layout and a TanStack Start layout also using `integrations/supabase/` (search summary), so Lovable may now generate TanStack Start apps in addition to Vite SPAs. Do not assume Next.js or SPA-only.
- A `.lovable/` directory, `supabase/.temp`, `README` boilerplate ("Welcome to your Lovable project"). **[UNVERIFIED]** The PRD cites `.lovable`; treat as a hint only.
- Cursor: `.cursorrules` (legacy) and `.cursor/rules/*.mdc` **[UNVERIFIED]** (docs.cursor.com redirected; not re-fetched).
- Hard-coded Supabase URL and anon key in `client.ts` (not env vars) is common in Lovable output **[UNVERIFIED]**. If true, SEC-003-style rules must not flag the anon JWT, and the scanner should decode `role` to distinguish anon from service_role.

Implications for scope:
- Lovable (Vite SPA) has no server runtime of its own: all privileged logic is in Supabase Edge Functions (Deno) and in RLS. The highest-value rules for that stack are SUPA-* (migrations + `config.toml`), Edge Function rules (auth, webhook verification, secrets), and client-side `VITE_` exposure. App Router/Server Action/route-handler rules do not apply and the PRD's "Next.js" framing in section 1 under-serves the largest vibe-coded segment.
- Scan targets to add: `supabase/functions/**/index.ts` (Deno: `Deno.serve`, `Deno.env.get`, `npm:`/`jsr:`/URL imports), `supabase/config.toml` (`verify_jwt`, `[storage.buckets]`, `[api] schemas`), `supabase/migrations/*.sql`, `supabase/seed.sql`, `.env*`.
- A Stripe webhook in an Edge Function cannot carry a Supabase user JWT, so it typically needs `verify_jwt = false`; that is legitimate only if the handler verifies the Stripe signature (inference from how webhooks work, **[UNVERIFIED]** against a Supabase doc). This pair should be one rule: `verify_jwt=false` AND no `constructEventAsync` = Critical.
- Edge Functions should use `constructEventAsync` (Section 2.1).

---

## 7. PRD corrections and additions

### 7.1 Corrections to existing rules

1. **SUPA-002 (Critical/High): wrong for "RLS enabled, no policy".** That state is deny-all (Supabase lint 0008, level INFO). Split it: (a) no policy = Info (suggest explicit `using (false)` or add intended policy); (b) always-true policy for `anon`/`authenticated` on SELECT/INSERT/UPDATE/DELETE = High/Critical depending on command (Supabase lint 0024 is only WARN because of intentionally-public tables; keep a `public-read` allowlist/annotation). Also flag policies missing `TO` clause (applies to all roles including anon) and `FOR ALL` with `USING (true)`.
2. **SUPA-001:** exposure now depends on grants. Parse `GRANT`, `REVOKE`, `ALTER DEFAULT PRIVILEGES` and schema exposure (`config.toml [api] schemas`). Because of Supabase's default-grant change (Oct 30, 2026 for existing projects), report "RLS disabled" as Critical when grants to anon/authenticated are present or unknowable, High/Medium with `confidence: medium` when migrations show a revoke. Also align IDs with splinter 0013.
3. **SUPA-003:** "must scope to `auth.uid()`" misses valid patterns: `(select auth.uid())`, `auth.jwt()->>'sub'`, org/membership subselects, `storage.foldername`, `auth.role()`. Treat any policy referencing the user-id column through those as scoped; flag the dangerous opposite: `auth.uid() is null` branch, comparison against `user_metadata` (lint 0015 ERROR), and `USING` on UPDATE without `WITH CHECK` where the owner column can be reassigned (user can change `user_id` to another user).
4. **SUPA-004/SEC-001:** extend patterns: `sb_secret_`; JWT with decoded `role: service_role`; legacy JWT secret; `sk_org_live_`; `whsec_`; `rk_live_`. Exclude `sb_publishable_`, anon JWT, `pk_*`. `rk_*` is "limited" not safe (Stripe docs). Add `sk_test_` as Low (sandbox, still rotate).
5. **SUPA-005:** `search_path` pin is one of several. Add: function EXECUTE grants default to PUBLIC (revoke from `anon`/`public`); dynamic SQL in exposed functions (lints 0031/0032); `SECURITY DEFINER` view (0010, **ERROR**, missing from the PRD); matview/foreign table/`auth.users` exposure (0016, 0017, 0002).
6. **SUPA-006:** public bucket = every file downloadable by path regardless of policies; listing is a separate lint (0025). Also check `storage.objects` policies: insert-for-any-authenticated plus per-user read allows writes into others' folders; missing UPDATE/DELETE ownership checks. Bucket config source: `[storage.buckets.<n>] public = true` in `config.toml` or SQL insert.
7. **SEC-002:** see 3.1. Next.js replaces non-public env vars with empty string client-side; downgrade "import reaches `process.env.X`" to High (broken + exposes intent) and keep Critical for literals, `NEXT_PUBLIC_`/`VITE_` prefix, and server-to-client prop/RSC-payload/Server Action-return leaks. Add Vite `envPrefix` awareness.
8. **SEC-004:** do not flag `.env.example`, `.env.test`, `.env.development` unless values match secret patterns; Next's `.env*.local` is the gitignored class. Check `git ls-files` rather than only `.gitignore`.
9. **PAY-001:** check also Edge/Deno handlers and `constructEventAsync`. Treat `tolerance` argument `0` as a finding (disables replay protection). Treat custom manual HMAC without constant-time compare and timestamp check as Medium. Use of `JSON.parse` on body then `stripe.events.retrieve(event.id)` is a legitimate alternative verification pattern (retrieve from Stripe API) **[UNVERIFIED]** as official guidance; mark low confidence rather than Critical.
10. **PAY-002:** App Router: `await req.text()` (or `arrayBuffer()`) required; `req.json()` before verify is the bug. Pages Router: needs `bodyParser: false`. Raw-body helpers (`micro`'s `buffer`, `raw-body`, `getRawBody`) are valid.
11. **PAY-003:** dedupe key = `event.id` (Stripe) and, for duplicate Event objects, `data.object.id + type`. Also flag ordering assumptions (handler relying on `customer.subscription.created` before `invoice.paid`, or sorting by `event.created`). A unique constraint on a fulfillment key (session id) is equivalent to dedupe; do not require an `event.id` table specifically.
12. **PAY-004 (Medium) is over-weighted.** Stripe v1: only POST honors keys; stripe-node auto-adds keys on its own retries. Real risk is user double-submit/app-level retry creating duplicate PaymentIntents/Transfers/Refunds/Customers. Lower to Low/Medium, restrict to money-moving creates (`paymentIntents.create`, `transfers.create`, `refunds.create`, `payouts.create`, `charges.create`, `subscriptions.create`, `checkout.sessions.create`). A random per-call `uuid()` as the key is itself a finding: it never dedupes. Key must derive from the business operation (order id, request id).
13. **PAY-005:** flag only when (a) success route is the sole entitlement path or (b) it trusts a query param (`?paid=true`, `session_id` without server-side `sessions.retrieve` + `payment_status`) . The recommended design is webhook plus landing-page fulfillment through one idempotent function; do not flag that. Handle async payment events (`checkout.session.async_payment_succeeded`).
14. **PAY-006:** retain; basis is secure-design principle plus Stripe's Price-ID examples. Source for "Stripe says" is unverified. Also check `unit_amount` from body in `price_data`, `quantity` unbounded/negative, `coupon`/`discounts` from body, and `metadata.userId` taken from body then trusted in the webhook.
15. **RACE-001/003/004:** correct as written; add that `CHECK` accepts NULL (add `NOT NULL`), that supabase-js cannot do read-modify-write atomically except via RPC, and that `FOR UPDATE` only helps inside one transaction. Restrict column-name heuristics (credit|balance|token|quota|coins|points|usage). RACE-003 severity should be Low unless combined with RACE-001.
16. **LLM-003:** drop "missing `max_tokens`" for Anthropic (value does not affect OTPM; the real control is the bound); recognize `max_completion_tokens` (OpenAI, `max_tokens` deprecated), `max_output_tokens`, `maxOutputTokens`. Add unbounded input size. Report "per-user quota absent" at low confidence since quota can live in DB/RPC.
17. **LLM-002:** cannot see Vercel WAF/dashboard rules, Cloudflare, API gateway. Output `unverifiable at code level` as Info, and High only if the route is also unauthenticated (LLM-001). Note Upstash fails open on timeout and Vercel WAF counters are per-region, so rate limit is a speed bump, not a budget.
18. **Stack detection (PRD 6.6):** `lovable-tagger` verified; `.lovable` and `.bolt` as written are partially unverified (`.bolt/prompt` verified). Add: `supabase/config.toml` + `supabase/functions` + `vite` + `@supabase/supabase-js` = "Supabase+Vite SPA" profile regardless of builder.

### 7.2 New rules

- **SUPA-008** `SECURITY DEFINER` view / view without `security_invoker=on` over RLS tables (lint 0010, ERROR). Detect `CREATE VIEW` in public without `WITH (security_invoker = on|true)`. Hazard: views over non-RLS tables or intentionally public aggregates.
- **SUPA-009** Function `EXECUTE` exposure: `CREATE FUNCTION` in exposed schema with no `REVOKE EXECUTE ... FROM PUBLIC/anon`, esp. SECURITY DEFINER and any function taking a `user_id`/`uid` parameter (IDOR via RPC) or executing dynamic SQL (lints 0028/0029/0031/0032).
- **SUPA-010** RLS policy trusts `user_metadata` / `raw_user_meta_data` (lint 0015, ERROR; user-editable). Prefer `app_metadata`.
- **SUPA-011** `auth.users` exposed via view/function (lint 0002).
- **SUPA-012** Anonymous sign-ins enabled (`[auth] enable_anonymous_sign_ins` in `config.toml`, name **[UNVERIFIED]**) combined with policies `TO authenticated using (true)` (lint 0012 context).
- **SUPA-013** Missing GRANT/REVOKE hygiene: `grant all on ... to anon`, `grant execute ... to anon` on sensitive objects; `alter default privileges ... grant ... to anon`.
- **SUPA-014** Legacy JWT secret exposure (`SUPABASE_JWT_SECRET`, `JWT_SECRET` in client/public env).
- **EDGE-001** Edge Function with `verify_jwt = false` and no in-handler auth (and not a verified webhook).
- **EDGE-002** Edge Function builds a service-role client (`SUPABASE_SERVICE_ROLE_KEY`/`sb_secret_`) and uses a body-supplied `user_id`; or uses the service-role client for user-scoped queries (bypasses RLS).
- **EDGE-003** Edge Function using `constructEvent` (sync) rather than `constructEventAsync` (will throw in Deno-like runtimes; fix suggestion, not security).
- **NEXT-001** Server Action (`"use server"`) with no session/authz check before data access (docs: actions are public POST endpoints; page-level auth does not carry over). Also Server Action returning raw DB rows.
- **NEXT-002** Auth enforced only in `middleware.ts`/`proxy.ts` where matcher excludes `api`, or protected area has Server Actions on routes the matcher skips.
- **NEXT-003** `next` version vulnerable to CVE-2025-29927 with middleware-based auth (see 3.3).
- **NEXT-004** Server Component passes whole DB row/secret-bearing object as props to a `"use client"` component (RSC payload exposure).
- **PAY-007** Webhook handler uses `event.data.object` fields directly for entitlement without checking `payment_status`/livemode; also mixing test and live secrets (`livemode` mismatch).
- **PAY-008** Webhook returns non-2xx on handled-but-failing business logic after side effects (retry storms) or does heavy work before responding; low priority.
- **LLM-006** Unbounded input (client-supplied `messages` array or prompt forwarded without length/count limit).
- **LLM-007** Streaming route with no `abortSignal`/`maxDuration` handling (cost continues after client disconnects; Next docs note a disconnected client loses the stream while generation may continue) **[UNVERIFIED]** for cost behavior.
- **SEC-006** Public-prefix variable name heuristics: `NEXT_PUBLIC_*SECRET*|*SERVICE_ROLE*|*_KEY` where name contains `SERVICE`, `SECRET`, `PRIVATE`, `STRIPE_SECRET`; allowlist `SUPABASE_ANON_KEY`, `PUBLISHABLE`.

### 7.3 Detection-method changes

- Use a **grant-aware schema model**: tables, RLS flag, policies (command, roles, USING, WITH CHECK), grants, default privileges, function EXECUTE grants, views (`security_invoker`), buckets. Splinter's SQL (`splinter.sql`, MIT-style repo; license not confirmed **[UNVERIFIED]**) is a good oracle: use it as a conformance target (run splinter against a seeded Postgres in CI and compare IDs) instead of re-deriving semantics.
- In live mode, run splinter directly (read-only) and map `0002/0007/0008/0010/0011/0013/0015/0016/0017/0019/0023/0024/0025/0028/0029/0031/0032` to rule IDs; this gives drift detection for free.
- Secret detection: decode JWTs; entropy alone is unnecessary for prefixed keys. Add per-prefix confidence: `sk_live_`/`rk_live_`/`sk_org_live_`/`sb_secret_`/service_role JWT = high; `whsec_` = high; `sk_test_` = medium-low (sandbox).
- Next.js scan must include `middleware.*` and `proxy.*`, `src/` variants, `next.config.*` (`serverActions.allowedOrigins`, `experimental.taint`), and App vs Pages router separation.
- Edge Function parse: Deno `Deno.serve(...)` default export patterns, `npm:stripe` imports, `Deno.env.get('...')`.
- Parse `config.toml` (TOML) for `verify_jwt`, `[storage.buckets]`, `[api] schemas`, auth settings.
- Next version check: use lockfile resolved version, not range.

### 7.4 False-positive hazards (document in each rule page)

- Intentionally public tables/buckets (blogs, catalogs, avatars): need `-- vibe-audit: public` or config allowlist.
- RLS no-policy tables used only via service role (server/Edge): this is the correct secure pattern; never flag.
- Anon JWT and publishable keys in source: by design public; only service_role/secret are findings.
- `.env.example`, `.env.test`, docs, fixtures, tests, README snippets containing fake `sk_test_`/`whsec_` values (Stripe docs examples contain placeholders; Stripe docs themselves show key-like literals).
- Webhook verification through wrappers (`withStripeWebhook(handler)`), shared `verifyStripe(req)` helper, or `stripe.webhooks.constructEventAsync` in a utility in another file: needs one-hop resolution; otherwise `confidence: low`.
- Auth via wrappers/HOFs/middleware/`proxy.ts`; layouts/route groups with auth in `layout.tsx` (do not protect Server Actions or Route Handlers).
- Rate limiting and budgets configured outside the repo (WAF, gateway, provider dashboard).
- Race rules: split read/write across helpers, read inside RPC, harmless counters.
- Migrations vs deployed drift (Lovable applies SQL directly; replaying migrations can change default grants).
- Platform behavior is changing quickly (key deprecation early 2027; default grants Oct 2026). Version-stamp rule docs with "verified against vendor docs on 2026-12-15" and re-verify before each release.
