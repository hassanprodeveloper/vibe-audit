# 07 - What people say about Lovable: issues, vendor changes, rescue market, audit practice, scanner implications

Retrieval date: 2026-12-15. Scope: Lovable only (Bolt/Cursor/v0/Replit, generated-code anatomy and billing complaints are covered by other files). Read with `03-studies-and-incidents.md` and `04-vendor-docs-and-detection-accuracy.md`; facts already in those files (CVE-2025-48757 numbers, April 2026 BOLA incident headline, June 2026 scanner blog) are only referenced, not repeated.

## 0. Evidence legend and honesty notes

- **[V]** = page was fetched and read in full or in the relevant part during this research.
- **[S]** = seen only as a search-result snippet / search-engine summary; not opened.
- **[VENDOR]** = author sells scanning, audits, rescue or migration; numbers are marketing-grade and unaudited.
- **[ANEC]** = anecdote, single case or unsourced claim.
- **[OFFICIAL]** = Lovable's own docs/blog (a claim by the platform about itself).
- Reddit blocked automated fetching ("unable to fetch from www.reddit.com"), so **no r/lovable thread was read directly**. Reddit evidence below is secondhand (one vendor compilation). Lovable Discord/community forum and X posts were not reachable; X/LinkedIn appear only as search-result stubs. Hacker News was queried through the Algolia API: Lovable-security stories there have near-zero engagement (0 comments on the Register story and the RLS comparison), so HN is a weak signal; its useful content is the "Who wants to be hired" threads (section 3).
- The Lovable changelog page is ~420k characters; only the first 100k (Oct 14 to Dec 11, 2026) was read. Earlier changelog entries (2025 to mid-2026) were **not** read; dates for those come from Lovable blog posts.
- Many "we scanned N Lovable apps" posts are from scanner vendors with selection bias and no published method. They are listed as signal for what to detect, not as prevalence statistics.

---

## 1. Recurring complaints about Lovable-generated apps

### 1.1 Missing or weak RLS on Supabase tables (dominant theme)

- Lovable's own doc: "Missing RLS policies are the most common way app data gets exposed." [V][OFFICIAL] https://docs.lovable.dev/integrations/supabase
- Independent: Matt Palmer CVE-2025-48757 (see file 03). Beyond it, scans of publicly deployed apps keep finding the same class:
  - 6 of 15 public Lovable apps loaded Supabase directly in the browser; two audited with permission leaked a profiles table (including a password hash) to logged-out visitors and a whole paid catalogue (155 study sheets, 4,872 answers) because "the paywall existed only in the front end". [V][VENDOR-ish, small n] https://dev.to/romain_durieux_f617a147f5/i-scanned-15-public-lovable-apps-40-load-their-database-in-the-browser-3c2p
  - securityscanner.dev (vendor): 34 critical findings in 476 Lovable apps found via certificate-transparency logs (7.1%), versus Bolt.host 7.3%, Replit 2.1%, YC control 0/200. Post has internal inconsistencies (headline 53 criticals vs 64 in table; "1,750+" vs ~1,369 in table; "CRIT" undefined). [V][VENDOR] https://securityscanner.dev/blog/lovable-vs-bolt-vs-replit-rls
  - Astra (pentest vendor) generated one app per platform from the same prompt; Lovable's app had 27 confirmed findings (0 critical, 5 high, 18 medium, 4 low), top high: "811 user profiles readable by any authenticated account", exposed role/admin data, MFA bypass. n=1 per platform. [V][VENDOR] https://www.getastra.com/blog/ai-security/lovable-security/
- **The "authenticated-only" policy trap:** a scan of 30 apps claims ~80% of Supabase apps had policies using `auth.role() = 'authenticated'` so "any logged-in user can read every row". [V][VENDOR, n=30, selection undescribed] https://dev.to/solobillions/i-scanned-30-lovable-apps-this-month-here-are-the-5-security-issues-i-found-in-almost-every-one-4k6j . Lovable's own doc names the same pitfall (search summary of the docs) [S] https://docs.lovable.dev/features/security
- **Inverted authorization logic** in the Feb 2026 showcase app: an RPC auth check "blocked logged-in users and let unauthenticated users through" (The Register summary); researcher Taimur Khan: "a classic logic inversion that a human security reviewer would catch in seconds." Impact: 18,697 user records; 16 vulnerabilities, 6 critical. [V] https://tollbit.theregister.com/2026/02/27/lovable_app_vulnerabilities . Lovable's CISO replied the project contained non-Lovable code and that applying scan recommendations is up to the user. (Researcher claim and Lovable claim both unverified by third parties.)

### 1.2 Secrets and keys in the browser

