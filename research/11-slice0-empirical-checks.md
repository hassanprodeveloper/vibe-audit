# 11 - Slice 0 empirical checks (verify_jwt default, Stripe webhook shapes, TanStack Start, Bolt, competitor, name)

Status: empirical, retrieved 2026-12-15. Companion to `PRD.md` section 12 (slice 0) and section 14 item 9, and `research/06`, `07` (section 8, point 12), `09`.

Method: public GitHub repos read through `gh api` (tree listings, raw file contents at a pinned commit SHA) and `gh search code`. One shallow clone, of `buildwithdesi/vibeaudit` only, was read with grep. No repo code was run, installed or built. No deployed app, endpoint or key was touched. Scripts and clones lived under `/tmp` outside this repo and were deleted afterwards. Secrets are not reproduced (none were needed).

Excerpts: nearly all repos below carry **no license file** (all rights reserved by default). Excerpts are under 12 lines, identifiers generalized, and are shapes to re-create synthetically, not text to copy into fixtures. License is noted for each source.

Evidence legend: [R] read directly in a repo at the SHA given; [S] Supabase primary source; [L] Lovable first-party page; [I] inference, not verified.

---

## 1. `supabase/config.toml` in Lovable repos and the `verify_jwt` default

### 1.1 Corpus and counts

Candidate pool: 100 repos from `gh search code "lovable-tagger" --filename package.json` plus the 12 Lovable repos of `research/09` (111 unique). For each I fetched `supabase/config.toml` at the default-branch HEAD and the full tree at the same SHA.

| Measure | Count |
|---|---|
| Repos with a committed `supabase/config.toml` | 36 of 111 |
| ...of which with `supabase/functions/*` directories | 29 |
| ...of which with at least one `[functions.<name>]` block | 24 |
| Config present but no function blocks (only `project_id`, or the local-dev template) | 5 |
| Function directories in the 24 block-bearing repos (excluding `_shared`) | 778 |
| Explicit `verify_jwt = false` blocks | 264 |
| Explicit `verify_jwt = true` blocks | 167 |
| Block with no `verify_jwt` key | 1 |
| Function directories with **no block at all** | 392 (50%) |
| Blocks whose function directory no longer exists (orphans) | 46 |
| Repos with at least one `false` / with all blocks `false` / with any `true` | 22 / 14 / 10 (of 24) |

Rates: `false` is 61% of written blocks and 34% of all function directories. (`research/09` reported 28% over 748 functions with a different denominator; both are consistent, the spread is mostly the large `vyralo-ui` and `med-mng` configs.) Half of all functions have no block, so the "absent block" rule matters as much as the explicit one.

Two textual shapes occur, and the parser must handle both:

```toml
# flat (older Lovable output)
[functions.generate-feedback]
verify_jwt = false
```
```toml
# nested and indented (newer output, with managed auth-email scaffolding)
[functions]
  [functions.payments-webhook]
    verify_jwt = false
  [functions.create-checkout]
    verify_jwt = true
```
(Shape from `Brett-Adler/lovable-saas-starter`, no license, SHA `db191fb17a0ca0837c2412e76d892fb6345370ba`, `supabase/config.toml`.) Blocks may be interleaved with `#` comments (seen in `Verdant-OS/verdant-grow-diary`), and block names can reference functions that no longer exist.

### 1.2 Who writes the `false` lines

Lovable's bot appends a block each time it adds a function. Example, `sellspay/sellspay-project` (no license), all 24 commits touching `supabase/config.toml` are by `gpt-engineer-app[bot]`; two sampled patches each append `[functions.<new-fn>]` + `verify_jwt = false`. Other configs: `laeticiamng/med-mng` 85 of 91 touching commits by the bot, `TrendpilotAI/flip-my-era` 17 of 22. In sellspay and flip-my-era every written block is `false`; 35 and 5 functions respectively have no block (older functions, or ones created before the bot started writing blocks) [R, I on the cause].

Observed practice in repos where a human or agent hardened the config (`Verdant-OS/verdant-grow-diary`, SHA `87a09c5de072624c485f700fbf992cafc0edc415`): comments state the reason for the split directly, "webhook receivers accept ... requests, which carry no Supabase user JWT ... platform JWT verification must be off or deliveries would bounce at the gateway with 401 before verification", and user-facing functions are pinned `true` plus an in-handler `auth.getUser()` [R].

### 1.3 What the default is when a block is absent

- **Supabase CLI source, the schema default:** `packages/config/src/core/lib/cli-config/functions.ts` at `supabase/cli` SHA `a66e10134e079031673d5d58ad6118caf75e3e84`: `const defaultVerifyJwt = true;` with the description "By default, deployed or locally served functions reject requests without a valid JWT." `apps/cli/src/shared/functions/deploy.ts` same SHA: `defaultManifestFunctionConfig = { enabled: true, verify_jwt: true, ... }` [S].
- **Supabase docs:** `apps/docs/content/guides/functions/auth-headers.mdx` at `supabase/supabase` SHA `6bd1f22d719216202b915fc0bda2a5d9d8890de7`: "When `verify_jwt` is enabled (the default), the platform inspects the `Authorization` header ... If the header is missing, malformed, or signed with a different key, the platform returns a 401". Also: "For migration compatibility, `verify_jwt` accepts publishable and secret keys on either header ... The check alone doesn't authenticate a caller that sends only an API key" [S]. (The anon key is a JWT and the legacy check also accepts it, so `true` never proves a signed-in user. Keep that sentence in finding text.)
- **Lovable first-party:** `https://lovable.dev/blog/a-founders-guide-to-lovable-security`: "Edge Functions are JWT-protected by default." `docs.lovable.dev/integrations/supabase` and `/integrations/cloud` say nothing about `verify_jwt` or `config.toml`. `docs.lovable.dev/changelog` (first 100 KB read) has no JWT or signing-key entry [L].
- **Behavioral check on real code:** `research/09` already recorded `flip-my-era/text-to-speech` as an Edge function with no block and no in-code auth that is "fine for that reason". I found no repo where an absent-block function is demonstrably deployed as public. I could not probe deployed apps (out of scope), so the deploy path Lovable uses is [I]: it deploys through Supabase, which applies the same default.

