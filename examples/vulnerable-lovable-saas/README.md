# vulnerable-lovable-saas

> **WARNING: DELIBERATELY VULNERABLE. DO NOT DEPLOY.**
> This app exists only to be scanned by `vibe-sentinel`. Every issue in it is intentional. Do not run it against a real Supabase project, do not connect a real Stripe account or LLM key, and do not copy its code into a product. All keys in this directory are fake placeholders. The app makes no network calls when scanned.

A small Lovable-style SaaS: Vite, React and TypeScript on the front end, Supabase for data and auth, Deno Edge Functions for Stripe checkout, the Stripe webhook and an LLM chat route. Users buy credits and plans.

The code shapes are recreated synthetically from the patterns catalogued in `research/09-generated-code-anatomy.md` section 5. No code was copied from any repository.

## Where each issue lives

| Rule | File |
|---|---|
| SUPA-009 owner-writable `credits` and `plan` | `supabase/migrations/20260101000000_init.sql` |
| SUPA-008 credit RPC callable by anyone | `supabase/migrations/20260101000000_init.sql` |
| SUPA-005 definer function without pinned `search_path` | `supabase/migrations/20260101000000_init.sql` |
| SUPA-001 table without RLS | `supabase/migrations/20260101000000_init.sql` |
| SUPA-002 permissive "service role" policy | `supabase/migrations/20260101000000_init.sql` |
| SUPA-003 authenticated-only policy | `supabase/migrations/20260101000000_init.sql` |
| SUPA-012 public SELECT on a balance table | `supabase/migrations/20260101000000_init.sql` |
| RACE-003 balance without a CHECK | `supabase/migrations/20260101000000_init.sql` |
| RACE-005 RPC without a positive-amount guard; browser balance write | migration, `src/hooks/useCredits.ts` |
| SUPA-011 RPC missing from committed SQL | `src/hooks/useCredits.ts` |
| PAY-008 paywall only in React | `src/pages/Premium.tsx` |
| PAY-001, PAY-003, PAY-009 webhook | `supabase/functions/stripe-webhook/index.ts` |
| PAY-006 price from the request body | `supabase/functions/create-checkout/index.ts` |
| EDGE-001, EDGE-003, SUPA-007, RACE-001 | `supabase/functions/spend-credit/index.ts` |
| LLM-001, LLM-002, LLM-003 | `supabase/functions/chat/index.ts` |
| SUPA-003 (second case), AUTH-001 data side: orders readable by any signed-in user | `supabase/migrations/20260101000200_admin.sql` |
| AUTH-001 admin gate only in the browser | `src/pages/Admin.tsx` |
| AUTH-002 client-side credential comparison | `src/pages/Login.tsx` |
| PAY-005 grant from the success page (rule not implemented yet, so not detected) | `src/pages/CheckoutSuccess.tsx` |
| PAY-007 hardcoded or `VITE_` webhook secret (Tier 3, off by default) | `src/lib/billing.ts` |
| PAY-010 webhook environment chosen by a query parameter (Tier 3) | `supabase/functions/payments-webhook/index.ts` |
| SEC-001 hardcoded Stripe key | `supabase/functions/_shared/legacy-stripe.ts`, `src/lib/billing.ts`, `.env` |
| SEC-002 secret in a `VITE_` variable, SEC-004 committed secret-bearing `.env` | `.env` |
| SEC-006 service-role token in a cron migration and an env backup | `supabase/migrations/20260101000100_nightly_digest.sql`, `.env.backup` |
| NEXT-001 vulnerable Next.js version | `package.json` |
| NEXT-002 auth only in middleware, NEXT-003 mass assignment | `middleware.ts`, `app/actions.ts`, `app/api/credits/route.ts`, `app/api/profile/route.ts` |
| INPUT-001 no validation (Tier 3) | `app/api/notes/route.ts` |
| PAY-002 body parsed before verification (Tier 3), PAY-004 no idempotency key (Tier 3) | `app/api/webhook/route.ts`, `supabase/functions/create-checkout/index.ts` |
| RACE-002 deduction after the paid call (Tier 3) | `app/api/generate/route.ts` |
| LLM-004 client-chosen model (Tier 3) | `app/api/assistant/route.ts` |

The Next.js files (`middleware.ts`, `app/`, `lib/`) are a small admin console added next to the Vite app, so the Next.js rules have something to find. Tier 3 rules are off by default; the tests scan with all rules enabled. Not seeded: `DRIFT-*` (need a live database), `SUPPRESSION-001` (a tool rule), `SEC-005` (scans build output) and `RACE-004` (a fix template); see `examples/expected-findings.json`.

The machine-readable list is `examples/expected-findings.json`. The fixed counterpart is `examples/fixed-lovable-saas/`.

## Scan it

```sh
pnpm install && pnpm run build
node packages/cli/dist/index.mjs scan examples/vulnerable-lovable-saas --all-rules
```

`.env` and `.env.backup` are tracked on purpose (the repository `.gitignore` negates `examples/**/.env*`). Their values are fake: `X` padding and `FAKESIGNATURE`.
