# 09 - Anatomy of real AI-generated SaaS repos vs. the PRD rule catalog

Status: empirical inspection, 2026-12-15. Companion to `PRD.md` v0.2 section 7.
Method: 26 public repos shallow-cloned to a scratch dir (`git clone --depth 1`), read with grep and small Python
regex/replay scripts only. No install, build, or execution of any repo code. No deployed app, key, or endpoint was
touched. Clones and scripts were deleted afterwards.

Secrets policy applied: where a live-looking credential pattern exists, this report names only the repo and file
class, never a value. Findings below are static observations about committed code, not claims that a deployed app
is exploitable (later migrations, dashboard settings, or network controls may mitigate).

Excerpts: most repos have no license file (all rights reserved by default). Excerpts are trimmed to under 15 lines
and identifiers are generalized. Treat them as shapes to re-create synthetically, not text to copy into fixtures.
Licensed repos are marked (MIT / AGPL-3.0 / none).

## 0. Sample bias (read first)

- Selection came from GitHub code search for strings such as `deduct_credits`, `constructEventAsync`,
  `check-subscription`, `lovable-tagger`. That over-selects apps that already have credits, Stripe, and an LLM.
  It under-selects the quiet majority (landing pages, CRUD toys), and it can't see private repos at all.
- Public means the author chose to publish. These are hobby, portfolio, and early-stage apps, not production
  SaaS with paying customers. Some are archived templates.
- Many repos show visible hardening passes (migrations named `security_hardening`, `fix_credit_security`, audit
  docs, `CLAUDE.md`). Lovable ships a built-in security scanner and the authors often ran an agent over the repo
  afterwards. The real-world population is likely worse than this sample on RLS/search_path and about the same on
  business logic (idempotency, atomicity, price trust), which scanners don't look at.
- GitHub code search is rate limited (10/min), so the candidate pool was ~150 repos and 26 were read. Counts are
  repo-level or handler-level with N stated each time. Numbers from regex scripts (marked "heuristic") were
  hand-verified on a handful of cases, not exhaustively. Treat them as +/-20%.
- I did not find any repo with a `.bolt/` directory in code search results (Bolt keeps few traces in public
  repos). Bolt coverage here is zero. v0 coverage is one repo.

## 1. Corpus

Fingerprint legend: **L** = Lovable (`lovable-tagger` in package.json and/or `.lovable/` and/or
`src/integrations/supabase/client.ts` with "automatically generated" header). **v0** = `"name": "my-v0-project"`
and `scripts/001_*.sql` numbering. **AG** = agent artifacts (`CLAUDE.md`, `AGENTS.md`, `.cursor/`,
`.cursorrules`, `.windsurfrules`, `.agents/`). LOC = ts/tsx/js/jsx lines (excludes SQL).