Verdict: **absent block means `verify_jwt = true`**. Residual risk: a project with no `config.toml` at all (7 of the 36 candidates with functions or none) or a deploy made outside Lovable can differ from the committed file.

### 1.4 Why `false` is written explicitly (JWT signing keys, API keys, webhooks)

- Webhooks and signed callbacks (`payments-webhook`, `stripe-webhook`, `auth-email-hook`, `resend-webhook`) carry no Supabase JWT, so they must be `false` [S docs: "External providers such as Stripe ... Keep `verify_jwt = false`"].
- Supabase's signing-keys guide: "If you're using Edge Functions that have the Verify JWT setting, continuing with the rotation might break your app. You will need to turn off this setting", and to verify in code with `supabase.auth.getClaims()` (`apps/docs/content/guides/auth/signing-keys.mdx`, same docs SHA) [S]. Newer Lovable client code is built for the new keys: `src/integrations/supabase/client.ts` in TanStack projects wraps `fetch` to drop `Authorization: Bearer sb_publishable_...` and send the key in `apikey` (opaque keys are not JWTs) [R, see section 3].
- Lovable states no reason in its docs [L]. Treat "defaulted to false so functions work with every key type, auth checked in code" as the most plausible cause, but it is [I]. The observable fact is the bot's behavior in 1.2.

Consequence for the scanner: `false` is the platform's normal output, so EDGE-001 cannot alert on the flag alone. It must evaluate the handler (in-code `getUser`/`getClaims`, signature check, shared secret, one-hop helper). `research/09` estimates 40-50% precision on the roughly 65 unauthenticated hits even after that.

### 1.5 Safest scanner constants

```ts
export const DEFAULT_VERIFY_JWT_WHEN_BLOCK_ABSENT = true;   // supabase/cli a66e101 + docs 6bd1f22
export const DEFAULT_VERIFY_JWT_WHEN_CONFIG_ABSENT = true;  // same, but emit INFO "deploy posture unknown"
// Explicit false is NOT a finding by itself; it gates the in-code auth analysis.
// `true` never proves a user: message must say the anon/publishable key can pass the platform check.
```
Why `true` is the safe constant: assuming `false` for absent blocks would flag half of all functions (392 of 778) and destroy trust; assuming `true` can only under-report, and the miss is bounded because the real exposure (explicit `false` plus no in-code auth) is still caught. Add a config option `functionsDefaultVerifyJwt` for projects known to deploy differently.

---

## 2. Stripe webhook verification in Lovable-generated apps

Verification primitives seen in generated or Lovable-originated handlers (all verified [R] at the SHAs given):

| Shape | Where | Count in sample |
|---|---|---|
| `stripe.webhooks.constructEventAsync(body, sig, secret)` with `await req.text()` | Deno functions `stripe-webhook` (Bolt and Lovable), and TanStack server routes | Deno: 10 of 13 in `research/09`; TanStack route sample: 4 of 10 |
| **Lovable managed `payments-webhook`**: hand-rolled HMAC in `_shared/stripe.ts` (Deno) or `src/lib/stripe.server.ts` (TanStack) | Lovable-managed payments | every one inspected (3 repos) |
| Other hand-rolled HMAC inline or in a named helper, imported with `await import("@/lib/...")` | TanStack routes | 6 of 10 |
| **Fail-open** verification (`if (secret) { verify }`, so unset secret means unverified) | one TanStack route | 1 of 10 |

TanStack route sample = 10 handlers found with `gh search code ... "client.server" "stripe-signature"` and similar, chosen by search order, not random.

### 2.1 Lovable managed `payments-webhook` (Deno variant)

Source: `Brett-Adler/lovable-saas-starter`, no license, SHA `db191fb17a0ca0837c2412e76d892fb6345370ba`, `supabase/functions/payments-webhook/index.ts` and `supabase/functions/_shared/stripe.ts`. Config pins `[functions.payments-webhook] verify_jwt = false`. Stripe API calls go through `https://connector-gateway.lovable.dev/stripe` with `LOVABLE_API_KEY` (in `_shared/stripe.ts`).

```ts
// _shared/stripe.ts (anonymized, trimmed)
export async function verifyWebhook(req: Request, env: "sandbox" | "live") {
  const signature = req.headers.get("stripe-signature");
  const body = await req.text();
  const secret = env === "sandbox" ? getEnv("PAYMENTS_SANDBOX_WEBHOOK_SECRET") : getEnv("PAYMENTS_LIVE_WEBHOOK_SECRET");
  // parse t= and v1= ; if (Math.abs(now - t) > 300) throw
  const signed = await crypto.subtle.sign("HMAC", key, enc(`${timestamp}.${body}`));
  if (!v1Signatures.includes(toHex(signed))) throw new Error("Invalid webhook signature");
  return JSON.parse(body);
}
```
```ts
// payments-webhook/index.ts
const rawEnv = new URL(req.url).searchParams.get("env");   // "sandbox" | "live", else 400
const event = await verifyWebhook(req, rawEnv);             // helper, no constructEvent in this file
```

Findings for the rule design:

