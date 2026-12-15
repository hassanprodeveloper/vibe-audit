# fixed-lovable-saas

The same app as `examples/vulnerable-lovable-saas` with every seeded issue fixed. Scanning it with `vibe-sentinel --all-rules` reports nothing at medium or above. One documented residual remains: a low-severity PAY-010 note (Tier 3), because the managed-style `payments-webhook` still picks its signing secret from a `?env=` parameter; sandbox events never grant and the environment is stored with the grant.

This is an example for the scanner, not a certified-secure application: a clean static scan does not prove the absence of vulnerabilities, and nothing here was tested against a live Supabase or Stripe environment. All keys are placeholders. Do not deploy it unreviewed.

| Issue | Fix |
|---|---|
| SUPA-009 | Table-level `REVOKE UPDATE`, column-level `GRANT UPDATE (display_name)`, and a guard trigger. `user_credits` is read-only for users |
| SUPA-008, SUPA-005, RACE-005 | `REVOKE EXECUTE ... FROM public, anon, authenticated`, `GRANT` to `service_role`, `set search_path = ''`, `p_amount > 0` guard |
| RACE-003 | `CHECK (balance >= 0)` constraints |
| RACE-001 | Atomic `deduct_credits` RPC (`UPDATE ... WHERE credits_balance >= p_amount`) |
| SUPA-001, SUPA-002, SUPA-003, SUPA-012 | RLS enabled, permissive policies dropped, policies scoped to `auth.uid()` |
| SUPA-011 | `get_balance_summary` is defined in a committed migration |
| PAY-001, PAY-003, PAY-009 | `constructEventAsync` over the raw body, `stripe_events` primary-key dedupe, awaited handler with a 500 on failure |
| PAY-006 | Server-side catalog; the client sends only a package id |
| PAY-008 | RLS policy on `premium_reports` requires an active row in `subscriptions` |
| EDGE-001, EDGE-003, SUPA-007 | `auth.getUser()` in code; `user.id` instead of an id from the body |
| LLM-001, LLM-002, LLM-003 | Auth, a shared-store rate limit, input bounds, credit reservation, server-chosen model |
| PAY-005 | The success page only displays state; the webhook grants |
| AUTH-002 | Supabase Auth sign-in and session check, not a localStorage flag |
| SEC-001, SEC-004, SEC-006, PAY-007 | No hardcoded or committed secrets; the cron job reads its token from Vault |
| NEXT-001, NEXT-002, NEXT-003, INPUT-001, PAY-002, PAY-004 | Next.js 15.3.0, per-handler auth, field allow-lists and validation, raw-body verification, idempotency key |
| RACE-002, LLM-004 | Reserve credits before the paid call and refund on failure; model and token limit chosen on the server |
| PAY-010 | Only the live endpoint grants, and the environment is stored |
| AUTH-001 | `admin_summary()` checks `user_roles` in the database |
| SEC-002, SEC-004 | No committed `.env`; only `.env.example` with public values |

The fixes are in `supabase/migrations/20260102000000_security_fixes.sql` (applied on top of the original migration, as a real remediation would be), the Edge Functions and `src/`.
