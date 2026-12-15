# Gap Analysis and PRD Implications

Synthesis of files 02–05 and `RESEARCH.md` (retrieved 2026-12-15). Built from the agents' reported findings; each fact's citation lives in the source file. Items marked *(unverified)* are unverified in those files.

## 1. Bottom line

1. **The space is not empty.** `buildwithdesi/vibeaudit` (MIT, 4 stars, last push 2026-11-24) claims 107 rules covering RLS, `service_role` in client code, Stripe webhook verification, a generic race rule and AI-cost caps. It has no SARIF output and no published Action. Detection method unverified.
2. **Commodity layers should be reused, not rebuilt:** secret scanning (gitleaks / trufflehog / GitHub secret scanning) and live-DB RLS lints (Supabase splinter).
3. **The defensible gap is billing integrity and credit abuse:** no OSS static tool found for webhook raw-body ordering, `event.id` idempotency, client-controlled price, SQL balance races, or deduction ordering.
4. **Evidence is strong for RLS and secrets, absent for billing.** CVE-2025-48757 (170 of 1,645 sampled Lovable projects; Lovable disputes it), Moltbook (Wiz). No verified public incident for webhook forgery, credit races or unauthenticated LLM routes, so these must be pitched as risk classes, not proven incidents.
5. **Several PRD rules were wrong or overrated** (section 4).
6. **Lovable apps are Vite + Supabase Edge Functions (Deno), not Next.js.** Scope must change or the tool misses its target apps.
7. **BeevR and Triple Minds are paid audit services**, not open-source scanners. The brief's "mirrors BeevR's open-source tooling" premise doesn't hold. Position against the services as "automate the first pass", not as a clone.
8. **Name risk:** npm `vibe-audit` is taken; `vibe-audit-cli` was unpublished 2026-06-15 (reclaimability unverified).

## 2. Coverage matrix: PRD rules vs existing OSS

Legend: ● well covered · ◐ partial · ○ not found

| Rule | Existing coverage | Notes |
|---|---|---|
| SUPA-001 RLS off | ● Supabase splinter (live DB); ◐ 3 tiny community migration linters; ◐ vibeaudit | Static migration linting is weak. Grants now matter too |
| SUPA-002 permissive policy | ◐ splinter (some lints) | Deny-all is INFO, not Critical |
| SUPA-003 not scoped to `auth.uid()` | ○ | Differentiator, but needs column/semantic analysis |
| SUPA-004 service_role in client | ◐ gitleaks/GitHub (literal keys); ◐ vibeaudit | Tracing into client modules not found |
| SUPA-005 SECURITY DEFINER | ● splinter | Reuse |
| SUPA-006 storage | ◐ | Low priority |
| SUPA-007 trusts client `user_id` | ○ | Differentiator |
| SEC-001/003/004 secrets | ● gitleaks, trufflehog, GitHub | Wrap or integrate; don't rebuild |
| SEC-002 secret into client module | ○ | Redefine, see section 4 |
| SEC-005 secrets in build output | ◐ any secret scanner on `dist/` | Document, don't build |
| PAY-001 no signature check | ◐ react.doctor single-file heuristic; ◐ vibeaudit | Weakly covered |
| PAY-002 body parsed before verify | ○ | Differentiator |
| PAY-003 no event idempotency | ○ | Differentiator |
| PAY-004 outbound idempotencyKey | ○ | Low value, see section 4 |
| PAY-005 success-URL fulfillment | ○ | Drop or reframe, see section 4 |
| PAY-006 client-controlled amount | ○ | Differentiator, high value |
| RACE-001 read-then-write balance | ○ (vibeaudit generic race rule, unverified) | Differentiator, high false-positive risk |
| RACE-002 deduct after LLM call | ○ | Differentiator |
| RACE-003 no `CHECK (balance >= 0)` | ○ | Easy, reliable SQL rule |
| LLM-001 unauthenticated LLM route | ◐ generic auth rules | Moderate |
| LLM-002 no rate limit | ◐ CodeQL generic rate-limit query | Not LLM- or Next-aware |
| LLM-003 no spend cap | ◐ Semgrep `max_tokens` rules | Redefine, see section 4 |
| LLM-004 client-controlled model/params | ○ | Differentiator |

Tools on the wrong axis: garak and promptfoo test model behavior, not route limits or spend caps.

## 3. Real differentiators