1. No `constructEvent*` anywhere. Verification lives in a `_shared` helper, so PAY-001 needs one-hop resolution and a HMAC recognizer (`crypto.subtle.sign("HMAC"...)` over a `${t}.${body}` string, `createHmac("sha256"...)`).
2. Comparison is `Array.includes` on hex strings, not constant-time. Treat as "verified, weak compare" (Low, optional rule), not as unverified.
3. The webhook secret is chosen by the **`?env=` query parameter** (this is the generated default). That is PAY-010 in the PRD, now confirmed as Lovable's own template. It only selects which secret verifies the signature, so it is not forgeable without that secret, but it means a leaked sandbox secret can post events to the live endpoint. Downgrade PAY-010 to Info for the managed shape; raise only when sandbox-environment rows can grant live entitlements (no `environment` filter on the entitlement read).
4. Dedupe is state-sync: `subscriptions.upsert(...)` keyed on the Stripe subscription id, no `event.id` ledger. PAY-003 must accept "idempotent upsert on a Stripe object id" as safe for subscription-state handlers and flag only additive grants (credits, counters).

### 2.2 Lovable managed `payments-webhook` (TanStack variant)

Source: `retrogames23/samenland`, license NOASSERTION, SHA `7b6e998b2ee88877f3de0eb32e38868f66b49919`, `src/routes/api/public/payments/webhook.ts`, `src/lib/stripe.server.ts` (identical `verifyWebhook` body: `PAYMENTS_SANDBOX_WEBHOOK_SECRET` / `PAYMENTS_LIVE_WEBHOOK_SECRET`, `crypto.subtle`, `Buffer.from(...).toString('hex')`, `.includes`). Same pattern in other repos found by searching `PAYMENTS_LIVE_WEBHOOK_SECRET` (40 hits, many `src/lib/stripe.server.ts` and `src/lib/paddle.server.ts`, plus Deno `_shared/paddle.ts`).

```ts
export const Route = createFileRoute("/api/public/payments/webhook")({
  server: { handlers: { POST: async ({ request }) => {
    const rawEnv = new URL(request.url).searchParams.get("env");
    if (rawEnv !== "sandbox" && rawEnv !== "live") return Response.json({ received: true, ignored: "invalid env" });
    const event = await verifyWebhook(request, rawEnv);
    if (event.type === "checkout.session.completed" && s.payment_status !== "unpaid") await grant(s, rawEnv);
```
Grant side in that repo: `upsert(..., { onConflict: "stripe_session_id", ignoreDuplicates: true })` and `if (error && error.code !== "23505") throw error` (unique-insert with 23505, a PAY-003 safe shape).

**New: Paddle.** Lovable's managed payments also generate `paddle.server.ts` / `_shared/paddle.ts` / `paddle-webhook` (searches above). `Verdant-OS/verdant-grow-diary` config pins `[functions.paddle-webhook] verify_jwt = false`. The PRD says Paddle stays out of scope; this evidence says Paddle webhooks appear in generated code at roughly the same hosts. Keep rules provider-neutral where the technique is the same (HMAC over raw body) and decide on a Paddle recognizer in slice 2.

### 2.3 Hand-rolled and fail-open shapes in TanStack server routes

`hamdirabahksu-maker/call-ledger-ai-boost`, MIT, SHA `5f73571231cbf06ff535f454e8253b508221d6be`, `src/routes/api/public/stripe-webhook.ts` (a real **vulnerable** shape, comment says "paste secret ... to enable signature verification"):

```ts
const secret = process.env.STRIPE_WEBHOOK_SECRET;
const rawBody = await request.text();
if (secret) {                                   // unset secret => no verification at all
  /* parse t,v1; crypto.subtle HMAC over `${timestamp}.${rawBody}` */
  if (expected !== v1) return new Response("Invalid signature", { status: 401 });
}
const event = JSON.parse(rawBody);              // then writes subscriptions with the service-role client
```
PAY-001 must treat `if (secret) { verify }` and `secret ?? ""` as **unverified** (fail-open). This is a stronger fixture than a missing check because a header-presence-only vulnerable twin and this one both defeat a naive "HMAC code exists" detector.

Another in the sample verifies with a named helper whose compare is `===` on hex strings (`editoranerson/dante-s-inferno-reader`, no license, `src/routes/api/public/stripe-webhook.ts`) and one uses `node:crypto` `createHmac` + `timingSafeEqual` (`Akindua/apexmission`, NOASSERTION). Helpers are loaded via `const { verifyStripeSignature } = await import("@/lib/stripe.server")` in 3 of 10 sampled routes, so import resolution must follow **dynamic `await import()`** as well as static imports.

Credit-grant dedupe seen in the same sample (`TheRealChecco/flirtspace_lovable`, SHA `16c0b2b29e0900919ff7ab4eea3a64de82243181`, no license): `supabaseAdmin.rpc("grant_stripe_credits", { p_user_id, p_amount, p_event_id: event.id, ... })`, i.e. dedupe inside an RPC keyed by `event.id`, with 500 on DB error so Stripe retries. That is the "derived idempotency key inside an RPC" shape the PRD already lists.

### 2.4 Bolt's Stripe template webhook (relevant to PAY-009)

`vinjhar/baraka-bitest-live` (has `.bolt/`, no license, SHA `53a6cb011390f8a23276e489dedf7fa786f3c7d4`) and `SownFromAshes/ReviewBoost` (has `.bolt/`, MIT, SHA `9c4f957e640b9d9b08225c2ce1c6c0b9e289d441`) share the same `supabase/functions/stripe-webhook/index.ts`, with `stripe_customers` / `stripe_orders` / `stripe_user_subscriptions` tables (also in 3 more repos without `.bolt/`):

