# 10 - Billing, Credit and API-Cost Abuse: Is It a Real, Discussed Problem?

Retrieval date: 2026-12-15. Purpose: stress-test the gap flagged in `03-studies-and-incidents.md` (no verified incidents for Stripe webhook forgery, credit races, unauthenticated LLM routes) against PRD v0.2 sections 2 and 7.

Conventions
- **[V]** = page was fetched and read in this session. **[S]** = search-result snippet or secondary summary only; not confirmed on the page. **[U]** = not found.
- **Anecdote** = one person's account, unverified. **Evidence** = CVE/advisory, vendor-neutral primary doc, peer-reviewed or reproducible research, or a disclosed bounty report.
- **(vendor)** = author sells a scanner, audit or fraud product. Quotes are under 25 words and attributed.
- "Vibe-coded" status is rarely proven in any source below; each entry says whether it is.

---

## 0. Bottom line

1. The earlier "no incidents" finding was **too pessimistic for LLM-cost abuse and too optimistic for the other two classes**. There are now sourced, named, large-dollar incidents for leaked or unrestricted keys (Gemini, Stripe secret key, METR), but they are mostly **key exposure**, not the "unauthenticated route that proxies to an LLM" shape the PRD scans for.
2. **Stripe webhook forgery:** real CVEs exist in 2026 in n8n, WooCommerce and an LLM gateway (all "secret empty or signature never checked"). No first-hand report found of a vibe-coded app losing money to a forged webhook. Class evidence strong, incident evidence for the PRD's audience absent.
3. **Credit/coupon races:** exploitability is well proven (Stripe's own bounty, nopCommerce CVE, PortSwigger research), with real damage figures. No incident found in an AI-built app.
4. **Free-tier abuse and paywall bypass:** one named vibe-coded case (EnrichLead, March 2025) plus vendor statistics. Thin and vendor-heavy.
5. Several PRD assumptions need softening (section 6).

---

## 1. First-hand founder / developer reports (anecdote tier unless marked)

### 1.1 Leaked, unrestricted or abused LLM/cloud keys

| # | Incident | Amount | Vibe-coded? | Source quality |
|---|---|---|---|---|
| A | Three-person Mexico-based startup, Google Cloud API key used for Gemini 3 Pro, Feb 11-12 2026 | $82,314.44 vs ~$180/month normal | Not stated | Reddit post by developer, reported by The Register and Heise [V Register] |
| B | Developer "zanbezi", Firebase AI Logic enabled on existing project, April 2026 | EUR 54,000+ | Not stated | Google AI forum thread [V] |
| C | Other posters in thread B | $13,000; $67,000 in 19 h; $6,486.81 | Not stated | Same thread [V] (self-reported) |
| D | METR (AI research nonprofit), LLM API key stolen March 2026, used ~3 weeks | ~$600,000 of free credits | ITPro says a "vibe-coded app" with a fail-open auth flaw ran on the exposed EC2 instance [V ITPro] | METR security update, secondary coverage |
| E | Anton Karbanovich (Glossa.live), Stripe `sk_live_` key in frontend JS built with Claude Code, Feb 2026 | ~$87,500 fraudulent charges (175 x $500); reversed by Stripe, ~$2,500 net loss | Yes, by his own account | His LinkedIn post, via Awesome Agents article [V] |
| F | EnrichLead (Leo Acevedo), "zero hand-written code" SaaS, shut down March 2025 | Not quantified; "API usage maxed out" | Yes (self-declared) | Vibe Graveyard summary of Indie Hackers, The New Stack, Kaspersky [V]; primary posts not read |

Details and caveats
- **A (Gemini $82k).** Register [V]: key was an "AIza" key designed as a project identifier; once the Gemini API was enabled on the same project it became a billable credential. A Google support rep reportedly cited the shared responsibility model; a Google spokesperson said it had added measures to detect leaked keys. Sources: https://www.theregister.com/2026/03/03/gemini_api_key_82314_dollar_charge/ and https://heise.de/-11199651 [S]. Unrelated to Lovable/Supabase; shows the economics only.
- **B (EUR 54k).** https://discuss.ai.google.dev/t/unexpected-54k-billing-spike-in-13-hours-firebase-browser-key-without-api-restrictions-used-for-gemini-requests/140262 [V]. Poster says traffic "was not correlated with our actual users and appeared to be automated." An EUR 80 budget alert and an anomaly alert both fired hours late (about EUR 28,000 already spent); a billing adjustment was "ultimately denied". A Google staffer replied that you should "generally avoid putting a key in client side code" and listed upcoming spend-cap changes. **Key lesson for the PRD: provider alerts lag; caps are not guaranteed.**
- **D (METR).** ITPro https://www.itpro.com/security/cyber-attacks/hackers-ran-up-a-usd600-000-ai-bill-after-swiping-api-keys-says-metr-and-nobody-realized-for-weeks [V] says the attacker scanned "recently registered websites" for vibe-coded apps with LLM/agent keywords, prompted an agent to reveal its provider key, and used it for about three weeks. The Stack https://www.thestack.technology/how-a-vibe-coded-app-let-hackers-use-600k-worth-of-ai-tokens-at-metr/ [V, paywalled excerpt] attributes it to a researcher's EC2 instance. METR says that because it did not pay for tokens "there was no natural token spend ceiling". The two outlets differ on how central the vibe-coded app was; the primary METR post (31 Aug 2026) was not read [U]. **This is the strongest source showing attackers actively hunting vibe-coded apps for LLM keys**, but the exploited asset was a key in an agent, not an open proxy route.
- **E (Stripe key).** https://awesomeagents.ai/news/founder-loses-2500-ai-coded-app-security-flaw/ [V]. Quote: "I still don't blame Claude Code. I trusted it too much." Original LinkedIn post not opened [U]. This is a PAY-007-style leak (secret key in frontend), not PAY-001..006.
- **F (EnrichLead).** https://vibegraveyard.ai/story/enrichlead-vibe-coded-saas-shutdown/ [V]. Reports front-end-only subscription gating (a third party said it could be removed with "two lines of CSS"), exposed keys, random data in the DB; shutdown announced ~20 March 2025. Primary posts and the Indie Hackers article were not opened (Indie Hackers returned 403 to fetch). **Closest thing to a first-hand paywall-bypass report from a vibe-coded app; single case.**

### 1.2 Open proxy routes and unauthenticated AI endpoints (claims, not incidents)
- Axonbuild (vendor), "26 audits": 12 of 14 third-party AI apps had a "denial-of-wallet" path. Self-selected sample, authors sell audits, no per-class counts for webhooks or races. https://axonbuild.com/blog/what-goes-wrong-with-vibe-coded-apps [V].
- dev.to "I Audited 9 Vibe-Coded Apps": claims AI endpoints with `verify_jwt = false` are world-callable. https://dev.to/systagproject/i-audited-9-vibe-coded-apps-in-24-hours-here-are-the-5-patterns-that-show-up-every-single-time-ebk [S].
- PTKD knowledge-base entry on unauthenticated Supabase Edge Functions that proxy paid APIs; example of "100,000 long-prompt requests overnight" is hypothetical. https://ptkd.com/kb/ptkd-backend-supabase-edge-open-proxy [S] (vendor).
- **No first-hand report of an open Lovable/Supabase edge function proxy being drained was found** after several searches. This remains the main gap for LLM-001/002.

### 1.3 Free-credit / trial abuse
- Stripe (vendor) says "more than one in six sign-ups at AI companies" are linked to multi-account abuse (Stripe regional MD commentary in Fortune, 2026-09-28). https://fortune.com/2026/09/28/ai-unit-economics-token-theft-stripe/ [V]. Self-reported, no method.
- Castle (vendor): one unnamed customer saw "more than 3.5K malicious registration attempts" over two weeks. https://castle.io/blog/how-bots-and-fraudsters-exploit-free-tiers-in-ai-saas [V].
- OpenAI community thread about multi-account abuse of a $1 trial; poster is a user, not a founder. https://community.openai.com/t/abuse-of-the-1-trial-plan-in-vietnam-unfair-impact-on-legitimate-25-users/1290465 [S].
- Verdict: the risk is real in the industry, but it is **fraud/identity territory a static code scanner cannot detect**. Not in PRD scope; do not claim it.

### 1.4 Paywall bypass via client-side entitlement
- EnrichLead (1.1 F). Vendor guides: VibeEval "premium without paying" says RLS protects rows, not columns, so a user can update their own `plan` or `is_premium`; the page gives no counts or real incidents. https://vibe-eval.com/fix/premium-without-paying/ [V] (vendor). A dev.to post claims VibeEval reported payment bypass among top three findings in Feb 2026 [S, unchecked]. Vercel docs: client-only checks can be skipped by modifying JavaScript [S] https://vercel.com/academy/subscription-store/client-side-subscription-checks.
- Not currently a PRD rule, but this evidence is better than the evidence for some PRD rules (see section 6).

### 1.5 Stripe test/live key mix-ups, duplicate grants, refunds
- Test/live mix-ups: many forum threads (Bubble, Vercel, FlutterFlow) but they are **reliability failures** (payments not taken, errors), not theft. One dev.to author reports shipping `sk_test_*` to production and getting 10,318 referral clicks with $0 revenue. https://dev.to/tiamatenity/a-100-line-ci-guard-for-the-stripe-test-key-bug-i-shipped-to-prod-3gn [S]. Anecdote.
- Duplicate credit grants and refund laundering: dev.to author on serverless Postgres says "all four" bugs "actually bit" them, including duplicate Stripe webhook grants and a refund path that turned expiring credits into permanent ones. https://dev.to/xiaojun_mao_c154743594bc9/credit-billing-without-transactions-4-race-conditions-i-hit-on-serverless-postgres-4730 [V]. Anecdote; not stated as vibe-coded; no dollar loss; says a production scanner caught them. Another dev.to piece claims Stripe sent the same purchase webhook 4 times [S].
- Chargebacks: nothing relevant found.
- Indie Hackers post "I checked 3 SaaS products built with Cursor... all 3 had the same silent billing bug" https://www.indiehackers.com/post/i-checked-3-saas-products-built-with-cursor-this-week-all-3-had-the-same-silent-billing-bug-ae30e3cc67 [S, 403 on fetch]: title only; content not verified.

**Reddit and HN:** targeted searches returned no Reddit or HN threads with first-hand billing-integrity reports from vibe-coded apps (search tools index Reddit poorly, so this is a limit of the method, not proof of absence). The only Reddit-origin item reached was the Gemini $82k post, via The Register.

---

## 2. Documented credit / coupon / gift-card race conditions (class is exploitable)

| Case | What happened | Damage | Technique | Fix | Quality |
|---|---|---|---|---|---|
| Stripe fee-discount (HackerOne, researcher @ian) | A $20,000 fee discount redeemed on each of 30 parallel calls | About $600,000 in fee-free transactions; $5,000 bounty, Medium | Turbo Intruder parallel requests | Stripe's first fix still raced; second fix resolved | [V] https://www.hackerone.com/blog/how-business-logic-vulnerability-led-unlimited-discount-redemption |
| nopCommerce CVE-2024-58248 | No locking on order placement; gift card redeemable repeatedly | NVD low severity (CVSS 3.5 per one tracker); no dollar figure | Parallel requests (single-packet per Outpost24) | Upgrade to 4.80.0+ | [S] https://nvd.nist.gov/vuln/detail/CVE-2024-58248 , https://outpost24.com/?p=8985 ; sources disagree on version range and severity |
| Reverb gift card (HackerOne) | "Race Condition allows to redeem multiple times gift cards" | $0 bounty listed | Not read | Not read | [S] index only: https://www.github.com/AlittleXYZ/hackerone-reports/blob/master/tops_by_bug_type/TOPRACECONDITION.md |
| Helium data credits, Cosmos/Starport faucet (HackerOne) | Extra free data credits; faucet drain | $250 and $5,000 bounties per index | Not read | Not read | [S] same index |
| PortSwigger research, Kettle, "Smashing the state machine" | Defines limit-overrun: gift card reuse, repeated discount code, over-withdrawal | Research, not a single incident | Single-packet attack: median spread 1 ms (sd 0.3 ms) vs 4 ms for last-byte sync, "4 to 10 times more effective" | "Ensure sensitive endpoints make state-changes atomic by using the datastore's concurrency features"; uniqueness constraints as defense in depth | [V] https://portswigger.net/research/smashing-the-state-machine |

- Single-packet attack practical limits: about 20-30 synchronized requests per packet, extendable with first-sequence sync (Flatt Security) [S] https://flatt.tech/research/posts/beyond-the-limit-expanding-single-packet-race-condition-with-first-sequence-sync . On serverless platforms with cold starts and separate instances, concurrency is even easier to get.
- Postgres primary doc: under Read Committed a concurrent UPDATE waits, then "the search condition... is re-evaluated" on the new row version, which is why `UPDATE ... SET credits = credits - $1 WHERE id = $2 AND credits >= $1` is safe. https://www.postgresql.org/docs/current/transaction-iso.html [V].
- Prisma blog on race conditions in serverless apps [S] https://www.prisma.io/blog/race-conditions-in-serverless-apps .
- **Gap:** no academic paper on race conditions specific to credit systems was reviewed; no AI-credit-specific bounty report found.

---

## 3. Stripe webhook weaknesses in the wild

| Item | Facts | Quality |
|---|---|---|
| CVE-2026-21894, n8n Stripe Trigger node | Signature not verified; n8n >= 0.150.0 and < 2.2.2; CVSS 6.5; attacker needs only the webhook URL; fix adds HMAC-SHA256 check | [V dev.to] https://dev.to/cverports/cve-2026-21894-unsigned-delivered-forging-stripe-events-in-n8n-cve-2026-21894-2p2n ; also GitLab advisory [S] https://advisories.gitlab.com/npm/n8n/CVE-2026-21894/ |
| CVE-2026-41432, "New API" LLM gateway | Webhook HMAC secret empty by default, so attacker can compute valid signatures; title says "Unlimited Quota Fraud" | [S] https://www.tenable.com/cve/CVE-2026-41432 ; severity differs between trackers (7.5 vs 7.1) |
| CVE-2026-9832, Payment Gateway of Stripe for WooCommerce <= 5.0.8 | `eh_stripe_webhook_secret` empty on fresh installs, so verification never runs; CVSS 5.3 | [S] https://www.tenable.com/cve/CVE-2026-9832 (Wordfence page returned no content) |
| "1,542 of ~6,000" apps accepted forged events without `Stripe-Signature` (2026-05-13) | Hosted on a Positive Technologies domain but text credits SecurityScanner.dev; methodology not read (cert error on fetch; second fetch was a redirect) | [S] https://dbugs.ptsecurity.com/news/stripe-webhook-signature-validation-bypass-in-1-5k-web-apps-20260513 . **Do not cite as a figure until verified.** |

Common pattern: **empty/unset secret, or verification never invoked**. That is exactly PAY-001, and a cheap check for "secret read from env with empty fallback" would be a defensible new sub-rule.

Stripe's own guidance (all [V]):
- https://docs.stripe.com/webhooks : "Without verification, an attacker could send fake webhook events to your endpoint to trigger actions like fulfilling orders, granting account access, or modifying records." Raw-body note: "Any manipulation to the raw body of the request causes the verification to fail." Live-mode retries "for up to three days". Default timestamp tolerance 5 minutes; "Don't use a tolerance value of 0".
- https://docs.stripe.com/events/manage-webhook-endpoints : Express needs `express.json()` after the webhook route; Next.js App Router has a working example; Pages Router needs `bodyParser` disabled. Duplicate handling: "logging the event IDs you've processed, and then not processing already-logged events". Also: "In some cases, two separate Event objects are generated"; dedupe on `data.object` id plus `event.type`. Stripe also recommends IP allowlisting alongside signatures.
- Events are not ordered; do not rely on `created`.

Raw-body failures (PAY-002): extensively documented as a **fail-closed bug** (verification errors, not theft). Many dev.to posts agree the cause is parsing before verification [S]. I found **no source showing PAY-002 itself leads to loss**; the plausible harm path is that a frustrated developer or an AI assistant "fixes" the 400s by removing verification. That path is **unsourced hypothesis**.

---

## 4. LLM API abuse economics and provider caps

- **LLMjacking (Sysdig, May 2024):** worst case "over $46,000 per day" for Claude 2.x; computed as (500K tokens/1000 x $0.016) x 60 x 24 x 4 regions = $46,080/day. Theoretical, from quota and list price, not measured loss. Credentials came from a Laravel CVE-2021-3129 host. [V] https://sysdig.com/blog/llmjacking-stolen-cloud-credentials-used-in-new-ai-attack/ . Later update raised to "over $100,000/day" for Claude 3 Opus [S] https://sysdig.com/blog/growing-dangers-of-llmjacking . Relevance: **cloud-credential theft, not app-route abuse.** Useful for scale only.
- Real measured bills: see 1.1 A-D (EUR 54k in about 13 h; $67k in 19 h; $82k in 48 h; $600k over 3 weeks).
- OWASP LLM10:2025 "Unbounded Consumption" (renumbered LLM06 in a 2026 edition [S]) names "denial of wallet"; mitigations: rate limiting and user quotas. https://genai.owasp.org/llmrisk/llm10/ [S]. This is the citation the PRD risk table already relies on.
- **Provider caps**
  - OpenAI: docs distinguish spend alerts (notify only) from an opt-in "Enforce a hard limit" that returns 429. https://developers.openai.com/api/docs/guides/spend-limits [S]. A community thread reports a $1 project budget kept accepting calls and claims support said project limits are notification-only [S] https://community.openai.com/t/project-limits-not-being-respected/1300634 . Conflicting; treat caps as unreliable until tested.
  - Anthropic: org and workspace monthly spend limits exist in Console; the Spend Limits API is Enterprise-only; cannot set limits on the default workspace per an older page [S] https://platform.claude.com/docs/en/manage-claude/spend-limits-api.md .
  - Google: Gemini reports show alerts arriving hours late and a Google staffer announcing project spend caps as upcoming (April 2026) [V thread B]. Billing adjustments were denied in at least one case.
  - **Implication:** an app-level per-user quota is the only control the founder fully owns. This supports LLM-003 more than a "set a provider cap" message.

---

## 5. What practitioners recommend

- Atomic conditional UPDATE with the guard in WHERE; zero rows returned means insufficient credits. (dev.to credit-system posts [V/S]; Postgres docs [V]; Prisma [S]).
- Ledger insert with unique key on external ref (Stripe event or payment id) in the same statement/transaction as the balance change. [V] xiaojun_mao post. Another dev.to post names the Postgres error code 23505 as the dedupe mechanism [S].
- Idempotency/event-ID table: Stripe docs [V].
- Status column as a claim for refunds (`UPDATE ... WHERE status='pending'`) [V].
- Rate limiting: in-memory counters reset on serverless cold starts, so use a shared store (Upstash/Redis or DB) [S] https://dev.to/jacefromhi/rate-limiting-for-lovable-apps-how-to-stop-surprise-openai-bills-5682 . Authentication alone is not enough, since an authenticated user can still loop (Backmesh dev.to [S]).
- Cap `max_tokens`, set provider hard limits, per-user or per-IP limits (multiple vendor posts; [S]).
- Restrict API keys by API/referrer; do not put keys client-side (Google staff advice [V]).
- Column-level protection of `plan` / `credits` columns, or server-only `subscriptions` table (VibeEval, vendor [V]).

---

## 6. Verdicts per rule

Scale: **Strong** = CVE/bounty/primary-doc evidence of exploitability plus real incidents or credible measurement; **Moderate** = class proven, incidents indirect or vendor-only; **Weak** = mostly inference.

| Rule | Verdict | Why |
|---|---|---|
| PAY-001 unverified webhook | **Strong (class); no AI-built incident** | Three 2026 CVEs (n8n, WooCommerce plugin, New API), Stripe docs state the attack outright. Forged-event harm shown in CVE write-up (fake `charge.succeeded`). Unverified 1,542/6,000 figure. No vibe-coded victim found. |
| PAY-002 raw body lost | **Weak as a loss risk, strong as a reliability bug** | Stripe's top troubleshooting item. It fails closed. Any harm requires a developer removing verification (hypothesis only). Reword as "breaks payment fulfillment and tempts dev to disable verification". |
| PAY-003 no event dedupe | **Moderate** | Stripe says duplicates occur and gives the fix; one practitioner reports bite. Not attacker-exploitable without a captured valid payload within the 5-minute tolerance; mostly accidental double-grants. No dollar-loss incident. |
| PAY-006 client-controlled price | **Moderate** | Well-known bug-bounty class (Intigriti, dev.to guides [S]); no Stripe-specific disclosed payout found; one OSS Next.js Stripe starter had a VulDB "Business Logic Errors" submission (page 403, not verified). Class real, AI-built incident absent. |
| RACE-001 read-then-write balance | **Moderate to strong (class)** | Stripe $600k-equivalent bounty, nopCommerce CVE, PortSwigger research, practitioner posts. No AI-credit incident with dollars. |
| RACE-002 deduct after LLM call / skipped on failure | **Weak** | No source found that discusses ordering of deduction vs paid call as an exploit. Logic is sound (parallel requests all pass a pre-check while the slow call runs: the window is seconds wide, far larger than a DB race), but unsourced. Frame as the same limit-overrun class with a wide window. |
| RACE-003 no `CHECK (balance >= 0)` | **Weak to moderate** | PortSwigger names uniqueness/integrity constraints as defense in depth; practitioner posts mention it. No incident. Cheap and reliable, but only a backstop. |
| LLM-001 unauthenticated LLM route | **Moderate** | Strong economics (Gemini and METR show abuse of exposed keys at $50k-$600k), attackers demonstrably scan new vibe-coded sites for LLM-related keys (ITPro/METR). But the cited incidents are leaked keys or fail-open auth in an agent, not an open proxy route; route-level incident found = none; audit counts (12 of 14) are vendor. |
| LLM-002 no rate limit | **Moderate** | OWASP LLM10 names it; practitioner agreement that serverless in-memory limiters fail. No incident isolated to missing rate limit. |
| LLM-003 no per-user quota/budget | **Moderate** | Best supported control given provider alerts lag and caps are inconsistent (Gemini thread, OpenAI forum). OWASP recommends user quotas. |
| LLM-004 client-supplied model/params | **Weak** | No incident or write-up found. Logical cost-amplification (pick the priciest model), supported only by general OWASP wording. |

Additional rule candidates the evidence favors (not in PRD v0.2)
- **Secret/credential exposure in client bundles** (Stripe `sk_live_`, `NEXT_PUBLIC_` LLM keys, Firebase/Google keys with Gemini enabled): strongest incident evidence in this file (incidents A, B, C, E). The PRD says secret scanning is reused, not rebuilt; keep it integrated but make it the first line of the pitch evidence.
- **Empty webhook secret fallback** (`process.env.X || ""`): matches 3 CVEs.
- **Client-writable entitlement columns** (`plan`, `credits`, `is_premium`) behind a permissive RLS UPDATE policy, plus front-end-only gating: EnrichLead plus vendor guides. Evidence is at least as good as RACE-002 and LLM-004.

---

## 7. Contradictions to PRD assumptions and what to reword

1. **PRD section 2 / risk table: "Evidence is thin for billing incidents; never claim incidents we can't source."** Keep the rule, but there are now sourceable ones. Safe, citable claims: the Stripe $600k-equivalent discount race (bounty, [V]), the three 2026 webhook-verification CVEs, the Gemini $82k and EUR 54k bills, the METR $600k, the $87.5k Stripe key leak, EnrichLead. Do **not** claim any of them as vibe-coded unless the source says so (E, F, and D partially do).
2. **Tagline "how AI-built apps lose money":** supportable only as "how apps lose money, and how AI-built apps are observed to." The money-loss incidents are dominated by **leaked keys**, not by webhook forgery or races. If the pitch leads with "forged webhook, double-granted credits, credit race" it leads with the least evidenced items. Suggested order: exposed or unrestricted keys and unprotected LLM paths, then client-controlled entitlement and price, then webhook verification, then races.
3. **"Provider caps" are not a safe fallback.** Gemini alerts arrived hours late and adjustments were denied; OpenAI hard limits are contested. This strengthens the in-app quota story (LLM-003) and should be said explicitly.
4. **PAY-002 severity "High"** is not supported by incident evidence; the harm is fail-closed. Consider Medium, framed as a reliability plus "do not disable verification" warning.
5. **PAY-003 / replay:** Stripe's 5-minute timestamp tolerance and per-delivery signatures make attacker-driven replay hard; the realistic harm is accidental duplicate grants after retries (Stripe retries up to three days). Pitch it as "retries double-grant credits", not "attackers replay events".
6. **Dynamic race harness (section on exploit harness):** PortSwigger's technique needs HTTP/2 and synchronized packets; a naive `Promise.all` of N fetches may under-report races. The PRD's "N concurrent requests" test should state it is a lower bound ("no race observed does not mean safe"). Source for the technique: PortSwigger [V].
7. **Free-trial and multi-account abuse:** supported only by vendor statistics and not statically detectable; keep out of scope.
8. **Anthropic note in LLM-003** (`max_tokens` and rate limits) was not re-verified here; leave as in 04-vendor-docs.

Suggested pitch wording (all claims sourceable):
- "Stripe paid a $5,000 bounty for a race condition that let one discount be redeemed 30 times in parallel." (HackerOne write-up)
- "In 2026, n8n's Stripe node, a WooCommerce Stripe plugin and an LLM gateway each shipped without effective webhook signature checks (CVE-2026-21894, CVE-2026-9832, CVE-2026-41432)."
- "A leaked Google key produced an $82,314 Gemini bill in about two days for a team that normally spends $180 a month; Google's alerts and adjustment process did not prevent it."
- Avoid: "AI-built apps are routinely hit by forged webhooks" or any statistic from vendor scanners without labelling.

---

## 8. Unverified items and leads for follow-up

- METR primary security update (31 Aug 2026): not read.
- SecurityScanner.dev study behind the 1,542/6,000 figure: methodology unread.
- Karbanovich LinkedIn post and EnrichLead primary posts (Indie Hackers, X): not read; Indie Hackers blocks fetch.
- HackerOne report text for Reverb gift card, Helium credits: only index titles seen.
- VulDB submission 774804 (next-saas-stripe-starter business-logic errors): 403.
- OpenAI spend-limit behavior in 2026: docs vs community conflict, untested.
- Reddit (r/SaaS, r/lovable, r/stripe, r/vibecoding) and Hacker News were not directly searchable with the tools used; a manual search with Reddit's own search is advisable before locking the pitch.
- Claims about $47,000 AWS and $88,982 Codex bills appear only in unsourced secondary posts: do not use.
