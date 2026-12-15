# vulnerable-lovable-saas

> **WARNING: DELIBERATELY VULNERABLE. DO NOT DEPLOY.**
> This app exists only to be scanned by `vibe-audit`. Every issue in it is intentional. Do not run it against a real Supabase project, do not connect a real Stripe account or LLM key, and do not copy its code into a product. All keys in this directory are fake placeholders. The app makes no network calls when scanned.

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
| PAY-005 grant from the success page (rule not implemented yet) | `src/pages/CheckoutSuccess.tsx` |
| AUTH-001 admin gate only in the browser (rule not implemented yet) | `src/pages/Admin.tsx` |
| SEC-002, SEC-004 secret in a `VITE_` variable in a committed `.env` (rules not implemented yet) | `.env` |

The machine-readable list is `examples/expected-findings.json`. The fixed counterpart is `examples/fixed-lovable-saas/`.

## Scan it

```sh
pnpm install && pnpm run build
node packages/cli/dist/index.mjs scan examples/vulnerable-lovable-saas
```

`.env` is force-added to git on purpose, because the repository `.gitignore` ignores `.env` files. Its values are fake placeholders.