1. **Billing-integrity ruleset for Stripe + credits** (PAY-002/003/006, RACE-001/002/003). Nobody found covers it, and it maps to your $1M+ payment-flow background.
2. **Static migration analysis for Supabase** that understands RLS, policies, grants, views and SECURITY DEFINER together, working without a live DB.
3. **Vibe-builder aware scope:** Edge Functions, `verify_jwt` in `supabase/config.toml`, Vite `VITE_` exposure, `lovable-tagger` / `.bolt/prompt` fingerprints.
4. **Engineering finish competitors lack:** SARIF, a real GitHub Action, baselines, and a client-ready Markdown report with before/after.
5. **The sales artifact:** a reproducible two-account IDOR walkthrough and fix set. This is the part the OSS scanners don't ship.

## 4. PRD corrections (from vendor-doc verification)

| Item | Correction |
|---|---|
| SUPA-002 | Enabled-but-no-policy is deny-all, INFO in Supabase's lint. Critical only for `USING (true)` / anon writes |
| SUPA-001 | Parse GRANT/REVOKE; Supabase stops auto-granting new `public` tables on existing projects from 2026-10-30 |
| SEC-002 | Non-public env vars are replaced with empty strings in client bundles. Real leaks are hardcoded literals, `NEXT_PUBLIC_`/`VITE_` secrets and secrets passed as RSC props |
| SEC-001 | Add `sk_org_live_` (Stripe) and `sb_secret_` (Supabase) key formats |
| LLM-003 | `max_tokens` doesn't affect Anthropic rate limits; OpenAI deprecated it for `max_completion_tokens`. Unbounded input size is the more common abuse. Detect missing quota or budget checks, not just `max_tokens` |
| PAY-004 | Stripe SDK retries safely; only POST honors idempotency keys. Downgrade to Low |
| PAY-005 | Webhook plus success page is Stripe's recommended design. Flag only when the success page grants entitlement without webhook confirmation |
| Next.js | Middleware is now `proxy.ts` (v16); matchers don't cover Server Actions. Add a CVE-2025-29927 version check (patched in 15.2.3, 14.2.25, 13.5.9, 12.3.5) |
| Stack | Node 20 is gone from GitHub Actions; target Node 22+ |
| Engine | ts-morph with symbol resolution took about 6 s on 2,000 files and resolved only 54% of callees without installed deps. The PRD's 30 s budget holds, but data-flow must degrade gracefully to `confidence: low` |

## 5. Architecture changes (from file 05)

- Custom engine on **ts-morph behind a facts interface** (swappable; TypeScript 7 has no JS compiler API and ts-morph bundles TS 6.0.2). Don't build on Semgrep (rules license, single-function taint in CE, no npm package); keep it as an optional companion.
- **libpg-query (WASM)** for SQL. Vendor **splinter** SQL for live introspection in a read-only transaction.
- **Rules as TS functions with plain-data metadata**, tested with `ruleid:`/`ok:` fixture annotations.
- Replace **tsup with tsdown**; **composite GitHub Action** first.
- **Secrets:** integrate gitleaks output or ship a small Stripe/Supabase-specific rule set; skip generic detection.

## 6. Authority to cite in the README

From file 02: OWASP Top 10 2025 A01 Broken Access Control (still #1), API Top 10 2023 API1 BOLA, API4, API6; LLM Top 10 2025 unbounded consumption; CWE Top 25 2025 (CWE-862 #4, 863 #17, 639 #24, 770 #25); NIST SP 800-228-upd1 (the original was withdrawn 2026-03-13). The rule-to-CWE/control mappings are judgment, not an official crosswalk. From file 03: CVE-2025-48757 (note Lovable disputes it), Moltbook/Wiz, Veracode and GitGuardian (both vendor research, label them so).

## 7. Open risks

- Competitor `vibeaudit` may be better than its star count suggests. **Action:** clone it and run it on the fixtures before locking scope.
- Race and idempotency static detection will have false positives. Ship as `confidence: medium/low` and pair with the opt-in dynamic harness.
- Several URLs in file 05 were seen only as search snippets. Spot-check before citing.
- Open items from files 02–03: the OWASP 2025 text may not be final; BeevR is unverifiable; the Triple Minds $499 price is self-reported.

## 8. Decisions needed before replanning

1. **Positioning:** (a) "billing-and-credit integrity scanner for AI-built SaaS", reusing splinter and gitleaks for the commodity layers (recommended), or (b) a general all-in-one vibe-code scanner competing with `vibeaudit` head-on.
2. **Name:** `vibe-audit` is taken. Pick a new name and check npm and GitHub before building.
3. **Scope:** include Vite + Edge Functions (Lovable) in v1, or Next.js only?
4. **Dynamic harness:** keep in v1, or defer until the static rules are trusted?