- Mechanism (concrete): an RLS error ("new row violates row-level security policy", "permission denied for table orders") tempts someone or an AI to swap in the service role key; it lands in `src/lib/supabase.ts` or a `VITE_` variable and ships in the bundle. [V][VENDOR] https://www.guardlayer.io/blog/lovable-supabase-service-role-key
- Claimed frequency: "about 1 in 5 apps" with a service_role key in the client bundle (n=30, vendor). [V][VENDOR] solobillions link above.
- Wiz Research (published 2025-09-18, worked with Lovable on remediation): hardcoded third-party keys (e.g. OpenAI) in client code/localStorage; Wiz fingerprinted `lovable.app` hosts and found internal tools deployed publicly with no auth. Lovable responded with "a global system prompt change treating client-side secrets as a security risk" and a Security Best Practices guide. [V] https://www.wiz.io/blog/common-security-risks-in-vibe-coded-apps
- Lovable's June 2025 "Automatic API Key Protection" says it blocks private keys being written into code (~1,200 blocked per day, Lovable's figure). [V][OFFICIAL] https://lovable.dev/blog/secure-vibe-coding

### 1.3 Authentication and authorization done on the client

- Wiz: a login that compares input to a password string bundled in JS then sets a localStorage flag. [V] (Wiz link above)
- Vibe App Scanner (vendor): admin screens hidden by React conditional rendering (`user?.role` redirect) while Supabase queries remain callable; roles on a `profiles` row without RLS so any user can PATCH their own role to admin; admin RPCs callable by anyone with a session. [V][VENDOR] https://vibeappscanner.com/security-issue/lovable-broken-authentication . I found no independent, named incident confirming role self-escalation in a Lovable app; treat as a plausible pattern, not evidence of prevalence.
- Lovable's own docs list the pitfalls: "Client-side authentication checks can be inspected, modified, or bypassed by users"; frontend auth state "only to control UI, never to enforce access". [V][OFFICIAL] https://docs.lovable.dev/tips-tricks/avoiding-security-pitfalls
- Other recurring items from the 30-app scan: no email verification; no rate limiting on auth endpoints ("none of the 30 apps"). [V][VENDOR]

### 1.4 Edge functions without caller verification

- "8 out of 9" public Lovable/Bolt/v0 apps scanned had Edge Functions with no auth; pattern: function reads `user_id` from the request body and writes with the service-role key. Small n, vendor. [V][VENDOR] https://dev.to/systagproject/your-supabase-edge-function-probably-has-no-auth-8-out-of-9-vibe-coded-apps-i-scanned-this-week-4lb1
- Lovable's own doc: "server-side execution alone does not make the operation private" and service-role code "bypasses RLS, so that code must check permissions itself". [V][OFFICIAL] avoiding-security-pitfalls link above.
- What Lovable sets for `verify_jwt` per function is **not documented** (vibe-eval states Lovable does not say; unverified default). [V][VENDOR] https://vibe-eval.com/fix/lovable-edge-function-public/ . Supabase default is `verify_jwt = true`; the anon key is itself a valid JWT, so platform JWT verification alone does not prove a user is signed in. (Supabase doc cited via that page; Supabase docs: https://supabase.com/docs/guides/functions/auth [S].)
- An unprotected Stripe webhook edge function was found "in 1 app" among scanned apps [S][ANEC] (search summary only).

### 1.5 Stripe / payments

- Lovable's doc: Stripe key stored as a backend secret `STRIPE_SECRET_KEY`; checkout is an edge function; "Webhooks are off by default. Your app checks payment and subscription status directly with Stripe." If wanted, Lovable writes the webhook function and you paste the signing secret. The doc **does not describe signature verification**. Preview with a live key makes real charges ("no separate test environment"). [V][OFFICIAL] https://docs.lovable.dev/integrations/stripe
- Lovable's Advanced security checks include a "Payments and paid features" category with no published detail. [V][OFFICIAL] https://docs.lovable.dev/features/security
- Unverified-webhook pattern (`JSON.parse(req.body)` then fulfil on `checkout.session.completed`, no `constructEvent`) is reported as a recurring finding by a vendor. [V][VENDOR] https://dev.to/jacefromhi/ive-been-scanning-production-lovable-apps-for-security-issues-the-same-5-problems-show-up-every-50gp
- Post-deploy billing/access mismatch ("payment succeeds, app shows wrong plan"), webhook fragility, preview-vs-prod env mismatch. [V][ANEC/blog] https://dev.to/kodkod_kodkod_8a54edd0d2d/what-breaks-after-you-deploy-a-lovable-app-3pg6
- I found **no** report of a specific Lovable-generated checkout function trusting a client-supplied price (searched; only generic and third-party starter-kit CVEs). So PAY-006 is justified generically, not by Lovable-specific evidence.

### 1.6 Credits / usage / loops that break working code