| # | Repo | Stars | License | Fingerprint | Stack | LOC / migrations / edge fns |
|---|---|---|---|---|---|---|
| 1 | markfulton/NanoBananaEditor | 742 | AGPL-3.0 | none (plain Vite) | Vite+React, Supabase Edge, Gemini, Stripe | 5.5k / 5 / 5 |
| 2 | vercel/nextjs-subscription-payments | 7697 | MIT | official template, archived | Next 14.2.3, Supabase, Stripe | 3.7k / 1 / 0 |
| 3 | tenngoxars/Imago | 16 | MIT | none | Next 16, Supabase, Stripe PaymentIntent, credits | 19.5k / 1 / 0 |
| 4 | rishidandu/cutagent | 19 | MIT | none | Next 15, Supabase, Stripe, cents-based credits | 11.7k / 2 / 0 |
| 5 | laeticiamng/med-mng | 0 | MIT | L (tagger, .lovable, UUID migrations) | Vite, Supabase, 224 Edge fns, Stripe, LLM | 265k / 412 / 224 |
| 6 | paulinavolunge/PitchPerfect-AI | 0 | MIT | L (.lovable, client.ts; tagger removed) + AG | Vite, Supabase, Stripe, credits, LLM | 65k / 64 / 16 |
| 7 | TrendpilotAI/flip-my-era | 1 | none | L + AG (.cursor, CLAUDE.md) | Vite, Supabase Edge, Stripe, credits, better-auth tables | 71k / 25 / 23 |
| 8 | VPODS/vyralo-ui | 0 | none | L | Vite, Supabase, 188 Edge fns, Stripe, credits, Lovable AI gateway | 206k / 454 / 188 |
| 9 | sellspay/sellspay-project | 0 | none | L | Vite, Supabase, 64 Edge fns, Stripe Connect, wallet credits | 135k / 194 / 64 |
| 10 | kameleyon/motionmax | 0 | none | L | Vite, Supabase, 38 Edge fns, Stripe, credits, video gen | 144k / 291 / 38 |
| 11 | jleonardopl1/levelup-exams | 0 | none | L | Vite, Supabase, Stripe, LLM tutor, pt-BR | 40k / 57 / 15 |
| 12 | Brett-Adler/lovable-saas-starter | 0 | none | L (README: "Live demo ...lovable.app") | Vite, Supabase, Lovable managed Stripe gateway, LLM | 32k / 23 / 18 |
| 13 | Dhanpat07/ramsan-ai-forge | 0 | none | L | Vite, Supabase, Stripe checkout (no webhook), OpenAI + Lovable gateway | 31k / 23 / 30 |
| 14 | PromaticSolutions/lang-lab-ai | 0 | none | L | Vite, Supabase, Stripe polling, client-side credits | 20k / 23 / 11 |
| 15 | carlos0718/kitchen-ai-companion | 0 | none | L + AG (CLAUDE.md) | Vite, Supabase, Stripe + MercadoPago, LLM | 25k / 29 / 27 |
| 16 | imcmihai/copy-whisper-forge-words | 0 | none | L + AG (.cursor) | Vite, self-hosted Supabase docker, 5 Edge fns, **no migrations** | 12k / 0 / 5 |
| 17 | Abudi113/AutoStudioPRO | 0 | none | none (AI-Studio-like) | Vite, Supabase Edge, Stripe, Gemini, credits | 14k / 8 / 8 |
| 18 | Fainlhub/FAINL | 0 | none | none (root-level App.tsx, AI-Studio-like) | Vite, Supabase Edge, Stripe, OpenAI/Gemini, credits | 24k / 13 / 9 |
| 19 | edwardspresume/promptly | 2 | none | none (2023, pre-agent baseline) | Vite, Supabase Edge, Stripe | 3.5k / 15 / 1 |
| 20 | Andrewske/product-pix | 0 | none | AG (CLAUDE.md) | Next 16, Supabase, Stripe, credits, LLM | 76k / 61 / 0 |
| 21 | SimonAmable/artificial-influence | 2 | none | AG (.agents/, vendored skills) | Next 16, Vercel AI SDK, Supabase, Stripe, reservations | 261k / 127 / 0 |
| 22 | webdev/vesperdrop | 0 | none | AG (AGENTS.md, CLAUDE.md, .playwright-mcp) | Next 16, Drizzle + Supabase, Stripe, quota | 44k / 24 / 0 |
| 23 | AGASocial/video-generator-microsaas | 0 | none | v0 (`my-v0-project`) | Next 16, Supabase, Stripe, credits RPC | 15k / 0 (scripts/*.sql) / 0 |
| 24 | DARE369/Brandosse | 0 | none | AG (.cursorrules, .claude, CLAUDE.md, many *-PLAN.md) | Next 16 + 55 Edge fns, Supabase, Stripe, credits | 146k / 124 / 59 |
| 25 | ctvbld/primeshot | 0 | none | AG (.cursor, .windsurfrules) | 3 Next 15 apps (webapp/admin/website), Supabase, Stripe | 102k / 69 / 20 |
| 26 | Idea-To-Business/raphael-starterkit-v1 | 415 | none | AG (.cursor) | Next ("latest"), Supabase, Creem payments, OpenRouter | 13k / 15 / 0 |

Cohorts used below: **L** = 12 Lovable-fingerprint repos (#5-16). **Next** = 10 Next.js route-handler repos
(#2,3,4,20-26). **Vite-edge** = 4 non-tagged Vite+Edge repos (#1,17,18,19).

Fingerprint reliability (useful for the PRD stack-detection line):

| Signal | Hits in the 12 L repos |
|---|---|
| `src/integrations/supabase/client.ts` | 12/12 (header "This file is automatically generated. Do not edit it directly." in 10; the 2 that lack it were edited) |
| `lovable-tagger` in package.json | 11/12 (PitchPerfect removed it) |
| `.lovable/` directory | 7/12 |
| UUID-named migrations (`<ts>_<uuid>.sql`) | 10/12 fully or mostly; kitchen-ai only 2/29 |
| `supabase/config.toml` with `[functions.x] verify_jwt = false` blocks | 11/12 |
| `LOVABLE_API_KEY` + `ai.gateway.lovable.dev` in Edge fns | 7/12 (28 files) |

Recommendation: detect Lovable by `src/integrations/supabase/client.ts` first, `lovable-tagger` second, UUID
migration names third. `.bolt/prompt` never showed up. Don't rely on it.

## 2. What the apps actually look like

1. **Lovable stack = Vite SPA + Supabase only.** No Next route handlers. All server logic is in Deno Edge Functions
   (13 to 224 per repo). The browser calls Supabase directly: `supabase.from(...)` (3-89 call sites per repo),
   `supabase.rpc(...)` (1-46), `supabase.functions.invoke(...)` (up to 169 in one repo). 7 of 12 L repos commit
   `.env` (see SEC-004: it only holds the public anon key).
2. **Edge Function conventions.** `config.toml` lists most functions with `verify_jwt = false`: across 12 repos with a
   config, 210 of 748 functions (28%) disable platform JWT checking, and the code is expected to call
   `auth.getUser(token)` itself. Webhooks must be `false`, so the setting alone says little.
3. **Billing shapes in Lovable apps** (counts of 12): `create-checkout` + `check-subscription` + `customer-portal`
   triad (7 repos have `check-subscription`; this is the Stripe-polling pattern with no webhook), real
   `stripe-webhook` function (9), Lovable managed Stripe gateway `payments-webhook` (1, new in 2026).
4. **Credits are a second-class citizen added later.** Four storage shapes seen: (a) a column on `profiles`
   (`credits_remaining`, `credits_balance`, `credits_left`) in 8 repos, (b) dedicated `user_credits` / `wallet`
   table (9), (c) double-entry ledger with `idempotency_key` plus cached balance (flip-my-era, vyralo, motionmax,
   product-pix), (d) reservation model `reserve -> capture/release` or `reserve -> settle/refund` (artificial-influence,
   FAINL). "Used" counters (`used_credits` vs `total_credits`) exist in lang-lab, so there is no single balance
   column to CHECK.
5. **Deduction mostly lives in SQL RPCs, not app code** (see RACE section): 17 of 19 credit-bearing repos call a
   Postgres function; the JS-side read-modify-write is seen mainly in the *grant* direction (webhooks, admin grant)
   and in 2 starter-like repos.
6. **Hardening layering.** Repos accumulate fix-up migrations (`fix_deduct_credits_*`, `security_hardening`). The
   final state differs a lot from the first migration, so SQL rules must replay migrations in order, not judge each
   file.
7. **Junk the scanner will meet:** vendored agent skills (`.agents/skills/*` containing sample code with
   `NEXT_PUBLIC_OPENAI_API_KEY`), `docs/` trees with example JWTs, one-off `scripts/*.js` that call `exec_sql`,
   legacy `database.sql` files at repo root that were superseded by migrations, `package.json.bak` copies (many in
   the broader search), committed backup env files (`.env.local.backup`).

## 3. Rule-by-rule findings

Denominators: webhook rules N = 25 handlers in 23 repos (14 Edge, 11 Next; three repos have no Stripe webhook).
Credit rules N = 19 repos with a balance-like column. SQL rules N = 24 repos with committed SQL (cutagent, imcmihai
partly). LLM rules N = 112 LLM-calling handlers in 19 repos (heuristic).

### 3.1 PAY - Stripe webhook and billing integrity

**PAY-001 (unverified webhook): 0 of 25 handlers lack signature verification. 3 of 25 verify without `constructEvent`.**

All 25 verify the signature. But AutoStudioPRO (none), copy-whisper-forge-words (none), and Lovable's managed
payments template (none) implement HMAC themselves. A "no `constructEvent` dominates the path" detector would flag 3
safe handlers (12%), and the Lovable one is the *default* output of the current Lovable Stripe integration.

Safe shape the PRD detector must accept (AutoStudioPRO, license none):
```ts
const payload = await req.text();
const sigHeader = req.headers.get("stripe-signature") ?? "";
const valid = await verifyStripeSignature(payload, sigHeader, webhookSecret); // local helper: HMAC-SHA256 over `${t}.${payload}`
if (!valid) return new Response(JSON.stringify({ error: "Invalid signature" }), { status: 400 });
const event = JSON.parse(payload);
```
Lovable managed variant (lovable-saas-starter, license none): function is `payments-webhook` (not `stripe-webhook`),
imports `verifyWebhook` from `_shared/stripe.ts`, which checks `t=`/`v1=` with a 300 s tolerance and
`crypto.subtle`; the secret comes from `PAYMENTS_SANDBOX_WEBHOOK_SECRET` / `PAYMENTS_LIVE_WEBHOOK_SECRET`. Also the
Stripe client points at `connector-gateway.lovable.dev/stripe`. So webhook discovery cannot depend on directory
name `stripe-webhook` or env `STRIPE_WEBHOOK_SECRET`.

Detection verdict: PARTIALLY WORKS. Needs (a) discovery by `stripe-signature` header read (present in 25/25
handlers), (b) "verification" = `constructEvent|constructEventAsync` OR a call to a local helper whose body contains
`crypto.subtle` HMAC over `timestamp.body`, (c) one-hop resolution into `_shared/*.ts`. Without (b) expect ~12% FP.
In Deno, 10 of 13 `stripe-webhook` functions use `constructEventAsync`, 1 uses sync `constructEvent`
(kitchen-ai-companion), which throws in Deno unless Stripe is initialised with a SubtleCrypto provider; that is a
bug rather than a vulnerability, but a good fixture for "verification present but broken".

**PAY-002 (raw body lost): 0 of 25 violations. Raw body read as `req.text()` in 24, as a streamed `Buffer` in 1.**

artificial-influence reads the stream and concatenates chunks before `constructEvent`; a rule that only recognises
`.text()` would false-positive there. Brandosse even carries the comment "do not call request.json() before
verification". Priority: low. Keep it, but ship it as a cheap rule and accept `arrayBuffer()`, `text()`, stream
readers.

**PAY-003 (no idempotency): shapes seen in 25 handlers (approximate, partly read, partly grep):**

| Shape | n | Detectable as "event.id dedupe"? |
|---|---|---|
| Unique-insert of `event.id` (or session id) and branch on SQLSTATE `23505` | 7 (FAINL, kitchen, levelup, PitchPerfect, vyralo ledger, motionmax upsert, vesperdrop incl. advisory lock) | Yes if rule looks for insert + `23505`/`onConflict`, no if it requires the literal column name |
| Idempotency key inside the credit-grant RPC (`p_idempotency_key`, `*_idempotent`) | 3 (flip-my-era, primeshot, artificial-influence per billing period) | No: key is derived (`stripe:event:${id}:purchase`, subscription+period), dedupe is in SQL |
| Unique index on `stripe_event_id` in the ledger | 1 (cutagent) | Only with schema cross-check (PRD says "AST plus schema") |
| Check-then-act (select, then insert) | 3 (AutoStudioPRO, sellspay, Brandosse) | A naive rule says "has dedupe"; it is racy under concurrent redelivery |
| Natural idempotency (upsert subscription state by natural key, no credits) | 4 (promptly, nextjs-subscription-payments, med-mng, copy-whisper credit *reset*) | Rule fires, finding is harmless |
| **No dedupe and a credit grant** | 1 confirmed (NanoBananaEditor), 2 unverified (product-pix handler lib, Imago RPC missing from migrations) | Fires, true positive |

So the PRD wording "event.id dedupe table or unique constraint" matches about 8 of 25 literally. A literal
implementation would fire on roughly 14 handlers, of which 1-3 are real. To be useful the rule must (1) classify
the handler as "grants value" (credits/entitlement write) vs "state sync", (2) accept session-id/payment-intent-id
and derived keys, (3) look inside called RPCs, (4) separately flag check-then-act as `confidence: medium`.

Vulnerable (NanoBananaEditor, AGPL-3.0, trimmed): replay doubles credits and failures are swallowed.
```ts
const { data: existing } = await supabase.from('user_credits').select('credits_balance').eq('user_id', uid).single();
const creditsToAdd = product.credits * (item.quantity || 1);
await supabase.from('user_credits')
  .update({ credits_balance: existing.credits_balance + creditsToAdd })   // read-modify-write, no event dedupe
  .eq('user_id', uid);
// error is only console.error'd; the handler still returns 200
```
Safe (levelup-exams, none): insert-first, treat 23505 as duplicate, delete the marker on failure so Stripe retries.
```ts
const { error: dupError } = await supabase.from("stripe_webhook_events").insert({ id: event.id, type: event.type });
if (dupError?.code === "23505") return json({ received: true, duplicate: true });
try { /* handle */ } catch (e) { await supabase.from("stripe_webhook_events").delete().eq("id", event.id); throw e; }
```
Also seen: Brandosse returns 200 and runs `handleWebhookEvent(event).catch(log)` after the response (fire-and-forget).
Stripe never retries a failed grant. See new rule NEW-PAY-A.

**PAY-004 (no `idempotencyKey` on creates): not measured.** The PRD already downgraded it; I saw 0 occurrences of
`idempotencyKey:` on `checkout.sessions.create` across 26 repos (grep) so it would fire everywhere. Don't ship as
default-on.

**PAY-005 (entitlement without webhook): 3 of 26 repos have Stripe checkout and no webhook (ramsan-ai-forge, lang-lab-ai; raphael uses Creem).**

The Lovable-default alternative is `check-subscription`: an Edge Function invoked on page load / login that calls
`stripe.subscriptions.list({customer})` and writes the plan row. 7 of 12 L repos have it. It is server-side and reads
Stripe, so it is a legitimate design, not "granting on a success URL". The PRD's "only flag when no webhook path
exists" would flag these 2 repos incorrectly unless "server function that calls Stripe `subscriptions.list` /
`checkout.sessions.retrieve`" counts as a confirmation path. 12 repos call `subscriptions.list`/`sessions.retrieve`.
Real risk in this shape is different: the function trusts a client-sent email/customer id (not seen) or updates
per-request without rate limit (cost, not security).

**PAY-006 (client controls amount): 2 clear hits among 29 checkout creators in 16 repos (two checkout styles).**

Dhanpat07/ramsan-ai-forge (L, none): subscription price computed from the cart the browser sends.
```ts
const { cartItems, billingPeriod = "monthly" } = await req.json();
const lineItems = cartItems.map((item: any) => {
  const basePrice = item.priceMonthly || 99;             // client-supplied
  const unitAmount = isAnnual ? yearlyPrice * 100 : basePrice * 100;
  return { price_data: { currency: "usd", product_data: { name: item.name }, unit_amount: unitAmount, recurring: {...} }, quantity: item.quantity || 1 };
});
```
Also: `if (authHeader) { getUser }` makes auth optional here. sellspay `create-editor-booking` accepts
`hourlyRateCents` and `buyerId` from the body with only range validation (1-100000 cents) and never reads the
editor's real rate (marketplace; arguably intended but it is price trust). Safe shapes dominate: server-side price
ID maps (`PRICE_TO_PLAN`, `getPackageById(body.package_id)`, `product.usd_price` read from DB, Stripe price fetched by
id). Note `price_data` is *normal* in 12 of 29 (amount comes from a server catalog). The rule must data-flow the
`unit_amount` expression to its source; matching `price_data` alone would fire 12 times for 2 true hits.
raphael-starter has a related shape: `creditCost = parseInt(planType)` taken from the body and typed `'1' | '4'` only
in TypeScript, so a negative value passes. This is a credit-cost-from-client variant (see NEW-RACE-A).

**PAY-007 (webhook secret hardcoded or client-exposed): 0 of 26.** No `whsec_` literal, no `VITE_/NEXT_PUBLIC_` webhook
secret. Cheap but near-zero hit rate in this sample. See SEC section for the one `VITE_STRIPE_SECRET_KEY` mention.

### 3.2 RACE - credits

**RACE-001 (read-then-write balance, non-atomic)** - two places to look, and the PRD only covers the first.

(a) App code, `select credits` then `update({credits: x + y})`: found in 9 of 19 credit repos, but 7 of those are the
*grant* path (webhooks: AutoStudioPRO, Brandosse, NanoBanana, vyralo x3, sellspay, cutagent `addCredits`, PitchPerfect)
and only 3 are the *spend* path: lang-lab `_shared/credits.ts` and its browser hook, raphael-starter
generate routes. raphael spend path (none):
```ts
const creditCost = parseInt(planType);                 // from request body
const { data: customer } = await supabase.from('customers').select('*').eq('user_id', user.id).single();
if (fetchError) { console.log('Skipping credit checks due to fetch error'); }   // fail-open
else {
  if (customer.credits < creditCost) return NextResponse.json({ error: 'Insufficient credits' }, { status: 403 });
  await supabase.from('customers').update({ credits: customer.credits - creditCost }).eq('user_id', user.id);
}
```
lang-lab does the same with `used_credits: credits.used_credits + 1` in an Edge Function *and* in a browser hook.

(b) SQL function bodies. Of 34 deduct/consume/spend functions (final definition per repo): 7 are single-statement
conditional `UPDATE ... WHERE balance >= n` (safe, "A"), 16 use `SELECT ... FOR UPDATE` then update (safe, "B"),
4 are unlocked `SELECT balance INTO ...; IF ...; UPDATE` (racy, "C": NanoBanana `deduct_user_credits`, AutoStudioPRO
legacy `deduct_credit`, PitchPerfect legacy `database.sql`, artificial-influence manual setup SQL), 7 unclassified.
Three of the four racy ones are superseded by later migrations or live in non-migration SQL files.
So the AST version of RACE-001 as written (select then update in one handler) would catch maybe 3 spend-path
repos; the SQL-body variant adds ~2; and it would be nearly silent on the grant-side bugs unless the rule treats
"+ credits" the same as "- credits".

Detection verdict: NEEDS WORK. Make the unit of analysis "mutation of a balance-like column", direction-agnostic,
across (i) `.update({col: <expr referencing a previously selected value>})`, (ii) PL/pgSQL `SELECT col INTO v` then
`UPDATE ... SET col = v ...` without `FOR UPDATE`, (iii) client-side hooks (a hook in `src/` that writes
`used_credits` is a finding by itself: NEW-RACE-A).

Safe shapes to fixture:
```sql
-- cutagent (MIT): single-statement atomic spend
create or replace function deduct_credits(p_user uuid, p_cents int) returns int language plpgsql as $$
declare new_balance int;
begin
  update users set credits_cents = credits_cents - p_cents
   where id = p_user and credits_cents >= p_cents returning credits_cents into new_balance;
  return new_balance;           -- NULL means insufficient