```ts
event = await stripe.webhooks.constructEventAsync(body, signature, stripeWebhookSecret);
// on failure: return 400
EdgeRuntime.waitUntil(handleEvent(event));
return Response.json({ received: true });        // 200 before the handler runs
// inside handleEvent: insert error -> console.error(...); return;   (swallowed)
```
Signature check is correct; the lost-event shape (PAY-009: 2xx before handling, errors swallowed) is the **template default**, not an accident. The order insert has no `event.id` dedupe (unique `checkout_session_id` is the only guard). PAY-009 should be promoted from "seen in 2 repos" to "template-level, high recall".

---

## 3. TanStack Start projects from Lovable

Pool: 100 repos from `gh search code "@lovable.dev/vite-tanstack-config" --filename package.json` (the helper package Lovable's template depends on; `package.json` `"name": "tanstack_start_ts"` and `@tanstack/react-start` in `dependencies`), tree listing at HEAD for each. Percentages are of these 100.

### 3.1 Fingerprints

| Signal | Count / 100 | Use |
|---|---|---|
| `@lovable.dev/vite-tanstack-config` in `package.json` | 100 (by construction) | primary profile fingerprint |
| `.lovable/` directory | 52 | strong when present; many projects only have `.lovable/plan*.md` |
| `.lovable/project.json` | 47 | contains `"template": "tanstack_start_ts_current"` (34), or dated `tanstack_start_ts_2026-05-06` / `-05-12` / `-05-29` / `-06-17` (1 / 2 / 8 / 2) plus a `revision` hash |
| `src/server.ts` (wraps `@tanstack/react-start/server-entry`) | 85 | |
| `src/start.ts` (`createStart`, request and function middleware) | 86 | |
| `src/router.tsx` + `src/routeTree.gen.ts` | 93 / 94 | |
| `bun.lock*` | 81 | |
| `wrangler.jsonc` (or `wrangler.*`) | **18** | present but not reliable. Shape: `{"name":"tanstack-start-app","compatibility_date":"2025-09-24","compatibility_flags":["nodejs_compat"],"main":"src/server.ts"}` |
| `src/integrations/supabase/client.ts` | 25 | **only a quarter** use Supabase |
| `src/integrations/supabase/client.server.ts` | 22 | server admin client |
| `src/integrations/supabase/auth-middleware.ts` / `auth-attacher.ts` | 24 / 24 | |
| No `src/integrations/supabase` at all | 75 | profile must not assume Supabase |
| `supabase/config.toml` | 24 | usually just `project_id = "..."` |
| `supabase/migrations/` | 22 | |
| `drizzle/migrations/` (+ `drizzle.config.ts`) | 4 | **new migration location**, matches `research/07` git-sync note |
| `supabase/functions/` | 3 (Vite-era leftovers, e.g. `Vidish-Bijalwan/finverse`) | |
| `src/routes/api/` directory | 18 (flat `src/routes/api.<x>.ts` files are also used) | |
| `src/routes/api/public/**` | 6 | convention for externally called endpoints (webhooks, cron) |
| `*.functions.ts` (server function files) | 33 | |
| `*.server.ts` | 42 | |
| `src/routes/hooks*` | 0 | |

Detection order for profile `lovable-tanstack`: `@lovable.dev/vite-tanstack-config` (primary), then `.lovable/project.json` template `tanstack_start_ts*`, then `src/start.ts` + `src/server.ts`. Detection for profile `lovable-vite`: `lovable-tagger` + `src/integrations/supabase/client.ts` (`research/09`: 12 of 12, tagger 11 of 12). A repo can hold both profiles (upgraded in place; leftovers like `supabase/functions` plus TanStack server routes).

### 3.2 `src/integrations/supabase/client.ts` on TanStack Start

`221346-oss/grainhero`, MIT, SHA `cfb1d06cdb25952faabea7640a31f1379e478399`. Header "This file is automatically generated. Do not edit it directly." (same header as the Vite-era file). Differences from the Vite-era file:

```ts
// Vite era (lovable-saas-starter, db191fb): module-level singleton
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { storage: localStorage, persistSession: true, autoRefreshToken: true } });
```
```ts
// TanStack era: factory + fetch wrapper for opaque keys
function isNewSupabaseApiKey(v: string) { return v.startsWith('sb_publishable_') || v.startsWith('sb_secret_'); }
// createSupabaseFetch drops `Authorization: Bearer <that key>` and sets `apikey`
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
// throws "Missing Supabase environment variable(s) ... Connect Supabase in Lovable Cloud."
```
`client.server.ts` (same file header, comment "Server-side Supabase client with service role key - bypasses RLS ... server functions and server routes only") reads `process.env.SUPABASE_URL` and `process.env.SUPABASE_SERVICE_ROLE_KEY`. `auth-middleware.ts` exports `requireSupabaseAuth = createMiddleware({ type: 'function' }).server(...)`: reads the `authorization` Bearer token from `getRequest()`, rejects non-3-segment tokens, then creates a per-request client with the publishable key and the user's token.

Scanner implications: SEC-004 / "service role in client" must treat `client.server.ts` as the only legitimate place for `SUPABASE_SERVICE_ROLE_KEY`, and `VITE_SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_ANON_KEY` as public. An import of `client.server` from a non-`*.server.ts`, non-route, non-`createServerFn` module that ships to the browser is the TanStack equivalent of a client leak (the framework strips `.server.ts` from the client bundle [I], so verify before making it a rule).

### 3.3 Where server logic and webhooks live

- **Server functions:** `createServerFn({ method: "POST" }).inputValidator(zod).handler(...)` in `src/lib/*.functions.ts` or route files, with `requireSupabaseAuth` as middleware (`221346-oss/grainhero`, `src/lib/stripe-checkout.functions.ts`). Price comes from a server catalog (`pricingData.find(...)`), a good safe shape for PAY-006.
- **Server routes (webhooks, cron, public API):** `createFileRoute("/api/public/<path>")({ server: { handlers: { POST: async ({ request }) => ... } } })` in `src/routes/api/public/**` or flat `src/routes/api.<name>.ts`. Webhooks: `src/routes/api/public/payments/webhook.ts` (managed Stripe/Paddle), `src/routes/api/public/stripe-webhook.ts` (hand-written), `src/routes/api/public/cron/*.ts`, `.../hooks/*.ts`.
- **Admin DB access in routes:** `const { supabaseAdmin } = await import("@/integrations/supabase/client.server")` (dynamic import is the norm).
- **Auth on cron/hook routes** is often fail-open: `grainhero` `src/routes/api/public/cron/sla-digest.ts` does `if (cronSecret && auth !== \`Bearer ${cronSecret}\`) return 401`, so an unset `CRON_SECRET` leaves the route open. Same defect class as 2.3; make "secret check only if the secret exists" a shared EDGE/PAY recognizer.
- **No `config.toml` function blocks apply**: `verify_jwt` is irrelevant for server routes. The auth gate is middleware or in-handler code, and `/api/public/**` is public by convention, so EDGE-001 and LLM-001 need a TanStack variant that asks "does this route handler authenticate" with no config input.
- **Managed email routes** at `src/routes/lovable/email/auth/webhook.ts` appear in newer projects (`retrogames23/samenland`); treat `src/routes/lovable/**` as platform-generated.

---

## 4. Bolt-generated repos

Bolt does leave traces, and `research/09`'s "never showed up" was wrong about `.bolt/prompt`.

- `gh search code "bolt-vite-react-ts"` (100 hits, 93 unique repos) and `.bolt/config.json` / `.bolt/ignore` searches found many `.bolt/` directories. Typical contents: `.bolt/config.json` = `{"template": "bolt-vite-react-ts"}` (optionally `"projectId"`), `.bolt/prompt` (the project system prompt, e.g. "built with: React 18 + TypeScript + Vite, Tailwind, Supabase Edge Functions..."), sometimes `.bolt/ignore/` and `webapp/.bolt/supabase_discarded_migrations/`. Of 15 sampled `.bolt/` repos, 14 had `.bolt/prompt`.
- Bolt repos that also use Supabase Edge Functions are a small minority: of 92 trees read, 3 had `supabase/functions` (`JeromeLamarr/ucc-ipo-repo`, 69 functions and 111 migrations, no license, SHA `4298f5736dab503a3b51ff2bc512dbe1dadea923`; `Raiff1982/Codette-Reasoning`, 4; `bachir2k/Vid-baras`, 2). None of those three has Stripe.
- Bolt's official Stripe integration produces the template in section 2.4 (`stripe-webhook`, `stripe-checkout`, tables `stripe_customers`, `stripe_orders`, `stripe_user_subscriptions`), found in 2 `.bolt/` repos (`vinjhar/baraka-bitest-live`, `SownFromAshes/ReviewBoost`) and 3 more without `.bolt/` (`Cmurdo1/payment-management`, `juriiqclash-hash/flagquizv20`, another). So the Bolt corpus for billing rules is **2 confirmed plus 3 template-derived**, thin but real.
- Bolt `config.toml` in `JeromeLamarr/ucc-ipo-repo` is hand-curated: 16 blocks, 4 `false`, 12 `true`, with human comments ("Allow unauthenticated access for user registration"). So Bolt-era configs are not "everything false"; do not copy Lovable priors to Bolt.
- Fingerprints: `.bolt/config.json` with `bolt-vite-react-ts`, `.bolt/prompt`, `.bolt/ignore/`; the Stripe template table names above; `stripe-checkout` function names.

Honest limit: no repo found with both `.bolt/` and a hardened or Next-based billing flow, and nothing about Bolt Cloud (Supabase-less) deployments. Bolt remains a "template-level" support target (PAY-001/009, EDGE rules), not a corpus-backed one.

---

## 5. Competitor teardown: `buildwithdesi/vibeaudit`

Source: GitHub repo `buildwithdesi/vibeaudit`, MIT, 4 stars, default branch `main`, SHA `1e11c93b7e29f3efffc155fbd66c98ef005bd978`, pushed 2026-11-24. npm package `@jackdog668/vibeaudit` 1.4.0 (maintainer account differs from the GitHub org), binary `vibeaudit` -> `bin/vibe-audit.js`. Read statically from a shallow clone; **not executed**. Claims below about what it would flag are static readings, marked [I] when they need a run to confirm (run it on fixtures in a sandbox before quoting any false-positive claim publicly).

### 5.1 Architecture

- `README.md`: "107 rules across 17 attack surfaces", "Two production dependencies" (`acorn`, `acorn-loose`). Outputs: pretty, `--format html`, `--format json`; `--fix` prints copy-paste prompts; no SARIF, no Action (confirms `research/06`). Also bundles unrelated products (VibeGuard agent and npm pre-install checks, agent-file scanning, free-credit pack `fca-01..fca-11`).
- Rule API: `check(file)` called per file with `file.content`/`file.lines`; rules live in `src/rules/*.js`. **No cross-file model, no schema model, no config.toml model.** Mixed technique: almost all rules are per-file regex; a few use acorn (`src/ast.js`, e.g. `missing-auth.js`); `free-credit.js` adds "one import hop" resolution for AI-call reachability.
- File scope: `src/scanner.js` `SCAN_EXTENSIONS` includes `.toml`, `.json`, `.yml`, but **no `.sql`** and no `ALWAYS_SCAN` entry for migrations (no `sql` string in the file). So the `supabase-missing-rls` SQL branch (`MIGRATION_FILE = /(?:migrations?|supabase)\/.*\.sql$/`) appears unreachable by the default directory walk [I, needs a run to confirm].

### 5.2 Mapping to our Tier 1 rules (PRD 7.1-7.4)

| Our rule | vibeaudit rule (file in `src/rules/`) | Technique | Verdict |
|---|---|---|---|
| SUPA-008 definer RPC changes credits | none (`SECURITY DEFINER`, `search_path` not present in `src/`) | n/a | not covered |
| SUPA-009 owner-writable privileged columns | none | n/a | not covered |
| SUPA-002 permissive policy (`USING (true)`) | none (`USING (true)` absent) | n/a | not covered |
| SUPA-001 table without RLS | `supabase-missing-rls.js` | regex over `CREATE TABLE` / `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` per file; flags "may lack RLS"; no GRANT/REVOKE, no final-state replay, no cross-file | partial, single-file only, likely dead on `.sql` [I] |
| SUPA-003 authenticated-only policy | none | n/a | not covered |
| SUPA-011 RPC not in migrations | none (`.rpc(` absent) | n/a | not covered |
| PAY-001 webhook without verification | `stripe-webhook-no-verify.js` + `unverified-webhook.js` | file-level regex (see below) | covered shallowly |
| PAY-003 event-level dedupe | none (`event.id` absent) | n/a | not covered |
| PAY-006 price from request | `payment-amount-client.js` | regex: `unit_amount: req.body.<amount|price|total|cost>`, `paymentIntents.create({ ... amount: body.` etc.; `API_FILES` path filter incl. `functions/` | covered for the literal `body.amount` shape; no data-flow |
| PAY-009 2xx after swallow | none | n/a | not covered |
| RACE-001 read-then-write | `race-condition.js` | regex `balance|stock|... [<>=!]+ ... (update|decrement|...)` within 200 chars; suppresses on `transaction|FOR UPDATE|...` anywhere in the file; severity "critical" | covered by name, high FP/FN expected [I] |
| EDGE-001 `verify_jwt=false` | none (`verify_jwt` absent; `config.toml` is read only as a generic file) | n/a | not covered |
| EDGE-003 service-role without auth | `supabase-service-key-client.js` is about client bundles, not handlers | regex + `isClient` context | not the same rule |
| LLM-001 unauthenticated LLM route | `ai-cost-exposure.js`, `free-credit.js` (`fca-*`), `missing-auth.js` | regex provider call lists (OpenAI, Anthropic, Gemini, Deepgram, OpenRouter...), one import hop, acorn for handler exports | covered substantially; this is its strongest area |
| LLM-003 quota/budget | `ai-cost-exposure.js` | "no per-user cap, shared limiter or spend cap" heuristics | partial |

### 5.3 PAY-001 in detail (the rule we care about)

`stripe-webhook-no-verify.js` (rule id `stripe-webhook-no-verify`, severity critical, regex):

```js
const VERIFIES = /constructEvent|webhooks\.construct|construct_event|verify_header|Webhook\.constructEvent/i;
const READS_SIGNATURE = /['"`]stripe-signature['"`]|STRIPE_WEBHOOK_SECRET/i;
// flags if the FILE is a handler, reads the signature header or dispatches a Stripe event, and VERIFIES does not match the file text
```
- **Hand-rolled HMAC:** this rule does not recognize it (`VERIFIES` has no HMAC, `crypto.subtle` or helper recognition). `unverified-webhook.js` is the opposite: `VERIFICATION_INDICATORS` includes `/stripe-signature/i`, `/hmac|createHmac|WEBHOOK_SECRET/i`, `/constructEvent\s*\(/i`, i.e. **mere mention** of those tokens suppresses the finding. So it would accept header presence only (the PRD's "vulnerable twin") as verified, and the fail-open `if (secret) {...}` shape of 2.3 as verified. Neither implements a "verification dominates the grant path" check.
- **Deno functions:** `src/` has no `Deno`, `serve`, `constructEventAsync` or `supabase/functions` handling except one path regex in `free-credit.js` (`/(?:^|\/)functions\/.+\.[cm]?[jt]sx?$/`). `constructEvent` as substring does match `constructEventAsync`, so a Deno `stripe-webhook` function with `constructEventAsync` passes by accident.
- **Lovable managed `payments-webhook` (Deno), predicted false positive [I]:** the file imports `verifyWebhook` from `_shared/stripe.ts`, contains no `constructEvent`, `stripe-signature` or `WEBHOOK_SECRET` literals, has `req.method` and `switch (event.type)` with `customer.subscription.*` cases. By the regexes above `stripe-webhook-no-verify` would report it Critical. Confirm by running on `research/09` fixtures before saying so in public copy.
- **Final-state replay:** not applicable, there is no SQL model.
- **Idempotency, fail-open handler, ledger shapes:** none.

### 5.4 What it does better than us (so we do not duplicate)

Breadth (107 rules, secrets, XSS, headers, agent-file and npm-install guards), HTML report, free-credit LLM-drain pack with one-hop resolution, `--fix` prompts. We should not chase breadth; we win on SQL/grants replay, config.toml-aware Edge auth, hand-rolled-HMAC and fail-open recognition, dedupe shapes, and SARIF/Action.

### 5.5 Name collision signals from the repo

Product names inside it: "Vibe Audit", binary `vibeaudit`, "VibeGuard" (guard/hook product), npm `@jackdog668/vibeaudit`. This weighs against `vibe-audit*`, `vibeguard*` names.

---

## 6. Name availability (checked 2026-12-15)

npm via `npm view <name>`; GitHub via `gh api users/<name>`. "Free" means the registry returned E404 now, not that the name is reserved or legally clear. **This is not legal clearance.** Trademark-ish notes are recollections of well-known marks and need a real search.

| Name | npm | GitHub user/org | Notes |
|---|---|---|---|
| `vibe-audit` | taken (0.1.0, modified 2026-02-15, maintainer `toumai266`) | free | also near-identical to competitor `vibeaudit` |
| `vibe-audit-cli` | E404, "Unpublished on 2026-06-15" | free; a repo `mikaozhao-dot/vibe-audit-cli` (0 stars) exists | unpublished-name reuse is possible after npm's cooling period but unverified here; only a real publish proves it |
| `ledgerguard` | free | org exists (created 2023, 2 repos) | several small repos named ledgerguard; generic fintech/ledger mark likely used elsewhere |
| `creditguard` | taken (1.1.0, 2022) | user exists (0 repos, 2026-01) | CreditGuard is also an established Israeli payment-gateway brand: high collision with a payments tool |
| `entitlement-audit` | free | free | descriptive, low distinctiveness |
| `vibeguard-billing` | free | free | collides with "VibeGuard" product of the competitor (5.5) |
| `billguard` | free | org exists (0 repos, 2026-07) | BillGuard was a known fintech (acquired 2015): trademark risk |
| `paywall-audit` | free | free | descriptive; fine |
| `creditsafe-cli` | free | free | collides with Creditsafe, a credit-reporting company: avoid |

Five proposed names (checked the same way):

| Proposal | npm | GitHub user/org | Comment |
|---|---|---|---|
| `paywallguard` | free | free | clear meaning, no repo hits by name; "guard" is crowded |
| `entitlement-guard` | free | free | accurate (entitlements), long; a small unrelated `TierGuard-Entitlements-Engine` repo exists |
| `billing-integrity` | free | free | descriptive; repos with the phrase exist, no tool named exactly so |
| `billlint` | free | free | short, lint metaphor fits rule-based scanner; `BillLinTW` is a person, unrelated |
| `tillguard` | free | free | distinctive, but "till" reads retail, weaker |
| (rejected) `creditlint` | taken | free | |
| (rejected) `vibeledger` | taken | n/a | |

Also free but not assessed for marks: `ledgerlint` (npm free, but GitHub org `ledgerlint` exists), `paywall-lint`, `entitlelint`.

Recommendation: working choice `billlint` or `paywallguard` for the npm name, scoped fallback `@<owner>/<name>`, and keep the command short (`billlint scan`). Reserve the npm name early by publishing a 0.0.1 placeholder only if the owner agrees (not done here).

---

## Pinned corpus for the benchmark (SHAs, read 2026-12-15)

Lovable, Vite + Supabase Edge (all no license unless noted):

| Repo | SHA | Notes |
|---|---|---|
| `Brett-Adler/lovable-saas-starter` | `db191fb17a0ca0837c2412e76d892fb6345370ba` | managed `payments-webhook` (Deno), nested config shape |
| `sellspay/sellspay-project` | `fd82c44f64a02997b5584785d581702742837d40` | 34 blocks all `false`, 35 functions without block |
| `VPODS/vyralo-ui` | `cbfd3ede5ea7bdd49022fc41c6718533266efc5b` | 171 blocks (59 false, 111 true), 57 without |
| `laeticiamng/med-mng` (MIT) | `250ebb72a3e91692a7450f3ac73936da1f6188b3` | 29 blocks, 195 without |
| `TrendpilotAI/flip-my-era` | `8f447ea6ffd0a4171a44f47194661c452f37ea3b` | 18 false, 5 without |
| `kameleyon/motionmax` | `3503d6d1702259ad2579a09128abb0af4137fefb` | 27 true, 8 false |
| `Dhanpat07/ramsan-ai-forge` | `bfc405f969d66f829313b05f6df91ac44bc8aba1` | anonymous LLM proxy shape |
| `jleonardopl1/levelup-exams` | `bd23c002d6227e5bbd806fc440dd868edad3ac0a` | nested config, all 15 false |
| `paulinavolunge/PitchPerfect-AI` (MIT) | `50a6aeda1847573b69f1c1a25266a3f445a99048` | |
| `carlos0718/kitchen-ai-companion` | `78c07bbbefe439d898c9952f18811e6063ce847f` | sync `constructEvent` in Deno |
| `Verdant-OS/verdant-grow-diary` | `87a09c5de072624c485f700fbf992cafc0edc415` | hardened config with comments, Paddle webhook |

Lovable TanStack Start:

| Repo | SHA | Notes |
|---|---|---|
| `221346-oss/grainhero` (MIT) | `cfb1d06cdb25952faabea7640a31f1379e478399` | client/client.server/auth-middleware, `createServerFn`, `api/public/cron`, fail-open cron secret |
| `retrogames23/samenland` (NOASSERTION) | `7b6e998b2ee88877f3de0eb32e38868f66b49919` | managed `payments/webhook`, `drizzle/migrations` |
| `auraliftessentials-llc/cognitive-sync` (NOASSERTION) | `8b4ac64c9106ddfebc3c74d949362dc84e58bbfa` | `constructEventAsync`, `?env=` secret |
| `hamdirabahksu-maker/call-ledger-ai-boost` (MIT) | `5f73571231cbf06ff535f454e8253b508221d6be` | fail-open HMAC |
| `TheRealChecco/flirtspace_lovable` | `16c0b2b29e0900919ff7ab4eea3a64de82243181` | `grant_stripe_credits` RPC keyed on `event.id` |
| `EliteFitness101/shop-resoflex` | `b9355604e1ca20400349a94636918b46cb466a3f` | Paystack HMAC (`node:crypto`), `wrangler.jsonc` |
| `Vidish-Bijalwan/finverse` | `76fbf5ad1b73b23952b67688c9efe7f363d10129` | TanStack + leftover `supabase/functions` |

Bolt:

| Repo | SHA | Notes |
|---|---|---|
| `vinjhar/baraka-bitest-live` | `53a6cb011390f8a23276e489dedf7fa786f3c7d4` | `.bolt/`, Stripe template |
| `SownFromAshes/ReviewBoost` (MIT) | `9c4f957e640b9d9b08225c2ce1c6c0b9e289d441` | `.bolt/`, Stripe template |
| `JeromeLamarr/ucc-ipo-repo` | `4298f5736dab503a3b51ff2bc512dbe1dadea923` | `.bolt/`, curated `config.toml` |

References: `supabase/cli` `a66e10134e079031673d5d58ad6118caf75e3e84`; `supabase/supabase` `6bd1f22d719216202b915fc0bda2a5d9d8890de7`; `buildwithdesi/vibeaudit` `1e11c93b7e29f3efffc155fbd66c98ef005bd978`. Most repos are hobby or portfolio projects; many hits are forks or remixes of the same template, so counts overstate independence.

---

## Changes to PRD / rule defaults

1. **EDGE-001 / config reader:** `DEFAULT_VERIFY_JWT_WHEN_BLOCK_ABSENT = true`, resolving the PRD 7.4 "verify against real exports first" note and open question 9. Fire only on an explicit `false` that has no in-code auth, signature or shared-secret check. Absent config file: INFO "deploy posture unknown". Parse both flat and nested/indented block shapes plus comments and orphan blocks.
2. **PAY-001:** verification primitives = `constructEvent`/`constructEventAsync`, **and** HMAC recognizers (`crypto.subtle.sign("HMAC"`, `createHmac`) over `${t}.${body}`, resolved through static **and dynamic** (`await import("@/lib/...")`) one-hop imports. Treat `if (secret) { verify }` and unset-secret fallthrough as **unverified** (fail-open); add a fixture from the `call-ledger-ai-boost` shape. Discover handlers by `stripe-signature` read, `Deno.serve` + `payments-webhook`, and TanStack `createFileRoute(...)({ server: { handlers: { POST } } })`, not by directory name.
3. **Lovable managed webhook is hand-rolled by default** (Deno `_shared/stripe.ts`, TanStack `src/lib/stripe.server.ts`, env `PAYMENTS_SANDBOX_WEBHOOK_SECRET` / `PAYMENTS_LIVE_WEBHOOK_SECRET`): the PRD's "3 of 25" is now the default shape, not an outlier. Add weak-compare (`includes`/`===`) as an optional Low rule.
4. **PAY-010:** keep Tier 3, downgrade the managed `?env=sandbox|live` shape to Info (Lovable's own template); flag only when sandbox rows can grant live entitlements.
5. **PAY-003:** accept idempotent upsert on a Stripe object id (subscription state sync) and unique-insert with `23505` on session id as safe; target additive grants (credits, counters) only.
6. **PAY-009:** promote to template-level, since Bolt's Stripe template returns 200 via `EdgeRuntime.waitUntil` and swallows insert errors by default.
7. **Paddle:** appears in Lovable's managed output (`paddle-webhook`, `paddle.server.ts`). Reconsider the "Paddle out of scope" note in section 14 item 3; keep the HMAC recognizer provider-neutral and defer Paddle-specific rules.
8. **Profiles and detection:** profile `lovable-tanstack` by `@lovable.dev/vite-tanstack-config`, then `.lovable/project.json` template `tanstack_start_ts*`, then `src/start.ts` + `src/server.ts`. `wrangler.*` is present in only 18 of 100 TanStack projects, so it cannot be a fingerprint. `.lovable/` exists (52 of 100; 7 of 12 Vite repos in `research/09`), which settles the `.lovable/` open item. `.bolt/config.json` + `.bolt/prompt` do exist; correct the `research/09` claim. 75 of 100 TanStack projects have no Supabase, so Supabase rules must be profile-conditional.
9. **Migration locations:** read `drizzle/migrations/` as well as `supabase/migrations/` (4 of 100 TanStack repos); `client.server.ts` is the only legitimate service-role location in TanStack, `VITE_SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_ANON_KEY` are public.
10. **EDGE-001 / LLM-001 on TanStack:** no `verify_jwt`; analyze `createServerFn` middleware (`requireSupabaseAuth`) and server-route handlers directly. Extend the fail-open "secret check only if secret exists" recognizer to cron/hook routes (`CRON_SECRET`).
11. **Competitor:** vibeaudit has no SQL scanning (default walk skips `.sql`) [I], no `verify_jwt`/config awareness, no hand-rolled-HMAC or dedupe logic, no final-state replay, no Deno-specific handling; it does cover LLM cost exposure with one-hop resolution. Positioning in PRD section 2 can state this, labelled "static reading, unexecuted". Run it on our fixtures in a sandbox before publishing any false-positive claim.
12. **Name:** drop `vibe-audit`, `vibeguard-billing`, `creditguard`, `billguard`, `creditsafe-cli` (taken or collision-prone). Shortlist `billlint`, `paywallguard`, `entitlement-guard`, `billing-integrity` (all npm-free on 2026-12-15, not legally cleared). `vibe-audit-cli` is 404 "Unpublished" but reuse is unproven.
13. **Benchmark corpus:** adopt the pinned SHA tables above as the slice-0 corpus; keep the 11 Vite repos, 7 TanStack repos and 3 Bolt repos, re-create fixtures synthetically (most have no license).