- Practitioner and agency blogs describe a "debugging loop of death": fix one thing, break another, original bug returns, each attempt billed; "reports" of 60+ credits on one bug (unnamed sources). [V][VENDOR/agency, unverified] https://mcstarters.com/blog/lovables-debugging-loop-of-death-explained-2026/
- Lovable's FAQ position (search summary): "Try to fix" is free; credits are charged by complexity; no refunds for messages that don't produce the intended result. [S] https://lovable.dev/faq/ai-agent/errors/wasted-credits-bugs . Credits doc says stopped Build requests are charged for work done; refund policy for failed requests is not described. [V][OFFICIAL] https://docs.lovable.dev/introduction/credits-and-usage
- Lovable docs recommend pinning stable versions and warn reverting can break DB schema (search summary). [S] https://docs.lovable.dev/tips-tricks/best-practice
- Anecdote: "By prompt twelve, I was not building anymore. I was doing damage control on damage control." [S][ANEC] https://dev.to/mateo_ruiz_6992b1fce47843/the-prompt-loop-problem-when-every-fix-breaks-something-else-4dd8
- Rate limits for end users of generated apps: none by default per scans ("none of the 30 apps"), and AI endpoints unthrottled (vendor claim of $1,000-$5,000 overnight is an unsourced estimate, discard). Lovable AI gateway usage inside deployed apps draws from the same credits (monthly AI grant of 4 credits on Free/Pro/Business). [V][OFFICIAL] credits doc above. Billing detail belongs to the other research file.

### 1.7 Tech debt, scalability, "when to leave"

- Agency/vendor claims: "architectural limits" not prompt quality; migration 2-6 weeks for a moderate app (agency estimate). [S][VENDOR] https://www.lowcode.agency/blog/when-to-stop-using-lovable , https://ventionteams.com/blog/lovable-poc-to-production
- Lovable doc on DB load: fix heaviest queries and add indexes before resizing the instance. [S] https://docs.lovable.dev/features/database-performance.md
- An auditor (CTO of Inigra, sells audits/migrations) claims a 600,000-line Lovable codebase audit found plaintext passwords with TODO comments, RLS left open "for months before a fix migration", and no tests; method undisclosed. [V][VENDOR][ANEC] https://dev.to/pawel_reszka/lovable-just-proved-everything-we-found-in-our-600k-line-audit-21kl
- No independent measurement of regression frequency or code-quality metrics for Lovable output was found.

### 1.8 Platform-side incidents (not the generated app, but they shape trust)

- 2026-02: Register/Khan showcase-app disclosure (above). Khan said his support ticket was closed without response.
- 2026-04: BOLA / public-project chat+source exposure. Lovable's own post-mortem: exposure window 2026-02-03 to 2026-04-20; "backend regressions in February 2026 re-enabled public access"; first HackerOne report 2026-02-22 closed without escalation; all new projects private by default since Nov 2025; all historically public projects made private; remixing now opt-in. [V][OFFICIAL] https://lovable.dev/blog/our-response-to-the-april-2026-incident . TNW adds researcher-sourced details (reported 2026-03-03; hardcoded Supabase credentials visible in exposed source). [V] https://thenextweb.com/news/lovable-vibe-coding-security-crisis-exposed . The hardcoded-credentials-in-source detail is a researcher claim relayed by press.

---

## 2. What Lovable changed (dated)