end; $$;
```
```sql
-- vesperdrop (none): CTE form, search_path pinned
update public.profiles set credits_balance = credits_balance - p_amount
 where id = p_user_id and credits_balance >= p_amount returning 1
```

**RACE-002 (deduct after the paid call, or skipped on failure): 7 of 15 handlers that call both an LLM/media provider and a
deduct function deduct *after* the provider call** (vyralo `generate-story-idea`, sellspay x5, NanoBanana nano-image;
heuristic by line order). 8 deduct first. Of the 8 deduct-first handlers, 5 have no refund path, so provider failure
silently costs the user (opposite harm). Provider-then-charge also appears with a refund path in 4. Reservation
patterns (reserve -> capture/release in artificial-influence; reserve -> settle -> refund in FAINL) are the best
real designs and look like RACE-002 violations to a naive "deduct call before LLM call" check, because the reserve RPC
is `reserve_credits` not `deduct_*`. Rule needs a name vocabulary: reserve, hold, capture, settle, spend, consume,
charge, debit, use_credits, decrement.

**RACE-003 (no CHECK >= 0): 6 of 19 credit schemas have no CHECK on any balance-like column**
(video-generator, lang-lab, NanoBanana, cutagent, Imago, vesperdrop); 13 have at least one. Heuristic; "balance-like"
includes `*_cents`, `credits_left`, `quota`. Cheap and reliable as the PRD says. Caveats: ledger tables record signed
deltas and `balance_after` columns that need no CHECK; lang-lab stores `used`/`total`, so CHECK would be
`used <= total`.

**RACE-004** (fix template) works as is; the safe shape appears in 23/34 DB functions already.

### 3.3 LLM - route abuse (112 handlers, 19 repos)

| Control | Handlers | Notes |
|---|---|---|
| Auth present (heuristic, in-file or one hop) | 75/112 | Edge default `verify_jwt` (not set false) is also auth; config must be read |
| Rate limit present | 18/112 (16%), in 10 of 19 repos | 9 repos have none at all |
| Credit/quota check present | 43/112 (38%) | 14 of 19 repos |
| Output cap (`max_tokens` etc.) or an input length guard | ~50/112 (heuristic, both kinds mixed) | Input length cap is rarer; confirm per handler |
| Model chosen from request body | 12/112 (heuristic), 3-4 real | |

**LLM-001 (no auth): ~16 candidate handlers in 6 repos, after hand triage 12 look real; 5 repos.** The heuristic's first pass flagged 31
and manual reading removed false positives where auth is a custom helper (see below). Confirmed by reading:
ramsan-ai-forge (6 Edge functions: `chat-assistant` (OpenAI gpt-4o), `demo-chat`, `text-to-speech`,
`voice-transcribe`, `translate-messages`, `generate-blog`; all `verify_jwt = false`, no in-code auth, no rate limit),
vyralo (6: `elevenlabs-tts/-sfx/-music`, `era-history`, `generate-lovable-hero`, `edit-image-background`),
sellspay `storefront-vibecoder` (`verify_jwt=false`, LLM call, no credit), primeshot admin `/api/translate`
(see NEXT-002), lovable-saas-starter `support-chat` (intended public, **rate-limited per hashed IP per day**, so
a rule should downgrade when an IP/anon limiter exists). Safe/non-findings that a naive rule would flag:
- auth via custom helper with a non-English name, `exigerAdministrateur(req)` in med-mng (3 handlers). Needs
  one-hop resolution into `_shared/*.ts`; a name list won't work.
- shared-secret header auth for cron/admin: FAINL `news-generate` checks `x-news-admin-token`.
- Edge function with no `[functions.x]` block: default `verify_jwt = true`, so the platform enforces JWT
  (flip-my-era `text-to-speech` has no in-code auth and is fine for that reason). LLM-001 and EDGE-001 must read
  `config.toml` and treat absent block as `true`.
- `canvas-image` style proxy routes that mention `replicate.delivery` are host allowlists, not LLM calls.

Vulnerable (ramsan-ai-forge, none):
```ts
// config.toml:  [functions.chat-assistant]  verify_jwt = false
serve(async (req) => {
  const { messages, userName, language } = await req.json();       // no getUser, no limiter, messages unbounded
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    headers: { 'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}` },
    body: JSON.stringify({ model: 'gpt-4o', messages: [{ role: 'system', content: SYSTEM }, ...messages] }) });
```
Detection verdict: WORKS if the AST step also reads `config.toml` and follows one import hop, and understands
"public by design + limiter".

**LLM-002 (no rate limit): 94 of 112 handlers (84%) in this sample lack one**, including 9 repos with zero limiter.
If shipped as written it fires almost everywhere (including handlers that are credit-gated, which are rate-limited by
cost). Suggest: severity High only when handler is unauthenticated or credit check also absent; otherwise Info.
Rate limiting shapes seen: Upstash-style helper, an SQL RPC `check_rate_limit`/`consume_*_quota` (med-mng, levelup,
PitchPerfect), per-IP daily hash table (starter), in-memory `Map`. `check_rate_limit` is *called but not defined in
any committed migration* in PitchPerfect (RPC drift), so a limiter exists in name only.

**LLM-003 (no quota, unbounded input): 69 of 112 handlers have no credit/quota signal; input-length guards exist in a minority.**
`max_tokens` appears in roughly half but the PRD already redefined this to input size. A common safe shape is
`messages.slice(-N)` plus per-message `.slice(0, MAX)`; I saw it in ~10 handlers. Unbounded `messages` arrays are
the norm in public chat endpoints (`chat-assistant` above).

**LLM-004 (client-chosen model): 4 repos have a real hit** (copy-whisper `const selectedModel = model || 'gpt-4o-mini'`
from body; med-mng `medical-chat-ai`: `const { messages, model = 'google/gemini-2.5-flash' } = await req.json()`;
sellspay x2; a few more unverified). Safe shapes: allow-list resolver `resolveChatGatewayModel(modelFromBody)`
(artificial-influence) and an explicit "client model ignored, server model imposed" branch (med-mng
`mm-generate-music`). The rule must recognise allow-list/switch resolvers to avoid FP on the 12 heuristic matches.

### 3.4 SUPA - migrations and data access (24 repos with committed SQL)

All 12 L repos, plus 11 others, commit SQL. Exception: copy-whisper has `config.toml` and Edge Functions but **no
migrations at all** (its schema is not in the repo; the browser calls `rpc('use_credits')` which is defined
nowhere). cutagent and Imago have 1-2 migrations. So "migrations absent or partial" is real: 1 of 26 absent, 8 of
26 call RPCs that are not defined in the committed SQL (med-mng 11 missing, PitchPerfect 7, FAINL 2, motionmax 2,
Imago 2, flip-my-era 1, vyralo 1, copy-whisper 1). Missing-RPC drift is a finding class in itself (NEW-SUPA-C).

**SUPA-001 (table without RLS in an exposed schema): about 7 of 24 repos have at least one public-schema table
with RLS never enabled** (replaying CREATE/DROP/ALTER in order; heuristic; hand-verified Imago `guest_usage` and
`guest_ip_usage`, vesperdrop `stripe_events`, others from the parser only: product-pix 3, Brandosse 7, med-mng 6,
cutagent ~6, raphael 3). Lovable repos are mostly clean (the platform nags). Also seen and *not* a finding: tables in
`private`, `backup`, `app`, `auth` schemas (sellspay `private.*` has no RLS by design). The rule must resolve the
schema and the project's `[api] schemas` setting. vesperdrop has the "believed-safe" form with a comment:
```sql
create table public.stripe_events ( ... );
-- stripe_events is service-role only; no policies, RLS off.
```
With default grants that table is readable and writable by `anon`. Exactly the case PRD 7.4 says GRANT/REVOKE analysis
is for (no REVOKE and no `[api]` change exist in the repo).

**SUPA-002 (permissive policy): 9 of 24 repos retain an open FOR ALL / UPDATE / DELETE `USING (true)` policy without a
role restriction; 14 have open INSERT `WITH CHECK (true)`.** Counts come from replaying policies in migration order
(final state; many appear in 3-5 duplicate migrations because Lovable re-emits them). The dominant real pattern is a
**policy named for the service role that applies to everyone**:
```sql
-- lang-lab-ai, vyralo-ui, med-mng (none/none/MIT)
CREATE POLICY "Service role can manage sessions" ON public.analytics_sessions FOR ALL USING (true) WITH CHECK (true);
-- no "TO service_role": predicate is true for anon and authenticated too
```
Safe forms: `... FOR ALL TO service_role USING (true) WITH CHECK (true)` (med-mng, MIT), `USING (auth.role() = 'service_role')`
(raphael, PitchPerfect). The service role bypasses RLS anyway, so a `service_role` policy of either safe kind is dead
code and the unsafe kind is the bug. Also very common and *intentional*: `FOR INSERT WITH CHECK (true)` for contact
forms, newsletters, analytics events, waitlists ("Anyone can submit a lead"), 14 repos. Rule should look at table
name/columns (`leads`, `contact_*`, `newsletter_*`, `waitlist`, `analytics_*`) and role clause, and give INSERT-only
policies `confidence: low`. Because of the duplicate-migration habit, report each policy once at its final
definition.

Detection verdict: WORKS with final-state replay; severity of FOR ALL USING(true) without role clause should be
Critical, severity of INSERT-only low-sensitivity tables Info.

**SUPA-003 (owner policy missing `auth.uid()`): essentially 0 hits as phrased.** Owner scoping `auth.uid() = user_id`
is applied almost everywhere and is correct. The important failure is the one the PRD doesn't cover (NEW-SUPA-A):
**scoped to the owner, but the owner can write the balance.** See next.

**NEW-SUPA-A (self-service write of balance/plan/role columns): 8 of 19 credit-or-plan repos allow it.**
Policies like `FOR UPDATE USING (auth.uid() = id)` (no `WITH CHECK` column guard, no trigger, no column-level grant)
on tables that hold `credits_balance`, `credits_left`, `plan`, `tier`, `used_credits`: NanoBananaEditor `user_credits`,
vesperdrop `profiles` (credits_balance + plan), AutoStudioPRO `profiles` (credits_*), lang-lab `user_credits` (plus an
INSERT policy allowing the owner to create their own row with any `total_credits`), product-pix `users.credit_balance`,
med-mng `profiles.credits_left`, raphael `customers.credits`, video-generator `video_users.credits`. A user with the
anon key and their own JWT can `PATCH` their own balance via PostgREST. I did not test any live app. The repos that
fixed it show four fix styles worth fixturing:
```sql
-- (1) BEFORE UPDATE trigger guarding privileged columns (PitchPerfect MIT: protect_billing_fields; levelup: protect_profile_privileged_columns)
CREATE TRIGGER protect_billing_fields_trigger BEFORE UPDATE ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION public.protect_billing_fields();
-- (2) WITH CHECK pinning the column to its old value (artificial-influence)
FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id AND credits IS NOT DISTINCT FROM (SELECT p.credits FROM public.profiles p WHERE p.id = auth.uid()))
-- (3) no write policy at all, explicit deny (Brandosse)
CREATE POLICY "Users cannot modify credits directly" ON public.user_credits FOR UPDATE USING (false);
-- (4) insert-only-zero (FAINL): WITH CHECK (... AND credits_remaining = 0 AND is_lifetime = false), no UPDATE policy
```
Detection: column list from CREATE TABLE intersected with a balance/plan/role/tier name vocabulary, then "exists
UPDATE or ALL policy for authenticated without (trigger|column REVOKE|pinned WITH CHECK)". Medium confidence, very
high value. I'd rank this above SUPA-003 in the catalog.

**SUPA-005 (SECURITY DEFINER without `search_path`; views without `security_invoker`)**: 808 SECURITY DEFINER functions in
22 repos; **123 (15%) lack a pinned search_path in their final definition, concentrated in 8 repos**
(med-mng 71, primeshot 21, product-pix 7, AutoStudioPRO 5, flip-my-era 4, ...). Lovable-scanned repos are near zero
(sellspay 0/46, motionmax 2/174). Views: `security_invoker` appears in ~10 of 16 repos with views. Splinter covers this
live; static value is lower than the PRD implies, but cheap.

**SUPA-007 (client-supplied `user_id`)**: two different things share this name.
- Browser inserts that pass `user_id: user.id` (15 of 17 repos with browser Supabase calls; 3-57 sites each). Paired
  with an RLS `WITH CHECK (auth.uid() = user_id)` they are correct. An AST-only SUPA-007 would produce hundreds of FPs.
  It must be evaluated against the table's INSERT policy.
- Edge/Next handlers that read `userId`/`buyerId` from the request body and use a service-role client: 7 repos, about
  11 handlers (kitchen-ai `generate-shopping-list`, `agent-coordinator`; med-mng `ai-tutor`, `secure-streaming-proxy`,
  `generate-national-exam`; vyralo `export-flipbook-pdf`, `lambda-upsert-book`; copy-whisper `create-checkout-session`;
  sellspay `storefront-vibecoder`; artificial-influence `text-overlay`). These bypass RLS, so this is the IDOR-class
  hit. Heuristic, not triaged. If platform JWT verification is on, the token is valid but the body id may not match it.
  The rule should score "body id used with service role and no `user.id === body.userId` comparison".

**SUPA-008 (anon-executable RPC that mutates balances)**: the strongest static hit family for SQL. Supabase grants
EXECUTE on new functions to PUBLIC by default, so SECURITY DEFINER functions without REVOKE are callable from the
browser with the anon key. Among 19 repos that define credit-mutating functions, **about 10 define at least one
SECURITY DEFINER credit mutator (add/deduct/refund/use) taking a caller-supplied `p_user_id`, without `auth.uid()`
check and without REVOKE EXECUTE ... FROM PUBLIC/anon/authenticated** (regex-level on final migrations):
sellspay `add_credits`/`deduct_credits`, Brandosse `deduct_credits`/`refund_credits`, product-pix `consume_credits`/`add_credits`
/`refund_credits`, Imago `deduct_credits`/`refund_credits`, vesperdrop `try_deduct_credits`/`refill_credits`,
video-generator, med-mng `med_mng_refund_credits`, flip-my-era `deduct_credits`, motionmax `deduct_credits_securely`
(partial). Vulnerable (sellspay, none, trimmed):
```sql
CREATE OR REPLACE FUNCTION public.add_credits(p_user_id uuid, p_amount int, p_action text, p_description text DEFAULT NULL)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.user_wallets (user_id, balance) VALUES (p_user_id, p_amount)
  ON CONFLICT (user_id) DO UPDATE SET balance = user_wallets.balance + p_amount ...;
  -- no auth.uid() check, no REVOKE anywhere in 194 migrations
```
Safe (NanoBananaEditor, AGPL-3.0, later migration):
```sql
REVOKE EXECUTE ON FUNCTION add_user_credits(uuid, int) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION add_user_credits(uuid, int) TO service_role;
```
Also safe: in-body ownership check (`IF p_user_id <> auth.uid() THEN RAISE ...`, FAINL, PitchPerfect). The
PRD's detection ("SQL parse of function bodies and grants") is right; the work is doing it over final state, and
handling `GRANT EXECUTE ... TO authenticated` that is paired with an `auth.uid()` check (legit).
A further twist: 4 repos *call these RPCs straight from the browser* (FAINL `App.tsx`/`ChatContext`, copy-whisper
`useCredits`, PitchPerfect hooks, motionmax `callPhase.ts`). Client-driven deduction is intended there, and for those
SUPA-008 is not "grief another user", it is "any user can set their own cost" unless the RPC derives price server-side.

**SUPA-009 / NEW**: see NEW-SUPA-A above.

### 3.5 EDGE

**EDGE-001 (verify_jwt = false doing privileged work)**: of 748 Edge functions across the 12 repos with a config, 210
(28%) are `false`. After a stricter token search for in-code auth (getUser, headers authorization, CRON secret,
signature checks, custom helpers), about 65 had no auth-like token and 41 of those use a service-role client.
Hand-reading samples: real (vyralo `populate-art-gallery` uses service role, takes no auth, `verify_jwt` false;
ramsan `generate-blog`), intended public (lovable-saas-starter `subscribe-newsletter`, `confirm-newsletter-subscription`,
`handle-email-unsubscribe`; motionmax `health`, `share-meta`, `get-shared-project`; PitchPerfect `visitor-ping`),
webhooks verified by another scheme (kitchen-ai `mercadopago-webhook`, med-mng `resend-webhook`) that the heuristic
mis-counted. So realistic EDGE-001 precision is maybe 40-50% of the 65 unless the rule understands (a) webhook
signature, (b) public-by-design names and tables, (c) one-hop auth helpers. Frequency: the Lovable pattern
(`verify_jwt = false` for everything and `auth.getUser(token)` inside) is the default, so the rule is high-yield but
needs the "does the function body authenticate" analyzer to be good. Fixture pair:
```toml
[functions.populate-art-gallery]   # service-role writes, no auth in code
verify_jwt = false
```
```ts
// safe sibling (levelup/PitchPerfect style): token -> getUser -> compare to resource owner before any service-role write
const { data: { user } } = await supabase.auth.getUser(req.headers.get('Authorization')!.replace('Bearer ', ''));
if (!user) return new Response('Unauthorized', { status: 401 });
```

**EDGE-002 (PAY/LLM on Edge)**: confirmed necessary: 14 of 25 Stripe webhooks and about 85 of the 112 LLM handlers are
Edge Functions (Lovable stack). In Deno, the idioms differ (`constructEventAsync`, `Deno.serve`, `serve` from std,
`Deno.env.get`, `npm:`/`esm.sh` imports; `jsr:`/`npm:` specifiers in newer functions). Webhook raw body is
always `req.text()` and CORS headers are present (`*`) on webhook functions (harmless but noisy).

### 3.6 SEC

**SEC-001 (secrets in source)**: 0 Stripe live/test secret literals, 0 `whsec_`, 0 LLM keys (sk-, AIza, r8_) found in the
26 repos by pattern search. Two repos commit a **service_role JWT literal inside SQL migrations**: vyralo (a migration) and
primeshot (a `pg_cron` job migration that calls an Edge Function with a Bearer token). Pattern only, values not
reproduced. This is the shape Supabase docs push people towards for `pg_net` cron calls, and it's the realistic way a
service key lands in git. Detect by decoding JWT payload `role` (the anon JWT is expected, found in 12 repos);
a regex for `eyJ...` alone has ~100% FP in Lovable repos (anon key is hardcoded in `client.ts` for 2 repos and in
`.env`, docs, tests elsewhere). imcmihai's committed `.env` contains the names `JWT_SECRET`, `SERVICE_ROLE_KEY`,
`POSTGRES_PASSWORD`, `OPENAI_API_KEY` (a self-hosting docker `.env`; may hold demo defaults, I did not
inspect values). A committed backup env (`.env.local.backup`) exists in vesperdrop, which a `.gitignore` of `.env*`
patterns didn't cover.

**SEC-002 (secret reaches the client)**: 2 repos reference sensitive names with a public prefix: flip-my-era
(`VITE_STRIPE_SECRET_KEY` appears in an ops script, `VITE_OPENAI_API_KEY`/`VITE_GROQ_API_KEY` only as test comments
saying they must NOT be set) and artificial-influence (vendored agent skill sample: `NEXT_PUBLIC_OPENAI_API_KEY`).
Both are non-product files. Low frequency, high noise from `.agents/`, `docs/`, `scripts/`. Also note flip-my-era
gates admin UI by hardcoded email comparisons in client components (`user?.email === "..."`), a client-side-only
authorization pattern (see NEW-AUTH-A); kitchen-ai uses `VITE_ADMIN_EMAIL` for the same.

**SEC-004 (.env committed)**: **8 of 26 commit `.env`** (Brett, ramsan, lang-lab, vyralo, levelup, sellspay,
imcmihai, + `.env.development`). In 7 of those 8 the file holds only `VITE_SUPABASE_PROJECT_ID`,
`VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_URL` (Lovable writes and commits it; these are public by design).
Only the self-hosted one (imcmihai) holds server-side names. A SEC-004 that fires on every committed `.env` would be
8 findings, 7 false positives for the Lovable cohort; classify by variable names and JWT `role` claim. `.gitignore`
rarely contains `.env` in Lovable repos, so a "not git-ignored" check also fires on the same 7.

### 3.7 NEXT

**NEXT-001 (vulnerable Next version)**: 1 of 12 Next apps (vercel/nextjs-subscription-payments `next` 14.2.3, < 14.2.25) is
below a fixed version; the rest declare 15.3+, 15.5.x, or 16.x. raphael declares `"latest"` and needs lockfile resolution.
Frequency is low for 2026 repos; keep as Basic, but note that "latest", caret ranges, and monorepos with several
`package.json` (primeshot has three) require lockfile resolution. Next 16 repos use `proxy.ts` (product-pix,
artificial-influence) instead of `middleware.ts`.

**NEXT-002 (auth only in middleware)**: confirmed by a real case. primeshot `admin` app: middleware checks the admin
role only when the path starts with `/api/admin/`; 35 of the 42 admin route handlers sit outside that prefix
(`/api/credit-packs/[id]`, `/api/subscriptions/[id]`, `/api/credit-costs/[id]`, `/api/s3/presign`, `/api/media/delete`,
`/api/sync/execute`, `/api/translate`). They have no auth of their own and use a service-role client. Excerpt
(none, trimmed):
```ts
// middleware.ts: only guards pathname.startsWith('/api/admin/')
export async function PUT(request, { params }) {
  const supabase = createServiceClient();                 // service role
  const body = await request.json();
  await supabase.from('credit_packs').update(body).eq('id', id);   // mass-assignment of the whole body
```
This was inspected statically; an admin app may sit behind network controls. Across the other 9 Next repos, 5-17
route handlers per repo lack their own auth-like call, mostly public or webhook routes; 6 of those use service-role
(oauth register/revoke, support takedown, waitlist, media token). So NEXT-002's AST cross-check (route has no auth,
middleware matcher does or does not cover it) is feasible but needs a "public by design" allow-list (webhooks,
waitlist, contact, OAuth, health) to keep precision acceptable. Server Actions: not observed in this sample (only
route handlers); AGASocial has `app/actions/stripe.ts` which does its own `getUser`.

## 4. Shapes the PRD misses

Ordered roughly by prevalence x impact.

1. **Owner can write their own balance** (NEW-SUPA-A above): 8/19. Passes SUPA-003.
2. **Final-state vs per-file SQL.** Fix migrations layered on vulnerable ones; duplicate re-emission of the same policy
   in 3-5 files (Lovable). All SQL rules must replay `CREATE/DROP/ALTER/REVOKE/GRANT` in filename order and report
   the final state.
3. **Credit grants are the racy path, not spends.** Webhook and admin-grant handlers do `select balance; update balance +
   n` in 9 repos while spends mostly moved to RPCs.
4. **Client-side metering.** lang-lab updates `used_credits` from the browser; copy-whisper/FAINL/PitchPerfect/motionmax call
   deduct RPCs from the browser; the browser reading a balance and deciding access is everywhere. Rule: any
   browser-reachable write path (policy or RPC) to a balance/plan column.
5. **Webhook verification helper without `constructEvent`**: 3/25 (incl. Lovable's managed `payments-webhook`).
6. **Stripe polling via `check-subscription`** (7/12 Lovable repos) in place of a webhook: PAY-005 needs a "server
   confirms with Stripe API" exception.
7. **Idempotency keyed on something other than `event.id`**: session id, payment_intent, `(subscription, period)`,
   ledger `idempotency_key` with a unique index, advisory locks (vesperdrop), RPC-internal.
8. **Custom auth helpers and shared-secret headers** (`exigerAdministrateur`, `x-news-admin-token`, `CRON_SECRET`):
   one-hop import resolution and a configurable helper-name list are required. Name lists in English will miss
   non-English codebases (French, Portuguese, Hindi-English variable names seen).
9. **Handler logic split from the route**: vesperdrop `route.ts` verifies then calls `lib/stripe/webhook.ts`; product-pix
   calls `processStripeEvent`; Edge functions import `_shared/*`. All dataflow rules need cross-file one-hop.
10. **Fail-open credit checks** (`Skipping credit checks due to fetch error` in raphael), errors swallowed with 200 in
    webhooks (NanoBanana, Brandosse fire-and-forget).
11. **Mass assignment** `update(body)`/`insert(body)` with a service-role client (primeshot admin routes x3 plus ~50
    occurrences of `.update(updates)` in browser code, mostly harmless under RLS).
12. **Missing RPC/definition drift** (8/26 repos), `exec_sql` helper RPCs in migration scripts.
13. **Auth-by-email in the client** (flip-my-era hardcoded emails, kitchen-ai `VITE_ADMIN_EMAIL`).
14. **Public-profile policies leaking money columns**: `Public profiles are viewable by everyone` with `USING (true)` on a
    `profiles` table that holds `credits_*` (AutoStudioPRO), "leaderboard" read policy on a profile table
    (levelup; later hardened with a trigger).
15. **Reservation-style credits** (reserve/capture/release/settle) look like RACE-002 violations.
16. **Two or more apps in one repo** (primeshot: webapp, admin, website; flip-my-era `api/` + Vite): the scanner must
    treat each `package.json` root separately.
17. **Non-Stripe providers** (Creem in raphael; MercadoPago in kitchen-ai; Fanvue webhooks in artificial-influence): the
    webhook rules (signature, idempotency) apply to them too; the PRD scopes to Stripe.

## 5. Top 10 real-world patterns to build fixtures from

Each pair is vulnerable + safe. Re-create synthetically (most source repos carry no license).

1. **Edge webhook with hand-rolled HMAC** (AutoStudioPRO / Lovable `verifyWebhook`): safe, but a naive PAY-001 flags it.
   Plus a vulnerable twin that only checks header presence.
2. **Webhook grant: read-modify-write credits, no dedupe, swallowed errors** (NanoBanana) vs unique-insert + 23505 +
   delete-marker (levelup) vs RPC with derived idempotency key (flip-my-era).
3. **Check-then-act dedupe** (Brandosse/sellspay) as the `confidence: medium` fixture.
4. **`SECURITY DEFINER add_credits(p_user_id, ...)` with no REVOKE** (sellspay) vs revoke-to-service_role (NanoBanana)
   vs in-body `auth.uid()` check (FAINL).
5. **Owner-scoped UPDATE policy on a table with `credits`/`plan`** vs the 4 fix styles (trigger, pinned WITH CHECK,
   USING false, zero-insert check).
6. **`CREATE POLICY "Service role can manage X" FOR ALL USING (true)` with no `TO service_role`** vs `TO service_role` vs
   `auth.role() = 'service_role'`. Include the Lovable habit of re-emitting the same policy in several migrations, and
   a later `DROP POLICY`, to test final-state replay.
7. **Edge function `verify_jwt = false` with service-role writes and no in-code auth** vs getUser + owner check; plus the
   absent-block-means-true case and the public-by-design newsletter function.
8. **Unauthenticated LLM Edge function** (ramsan `chat-assistant`) vs per-IP limited public chat (starter `support-chat`) vs
   auth + `reserve_credits` + `refund` flow (artificial-influence). Include client-chosen model (copy-whisper) vs allow-list.
9. **Client-trusted price/cost:** cart-supplied `unit_amount` (ramsan), `parseInt(planType)` credit cost (raphael),
   vs server catalog / Stripe price lookup (levelup, Brandosse).
10. **Middleware-only admin gating with a prefix matcher** (primeshot admin) with a service-role `update(body)` route outside
    the prefix; safe sibling with its own `requireAdmin`. Include a `proxy.ts` (Next 16) variant.

Honorable mentions for fixtures: browser-side `used_credits + 1` hook (lang-lab); `check-subscription` polling with no
webhook; tables with RLS deliberately off under a "service role only" comment (vesperdrop) plus an unprotected
`guest_usage` (Imago); service_role JWT literal in a `pg_cron` migration (pattern only, use a fake JWT with `role:service_role`);
committed Lovable `.env` that holds only anon-key names (must NOT fire SEC-004).

## 6. Rules whose frequency is too low to prioritize

Based on this sample (small and biased, so "low" means "not worth being in the first release"):

- **PAY-002** (raw body lost): 0/25. Keep only as a cheap check; models and docs already steer authors right.
- **PAY-007** (hardcoded/exposed webhook secret): 0/26.
- **PAY-004** (idempotencyKey on creates): fires 100% and means almost nothing; leave off by default.
- **SEC-001 generic key literals** for Stripe/LLM keys: 0 hits; integrate gitleaks rather than build. The only real
  finding class was a service_role JWT in SQL migrations (2/26): worth a tiny dedicated check.
- **SEC-002** (public-prefixed secrets): 2 repos, both in non-product files. Low until tracing into client modules works.
- **NEXT-001**: 1/12 Next repos (and that one is an archived 2024 template). Cheap; fine as a Basic rule, not a driver.
- **SUPA-003 as written** (owner policy not scoped to `auth.uid()`): ~0. Replace with NEW-SUPA-A.
- **SUPA-005 search_path**: 15% of functions but concentrated in few repos, and Lovable's scanner already pushes it.
  Value is mostly via splinter in live mode.
- **LLM-002 as written**: fires on 84% of handlers; needs a severity model before it is useful.

Highest-yield rules in this sample: SUPA-008, NEW-SUPA-A, SUPA-002 (service-role-named permissive policy), EDGE-001 +
LLM-001 (Lovable stack), PAY-003 (grant paths), RACE-001 (grant direction), PAY-006 (rare but critical), NEXT-002 (one
strong case, needs allow-lists).

## 7. New rule ideas

| ID | Rule | Evidence |
|---|---|---|
| NEW-SUPA-A | Owner-writable balance/plan/role columns (UPDATE/INSERT policy with no trigger, column revoke, or pinned WITH CHECK) | 8/19 |
| NEW-SUPA-B | Permissive policy whose name or comment says "service role" but has no `TO service_role`/role check | 5+ repos, 100+ policy statements |
| NEW-SUPA-C | RPC called from code but not defined in committed SQL (drift, unknown security posture); also "no migrations committed" | 8/26 |
| NEW-SUPA-D | Public SELECT policy (`USING (true)`, `TO anon`) on a table with money/PII columns (profiles) | AutoStudioPRO, levelup (fixed later) |
| NEW-PAY-A | Webhook returns 2xx after swallowing handler errors or runs the handler after the response (lost events) | NanoBanana, Brandosse |
| NEW-PAY-B | Webhook secret/env chosen by request data (sandbox/live switch driven by query param) | Lovable managed template selects env per request; verify exact source before shipping |
| NEW-RACE-A | Balance mutated from browser code (hook writes `used_credits`) or credit cost taken from request body; negative-amount guard missing in RPC | lang-lab, raphael; some RPCs lack `p_amount > 0` (Brandosse `deduct_credits`, `refund_credits`) |
| NEW-RACE-B | Fail-open credit check (error on balance fetch means continue) | raphael |
| NEW-AUTH-A | Client-side-only admin gating (hardcoded email compare, `VITE_ADMIN_EMAIL`) with admin data reachable via anon/RLS | flip-my-era, kitchen-ai |
| NEW-NEXT-A | Mass assignment: `.update(body)`/`.insert(body)` with a service-role client from a route handler | primeshot admin x3 |
| NEW-SEC-A | Service-role JWT or secret embedded in SQL migration (pg_cron/pg_net jobs); backup env files (`.env*.backup`, `.bak`) committed | vyralo, primeshot, vesperdrop |
| NEW-LOVABLE-A | Lovable hygiene: every function `verify_jwt = false` yet no in-code auth; `LOVABLE_API_KEY` gateway proxied by anonymous functions (free LLM proxy) | ramsan, vyralo |
| NEW-SEC-B | Unauthenticated LLM-proxy passthrough that forwards arbitrary `messages`/`model`/`system` | ramsan `chat-assistant` |

## 8. Recommended benchmark corpus

Goal: recall on seeded issues plus a false-positive triage set for the PRD's "<15% FP on 20+ public AI-generated
repos" metric. Pin each repo to a commit SHA (they change daily; several were pushed within the last week), and
record license status. Keep clones outside the project tree.

Core 14 (cover all high-yield rules; mix of true positives and tricky safe shapes):
- PromaticSolutions/lang-lab-ai: polling `check-subscription`, client-side credits, `FOR ALL USING (true)` without role.
- Dhanpat07/ramsan-ai-forge: PAY-006, unauthenticated LLM Edge functions, no webhook.
- markfulton/NanoBananaEditor (AGPL-3.0, 742 stars; license note): double-grant webhook, owner-writable credits, later revoke hardening.
- VPODS/vyralo-ui: huge Lovable corpus; service-named open policies, anonymous LLM functions, ledger idempotency done right.
- sellspay/sellspay-project: unrevoked `add_credits`, marketplace price trust, 65 views with `security_invoker`.
- ctvbld/primeshot: NEXT-002 admin prefix, mass assignment, service_role JWT in cron migration.
- Idea-To-Business/raphael-starterkit-v1 (415 stars): client-driven cost, fail-open, Creem webhooks.
- AutoStudioPRO: hand-rolled HMAC, check-then-act idempotency.
- webdev/vesperdrop: strong safe handler (23505 + advisory lock) next to RLS-off `stripe_events`, anon quota RPCs.
- rishidandu/cutagent (MIT): atomic RPC, idempotent ledger index, no RLS on auth tables, no CHECK.
- tenngoxars/Imago (MIT): RPC missing from migrations, guest usage tables without RLS.
- laeticiamng/med-mng (MIT, 224 functions): scale test, custom auth helper, 35 open policies, `search_path` misses, RPC drift.
- paulinavolunge/PitchPerfect-AI (MIT): trigger-guarded profile columns, missing rate-limit RPC, session-id idempotency.
- Brett-Adler/lovable-saas-starter: Lovable managed Stripe webhook, `.env` with only public keys (negative case), rate-limited public chat.

Safe/negative controls (expect few findings): vercel/nextjs-subscription-payments (MIT, official, but NEXT-001 fires),
kameleyon/motionmax (hardened), jleonardopl1/levelup-exams (trigger-protected columns, insert-first idempotency),
SimonAmable/artificial-influence (reservation credits, pinned WITH CHECK, allow-listed models).

Extras to widen the pool (screened but not read): kitchen-ai-companion (MercadoPago, sync `constructEvent` in Deno),
copy-whisper-forge-words (no migrations, client-chosen model, self-hosted env), AGASocial/video-generator-microsaas (v0),
Brandosse (check-then-act, fire-and-forget), product-pix, FAINL. A larger FP-triage set can be drawn by sampling more
repos from the same code-search queries (`check-subscription`, `lovable-tagger`, `deduct_credits`), which returned ~50
repos each.

Method notes for the future benchmark harness: keep the replay-based SQL parser in the loop; add a config entry for
"auth helper names"; store per-repo expected findings with a triage label (TP / FP-intended-public / FP-other).
Do not publish any finding about a named third-party repo without the owner's consent; the sample report should use
the synthetic `examples/vulnerable-lovable-saas`.

## 9. Appendix: numbers and confidence

| Measure | Value | Confidence |
|---|---|---|
| Repos / handlers / functions examined | 26 / 25 webhooks / 112 LLM handlers / 748 Edge fns | exact counts of what was grepped |
| Lovable fingerprint hit rates | see section 1 | high |
| Webhooks with signature verification | 25/25 | high |
| Webhooks without `constructEvent` | 3/25 | high |
| Idempotency shapes | section 3.1 | medium (7 handlers fully read, rest by grep) |
| Open FOR ALL/UPDATE/DELETE `USING(true)` repos | 9/24 | medium (policy replay by regex) |
| Owner-writable balance repos | 8/19 | medium (policies read; later triggers could exist in files I didn't see) |
| Credit mutators without REVOKE | ~10/19 | medium-low (regex on function names) |
| LLM unauth handlers | ~12 real of ~31 flagged by heuristic | medium (hand triage of most) |
| SECURITY DEFINER without search_path | 123/808 | medium |
| Tables without RLS | ~7/24 repos | medium-low |

What I could not do: run the PRD detectors (they do not exist yet), confirm exploitability against deployed
projects (prohibited and not attempted), cover Bolt, or estimate prevalence in private commercial repos.