| Date | Change | Source |
|---|---|---|
| 2025-03 | Public project chat history/source removed from API access (per Lovable timeline) | [V][OFFICIAL] our-response-to-the-april-2026-incident |
| 2025-04-24 | "Lovable 2.0" with first Security Scan (date per researchers in file 03); critics: checked RLS existence only | file 03; https://mattpalmer.io/posts/statement-on-CVE-2025-48757/ |
| 2025-05 | Enterprise users can no longer create public projects | [V][OFFICIAL] April 2026 response |
| 2025-06-09 | Blog "Secure vibe coding": Security Scan on publish (embeds Supabase Security Advisor), AI Security Reviewer, Automatic API Key Protection. Admits "incorrect database security setups slip through" | [V][OFFICIAL] https://lovable.dev/blog/secure-vibe-coding |
| 2025-09-18 | Wiz research published; Lovable adds global system-prompt rule against client-side secrets + Security Best Practices guide | [V] Wiz link |
| 2025-09-29 | Lovable Cloud + Lovable AI launched (built-in Supabase-based backend, AI gateway) | [S] https://lovable.dev/blog/lovable-cloud |
| 2025-11 | All new projects private by default | [V][OFFICIAL] April 2026 response |
| 2026-02 (approx.) | Regression re-enables public chat/source on public projects (Lovable's account) | same |
| 2026-04-20 | Fix shipped within ~2 hours of public report; historical public projects made private; HackerOne triage restructured | same |
| 2026-05-13 | New projects default to TanStack Start (SSR) on Cloudflare Workers; server code via `createServerFn` / `*.server.ts`; server secrets moved from Supabase to Workers bindings; existing projects upgradeable in place | [V][OFFICIAL] https://lovable.dev/blog/building-apps-using-tanstack-start (published 2026-06-01); https://docs.lovable.dev/features/upgrade-to-tanstack-start |
| 2026-06-01 | Basic scan on every publish (~10-15 s), optional Deep scan (~2-4 min), opt-in auto-fix, "security memory", dependency checks per edit | [V][OFFICIAL] https://lovable.dev/blog/how-lovable-protects-your-apps-automatically |
| 2026-10-16 | Enterprise policies to block/require approval for publishing apps with personal-data findings; Action center lists public apps with critical findings | [V][OFFICIAL] changelog |
| 2026-11-12 | Publishing with unresolved critical findings prompts review; "Fix all" | [V][OFFICIAL] changelog |
| 2026-11-14 | Leaked-password (breach-database) check at sign-up/login/reset | [V][OFFICIAL] changelog |
| 2026-11-18 | "Block publishing with critical issues" extends to chat, Slack, API, MCP | [V][OFFICIAL] changelog |
| 2026-11-23 | "Run checks" button runs out-of-date checks incl. advanced, no credits | [V][OFFICIAL] changelog |
| 2026-12-02 | Security view shows which package vulnerabilities actually affect the app | [V][OFFICIAL] changelog |
| 2026-12-07 | CAPTCHA (hCaptcha/Turnstile) for sign-up/sign-in/reset on built-in backend | [V][OFFICIAL] changelog |

Current documented scan structure [V][OFFICIAL] https://docs.lovable.dev/features/security : **Automatic checks** (database security, public MCP tool access, vulnerable dependencies) before publish; **Advanced checks** read full code in seven categories (Sign-in and accounts, Access permissions, Private data, Keys and passwords, User input, App actions, Payments and paid features), on demand (scheduled = Enterprise); Wiz (SCA/SAST) and Aikido (AI pentest, billed) as connectors; auto-fix handles up to 3 automatic-check findings per request and not advanced findings; advanced checks do not run on drafts; "can't guarantee that your app is secure". The page does not name Edge Functions explicitly and gives no detail for the Payments category. No independent evaluation of the scanner's recall was found; the claim that the earlier scanner checked RLS existence only comes from researchers/vendors, and Lovable's blog says the Deep scan was added for what the Basic scan misses.

Supabase side: no Lovable-specific Supabase statement found (searched). Supabase's general changes are in file 03 (Security Retro 2025). Lovable doc advises "every table have RLS policies and verify them in the Supabase dashboard". [V][OFFICIAL]

---

## 3. What founders and agencies pay to fix ("rescue", "cleanup", "audit")

All prices are advertised asking prices from sellers, not transaction data.

- The market is visible and large in listing count: Upwork/Fiverr/Contra/Dribbble gigs titled "rescue your Lovable, Bolt or v0 app", "audited, fixed, and safe to run", "AI App Cleanup, Security & Deployment", "break-fix-break loop" rescue. [S] search results; e.g. https://www.upwork.com/services/product/development-it-your-ai-built-app-audited-fixed-and-safe-to-run-2065935425602290832 (403 on fetch), https://contra.com/s/WlkqEoRm-lovable-codebase-rescue-break-the-fix-one-break-two-loop , https://fiverr.com/avneeshdesai2/rescue-your-lovable-bolt-or-v0-app
- Hacker News monthly threads (Oct-Dec 2026) contain multiple freelancers offering "security reviews and fixes for AI-built Supabase apps" and to "take Lovable/Bolt/Replit apps to production" (Algolia hit list; comment IDs 50726381, 50719956, 50716956, 49952714, 50402481). [V via Algolia][ANEC for demand] e.g. https://news.ycombinator.com/item?id=50726381
- Published prices (Goodspeed comparison; **author's own agency is one of the 7 ranked; competitor figures copied from each agency's site, unverified**) [V][VENDOR] https://goodspeed.studio/blog/best-agencies-to-fix-a-vibe-coded-mvp :

| Seller | Entry price | Timeline |
|---|---|---|
| Afterbuild Labs | $349 triage; $11,999 "Finish My MVP" | 48 h diagnostic; 2-6 wks |
| Octeters | $500 audit; $6,000-$15,000 production pass | 48 h; 2-4 wks |
| AppStuck | $70/h, 5-h minimum ($350) | 2-5 business days |
| Milan Parmar | $750-$1,500 review; $10,000-$48,000 takeover | 3-5 days; 4-16 wks |
| DappaSol | from $14,000 | fixed quote after week-one audit |
| DesignMe | from $10,000 | ~4 wks |
| Goodspeed | no public price ("fixed price after audit") | most Lovable projects 2-4 wks |

- Search-snippet price points [S][VENDOR]: freelancer from $499 (2 weeks); $25/h; Dribbble packages $1,999 (4 weeks) and $3,999; a "certified Lovable partner" $1,000 audit; Clutch minimums $5,000+.
- Other audit price points seen: $99 audit + scanner (solobillions, [V]); Vibe Pit Crew $39 lockdown kit / $19 per month (file 03).
- **Issues rescuers list** (consistent across Goodspeed [V], rapidevelopers/others [S]): login and permissions where users see others' data; payments/webhooks "where Stripe events fail silently"; database design and access rules "that no one can explain"; missing empty/loading/error states; "fixes break other parts of the code"; hallucinated library calls; no tests. Security is named as the first thing checked.
- Goodspeed advice reflects buyer behaviour: "A $500 written audit that ends in a clear plan beats a call that ends in a bigger quote." [V][VENDOR]

Implication: a free CLI producing a written, ranked findings report maps directly to the $349-$1,500 "audit/triage" product that rescuers sell as the entry offer. That is a distribution wedge (the report as lead-in for rescuers) as well as a user value.

---

## 4. How people audit Lovable apps today, and what they say is missing

Current practice (mostly manual, prompt-driven):

1. Lovable's own flow: Security view, Basic then Deep scan, "Run checks", ask chat for a security review (costs credits, produces narrative only and "does not update scan results"). Chat prompts suggested by community/third parties: "Review all RLS policies in my Supabase database", "Review my codebase for exposed API keys or secrets". [V][OFFICIAL] security doc; [S] third-party checklists https://www.lowcode.agency/blog/lovable-security-checklist , https://dev.to/geminate_solutions_9b6035/how-to-take-a-lovable-app-to-production-the-senior-engineers-checklist-5cfn
2. Browser-side manual checks: View Source / bundle grep for `sk_`, `sk-`, `service_role`, `eyJ` (count JWTs; decode `role`), `SG.`; `curl "$SUPABASE_URL/rest/v1/$table?limit=5" -H "apikey: $ANON"` per table; send 50 rapid requests to see rate limiting; send invalid payloads directly to endpoints. [V][VENDOR] (jacefromhi, solobillions, Wiz)
3. Edge Function checks: three curl calls (no header, bogus token, valid token); `grep` for `verify_jwt`, `getUser`, `getClaims`; check deploy scripts for `--no-verify-jwt`. [V][VENDOR] vibe-eval, systagproject
4. Supabase dashboard review of the RLS column and Policies; caution that the SQL editor runs as `postgres` and bypasses RLS, so policy tests there are misleading. [S] (search summary of third-party guide)
5. Multi-account testing before launch (log in as user A and try to read user B's rows). [S]
6. Third-party black-box scanners (VibeEval, securityscanner.dev, Vibe App Scanner, GuardLayer, Astra pentest, Wiz/Aikido connectors inside Lovable). [V/S]
7. Community "mega-prompts" and checklists: a vendor compilation claims an open letter on r/lovable drew 620+ upvotes and 127 comments and that the community shared security mega-prompts. [V][VENDOR, secondhand] https://vibe-eval.com/updates/lovable-security-report-feb-2026/ (I could not verify the thread; Reddit blocked).

**What people say is missing** (explicit or implied):
- Policy correctness, not existence: Lovable's early check only confirmed RLS exists (researcher claim); third-party guides say the built-in checker does not test whether policies actually block (self-published, unverified). Lovable itself says "incorrect database security setups slip through".
- Anything that runs **in CI / on the GitHub repo**: Lovable's checks do not run in the user's pipeline; Lovable "doesn't deploy changed Edge Functions or run new migration files when commits sync", so repo state can diverge from the deployed DB. [V][OFFICIAL] git-sync doc.
- No dedicated payment-integrity checking: the doc names the "Payments and paid features" category but gives no detail; no webhook-signature or entitlement-race coverage is documented.
- Deterministic, explainable output: the chat review is a non-deterministic narrative; Khan's point that "a basic security scan of showcased applications would have caught every critical finding."
- Dismissal/triage: Lovable's "security memory" suggests users frequently ignore findings (the ~20% metric is Lovable's own internal test).

---

## 5. Concrete detectable code patterns (static scanner angle)

Each pattern is as reported by a source; confidence about presence in Lovable output comes from the source quality shown. Rule IDs: existing PRD IDs where they fit, `NEW:` where not.

| # | Pattern (quote/paraphrase) | Where | Proposed rule | Evidence |
|---|---|---|---|---|
| P1 | `CREATE TABLE ... ` with no `ENABLE ROW LEVEL SECURITY`; or RLS enabled with zero policies | `supabase/migrations/*.sql` | SUPA-001 | Lovable doc, Palmer, many vendors |
| P2 | `USING (true)` / `WITH CHECK (true)` policies | migrations | SUPA-002 | guardlayer, Wiz-style guidance |
| P3 | Policy `USING (auth.role() = 'authenticated')` (or `auth.uid() IS NOT NULL`) with no `auth.uid() = user_id` on a table having `user_id`/`owner_id` | migrations | SUPA-003 (refine: add this as the named variant) | solobillions ~80% (vendor, n=30); Astra "811 profiles" |
| P4 | Role stored as a column on `profiles` and writable by the owner (UPDATE policy lets user set own `role`) | migrations | **NEW SUPA-009** privilege-escalation via self-writable role column | Vibe App Scanner (vendor, no named incident) |
| P5 | Admin check only in React (`user?.role === 'admin'` + redirect) with admin tables/RPCs not guarded by policy or `has_role()` | `src/**` + migrations | **NEW AUTH-001** (heuristic, medium confidence) | Vibe App Scanner; Lovable doc |
| P6 | `SUPABASE_SERVICE_ROLE_KEY`, `service_role`, `sb_secret_`, or JWT with `"role":"service_role"` under `src/` or in `.env`/`VITE_*` | client source | SEC-002 / SEC-001 (add: decode JWT role) | guardlayer, solobillions |
| P7 | `VITE_` variable whose name or value suggests third-party secret (`VITE_OPENAI_API_KEY`, `VITE_STRIPE_SECRET_KEY`, `sk-`, `SG.`) | `.env`, `src/**` | SEC-002 | solobillions; Lovable secrets doc (rejects `VITE_` names in Secrets, so they must come from `.env`) |
| P8 | Client-side password/secret comparison + localStorage auth flag (`localStorage.setItem("auth", ...)`) | `src/**` | **NEW AUTH-002** | Wiz (named code pattern) |
| P9 | Edge Function reads `user_id`/`userId` from request body and uses a service-role client with no `auth.getUser()`/`getClaims()` | `supabase/functions/**/index.ts` (and TanStack `*.server.ts`/`createServerFn`) | SUPA-007 + **NEW EDGE-003** "handler never verifies the caller" | systagproject (8/9, vendor) |
| P10 | `config.toml` `verify_jwt = false` (or deploy flag `--no-verify-jwt`) without in-handler `getUser` or Stripe signature check | `supabase/config.toml` | EDGE-001 (confirmed in PRD) | Supabase docs via vibe-eval |
| P11 | Stripe webhook handler: `JSON.parse(req.body)` / `req.json()` then fulfil on `checkout.session.completed`; no `constructEventAsync` | edge function | PAY-001 / PAY-002 / EDGE-002 | jacefromhi (vendor); Lovable doc silent on verification |
| P12 | Webhook fulfilment with no idempotency and no `event.id` store | edge function | PAY-003 | generic |
| P13 | Entitlement/paywall enforced only in React (`if (!user.isPaid) return <Paywall/>`) while the paid data is readable via the Supabase client | `src/**` + migrations | **NEW PAY-008** "paywall enforced client-side only" (paid table has no entitlement-aware policy) | romain_durieux (n=2 audited apps, vendor-ish) |
| P14 | `supabase.functions.invoke('chat'|'generate'...)` target function calls an LLM provider or Lovable AI gateway with no per-user limit | edge function | LLM-001/002/003 | scans (no rate limiting, vendor) |
| P15 | Hardcoded Supabase URL + anon key in `src/integrations/supabase/client.ts`; fine, but flag any non-anon JWT there | client.ts | SEC-003 w/ JWT role decode (avoid false positive) | Mintlify one-project note [S]; Lovable secrets doc says `VITE_SUPABASE_PUBLISHABLE_KEY` "safe to be public" |
| P16 | `SECURITY DEFINER` RPCs lacking `auth.uid()` checks, callable by `anon` (admin-panel RPCs) | migrations | SUPA-005 / SUPA-008 | Vibe App Scanner; Register inverted-auth RPC |
| P17 | Inverted authorization condition inside an RPC/policy (`IF auth.uid() IS NOT NULL THEN RAISE ... `) | migrations | **NEW SUPA-010** (very hard to detect statically; only as an AI-assisted/optional check) | The Register/Khan (n=1) |
| P18 | Server-side validation absent: handler writes request JSON straight to DB (no zod/schema parse) | edge function | **NEW INPUT-001** (low severity, noisy) | jacefromhi (vendor) |
| P19 | Missing indexes on FK / filter columns; N+1 | migrations | out of scope for v1 (note only) | Lovable doc on DB performance [S] |
| P20 | Public/internal app with no auth route guard at all | `src/**` | out of scope (needs runtime) | Wiz (fingerprints deployed hosts) |

---

## 6. Lovable technical stack facts that affect scanner design

All [V][OFFICIAL] unless marked.

- **Two generations exist; scanner must support both.**
  - Legacy default: React + Vite + TypeScript + Tailwind + shadcn/ui + Radix; static SPA; backend logic in separate Supabase Edge Functions (Deno) with their own URLs. Lovable FAQ: defaults to Vite not Next.js [S] https://lovable.dev/faq/capabilities/tech-stack/lovable-nextjs-support
  - Since **2026-05-13**: new projects use **TanStack Start** (SSR) on **Cloudflare Workers**; backend logic may live in `createServerFn` / `*.server.ts` next to components; non-prefixed env vars are server-only, `VITE_` is public; server secrets are Workers bindings (no longer in Supabase). Supabase still provides DB/auth/storage/realtime. https://lovable.dev/blog/building-apps-using-tanstack-start
  - Webhooks/cron endpoints called by outside services "keep their web address and stay where [they] run today" after the in-place upgrade (upgrade doc), so a project can contain **both** `supabase/functions/**` and TanStack server functions.
- **Supabase integration** (docs.lovable.dev/integrations/supabase): Lovable writes SQL, shows it, waits for approval, saves under `supabase/migrations/`, regenerates TS types; edge functions written and deployed by Lovable; secrets stored in the Supabase project and "never appear in your app's code or repository". The doc does not cover client file location, `config.toml`, or JWT verification.
- **Built-in backend ("Lovable Cloud")** is Supabase-based [S]; there is no one-click migration from Cloud to own Supabase [S]. Git sync docs list `drizzle/migrations/` as well as `supabase/migrations/` as migration locations, so scanner should read both.
- **Git sync** [V] https://docs.lovable.dev/integrations/git-sync-overview: two-way, one synced branch ("usually main"); export only (cannot import an existing repo); Lovable never publishes on sync; **synced commits do not deploy edge functions or run new migrations**; diverged state pushes to `lovable-sync` branch; compares last 50 commits; do not force-push. Implication: CI scan on the synced branch sees what Lovable wrote, but deployed DB may differ; live-DB mode (`--db-url`) is needed to catch drift.
- **Secrets** [V] https://docs.lovable.dev/features/secrets : write-only, encrypted, injected into Edge Functions at runtime; max 100 per project; names beginning `SUPABASE_` or `LOVABLE_` are reserved/auto-managed (service role key is auto-provided to functions); `VITE_*` belongs in `.env`, which **must stay committed** ("Don't add `.env` to `.gitignore`"). **Scanner implication: SEC-004 (".env committed") must NOT fire on an `.env` containing only `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, project id.** Only flag `.env` values that decode as secret.
- **Stripe integration** [V]: keys `rk_`/`sk_` (restricted or secret, test or live), validated before save, stored as backend secret `STRIPE_SECRET_KEY`; checkout is an edge function; webhooks off by default and written on request; signing secret provided as a secret; Lovable has no separate test environment in preview.
- **Fingerprints**: `lovable-tagger` (file 04), `src/integrations/supabase/client.ts` + `types.ts` (file 04, still labelled unverified; one search result describes `client.ts` as holding Supabase URL/keys [S]), `supabase/config.toml` described by a third-party guide as Lovable-managed [S]. `.lovable/` remains unverified.
- **Lovable's own scanner scope** (so the CLI can position as complementary): automatic checks = DB security/public MCP tools/dependencies; advanced = seven categories above; cannot run on drafts; auto-fix limited. Nothing documented about cross-file webhook/race logic.
- **Dependency/supply chain**: Lovable already runs dependency audits on commits; do not duplicate SCA.

---

## 7. Top 10 pain points, ranked (frequency x severity)

"Sources" = independent write-ups/pages in this file mentioning the point (counts are of distinct URLs cited above, not of independent studies; many are vendors, flagged). Official-doc acknowledgments counted separately.

| Rank | Pain point | Severity | Sources (vendor / independent / official) | Evidence quality |
|---|---|---|---|---|
| 1 | Missing/weak RLS on Supabase tables, incl. `authenticated`-only and `USING (true)` policies | Critical | 8 vendor/blogs (jacefromhi, solobillions, romain, securityscanner.dev, Astra, guardlayer, VibeEval, vibeappscanner) / 2 independent (Palmer CVE, Register-Khan) / 3 official (integration doc, security doc, secure-vibe-coding) | Strongest: CVE plus multiple scans, though prevalence numbers are vendor-grade |
| 2 | Service-role or third-party secret keys reaching the client bundle (`VITE_`, `src/`) | Critical | 4 vendor / 1 independent-ish (Wiz) / 3 official (pitfalls doc, secrets doc, key-protection blog) | Strong qualitatively; "1 in 5" is vendor n=30 |
| 3 | Authorization only in the UI (client-side admin gating, role on profiles, client password check, paywall client-side) | High | 3 vendor / 1 independent (Wiz) / 1 official | Moderate; role self-escalation lacks a named incident |
| 4 | Edge Functions callable without caller verification (service-role + body `user_id`; `verify_jwt` unclear) | High | 3 vendor / 0 independent / 1 official | Moderate; small-n vendor scans; Lovable default for `verify_jwt` undocumented |
| 5 | Platform scanner/self-check trust gap: checks presence not correctness; "no issues" is not assurance | High | 3 vendor / 1 independent (Palmer) / 3 official admissions | Moderate-strong on admissions |
| 6 | Fix-one-break-another loops and credit burn | Medium (cost/time) | 2 agency blogs / 0 independent / 2 official FAQ stubs (search-snippet) | Weak: anecdotal, no measurement |
| 7 | Payments: webhook verification absent/optional, billing-vs-access drift, live key in preview | High (when present) | 2 vendor / 0 independent / 1 official (silent on verification) | Weak-moderate; no Lovable-specific checkout-price incident found |
| 8 | No rate limiting on auth and AI endpoints | Medium-High | 3 vendor / 0 / 0 | Weak (vendor only) |
| 9 | Platform-side trust incidents (inverted RPC auth, BOLA, public-by-default exposure, slow disclosure handling) | Critical for affected | 0 vendor-only / 5 independent-press (Register x2, TNW, FastCompany [S], Sifted [S]) / 1 official post-mortem | Strong that it happened; relevance to a generated-app scanner is indirect |
| 10 | Tech debt/scalability/no tests; need for rescue ($349-$48,000 asking prices) | Medium | 5+ vendor/agency / 0 / 1 official (DB performance doc) | Weak as evidence, strong as market signal |

---

## 8. Concrete PRD refinements

1. **Stack positioning (PRD sec. 1/6):** make "Lovable-style Vite SPA + Supabase (Deno Edge Functions)" a first-class target, and add the **TanStack Start on Workers** variant (since 2026-05-13). Detect by `@tanstack/react-start`, `createServerFn`, `*.server.ts`, `wrangler` config, plus `supabase/` dir. Treat both layouts (and mixed) as one project profile `lovable`.
2. **SEC-004 false-positive guard:** exempt `.env` containing only `VITE_SUPABASE_URL` / publishable key (Lovable requires it committed). Decode any JWT-shaped value and flag only `service_role`. Same logic for hardcoded `client.ts` keys.
3. **SUPA-003:** add an explicit named variant "policy only checks authenticated (`auth.role()='authenticated'` or `auth.uid() IS NOT NULL`) on a table with an owner column" - the most-cited concrete miss of the platform scanner. Severity High, confidence High on migrations.
4. **EDGE-001 broaden into three rules:** (a) `verify_jwt=false` with no signature/shared-secret check; (b) NEW **EDGE-003** handler uses service-role client and never calls `auth.getUser()/getClaims()`; (c) `user_id` taken from body (SUPA-007). Remember the anon key is a valid JWT, so `verify_jwt=true` alone is not proof of a signed-in user - say so in the finding text.
5. **PAY rules for Edge Functions:** Lovable's Stripe doc does not describe signature verification and webhooks are opt-in, so PAY-001/002 must scan `supabase/functions/**` and be written for Deno (`constructEventAsync`, `req.text()`). Add a **checkout-without-webhook** note: Lovable's default is "check status directly with Stripe", so PAY-005 must not flag that design as missing a webhook.
6. **New rules to add to catalog:** SUPA-009 (self-writable role column), AUTH-001 (client-only admin gating, medium confidence), AUTH-002 (client-side credential comparison / localStorage auth flag), PAY-008 (paywall enforced only in the client), INPUT-001 (low; no server-side validation). Mark P17 (inverted logic) as non-goal for static analysis.
7. **Drift check as differentiator:** because git sync "doesn't deploy changed Edge Functions or run new migration files", ship `--db-url` drift detection (migrations vs live policies) as a headline Lovable feature, not an advanced option.
8. **Messaging:** position as "the CI check Lovable's scan can't be": deterministic, repo-level, covers payments/edge functions, fails the build. Cite Lovable's own admissions ("can't guarantee"; Basic scan not covering code-level logic) rather than disparaging, and avoid claiming Lovable's scanner only checks existence (that is a researcher claim; Lovable's blog now describes policy-gap detection).
9. **Report as audit artifact:** rescuers sell $349-$1,500 audits; add a `--format markdown` "audit report" template with severity, repro curl (anon-key probe, 3-call edge test), and fix SQL, so agencies and founders can hand it over. This doubles as distribution.
10. **Evidence discipline for README/marketing:** do not quote the "170/1,645", "1 in 5", "80%" or "7.1%" figures without their provenance; prevalence stats in this niche are mostly vendor-grade. Safest citations: Lovable's own docs, the CVE, The Register/TNW reporting, Wiz.
11. **Test fixtures:** build fixtures directly from P1-P16; for P3 and P9 include a "safe" variant (`auth.uid() = user_id`; `getUser` then use `user.id`).
12. **Open items to verify against real exported repos before shipping:** default `verify_jwt` in Lovable-generated `config.toml`; whether the generated Stripe webhook uses `constructEventAsync`; contents of `client.ts` on TanStack Start projects; whether `.lovable/` exists. These are the highest-value empirical checks and none is answered by public docs.

## 9. Source index (primary URLs)

Lovable official: https://docs.lovable.dev/features/security ; https://docs.lovable.dev/tips-tricks/avoiding-security-pitfalls ; https://docs.lovable.dev/integrations/stripe ; https://docs.lovable.dev/integrations/supabase ; https://docs.lovable.dev/features/secrets ; https://docs.lovable.dev/integrations/git-sync-overview ; https://docs.lovable.dev/introduction/credits-and-usage ; https://docs.lovable.dev/features/upgrade-to-tanstack-start ; https://docs.lovable.dev/changelog ; https://lovable.dev/blog/secure-vibe-coding ; https://lovable.dev/blog/how-lovable-protects-your-apps-automatically ; https://lovable.dev/blog/our-response-to-the-april-2026-incident ; https://lovable.dev/blog/building-apps-using-tanstack-start.
Press/researchers: https://tollbit.theregister.com/2026/02/27/lovable_app_vulnerabilities ; https://thenextweb.com/news/lovable-vibe-coding-security-crisis-exposed ; https://www.wiz.io/blog/common-security-risks-in-vibe-coded-apps ; https://mattpalmer.io/posts/statement-on-CVE-2025-48757/.
Vendor/community: dev.to posts (jacefromhi, solobillions, romain_durieux, systagproject, pawel_reszka, kodkod), https://www.getastra.com/blog/ai-security/lovable-security/ , https://securityscanner.dev/blog/lovable-vs-bolt-vs-replit-rls , https://www.guardlayer.io/blog/lovable-supabase-service-role-key , https://vibe-eval.com/fix/lovable-edge-function-public/ , https://vibe-eval.com/updates/lovable-security-report-feb-2026/ , https://vibeappscanner.com/security-issue/lovable-broken-authentication , https://goodspeed.studio/blog/best-agencies-to-fix-a-vibe-coded-mvp , https://mcstarters.com/blog/lovables-debugging-loop-of-death-explained-2026/ .
