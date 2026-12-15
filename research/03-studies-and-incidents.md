# 03 - Empirical Evidence: Studies, Incidents, Market Context

Retrieval date: 2026-12-15. Scope: empirical evidence only (OSS tools, standards and vendor docs are covered in other research files).
Conventions: **[V]** = figure read on the page cited during this research. **[S]** = seen only in search-result summaries or secondary coverage, not confirmed on a primary page. **[U]** = unverified / not found. Vendor-authored studies are labelled **(vendor)** because they have a commercial interest.

---

## A. Studies on AI-generated code security

### A1. Pearce et al., "Asleep at the Keyboard?" (NYU, IEEE S&P 2022)
- Source: https://arxiv.org/abs/2108.09293 (preprint Aug 2021; IEEE S&P 2022).
- Method [V]: 89 scenarios built around MITRE "Top 25" CWEs; GitHub Copilot produced 1,689 programs; vulnerability judged with CodeQL plus manual inspection. Result: "approximately 40%" vulnerable.
- Caveats: Copilot as of 2021 (Codex-era model), languages mainly C and Python (language detail [S]); NYU's news page cites 1,692 programs (https://engineering.nyu.edu/news/award-winning-tandon-researchers-are-exposing-flaws-underwriting-ai-generated-code), a minor discrepancy [S]. Does not cover web-app logic flaws such as missing RLS. Do not present as a measure of current tools.

### A2. Perry, Srivastava, Kumar, Boneh, "Do Users Write More Insecure Code with AI Assistants?" (Stanford, ACM CCS 2023)
- Source: https://arxiv.org/abs/2211.03622 ; CCS '23 pp. 2785-2799.
- Finding [V]: user study with an assistant based on OpenAI codex-davinci-002; participants with the assistant wrote "significantly less secure code" yet were more likely to believe their code was secure. Participants who distrusted the AI and engaged more with prompts produced fewer vulnerabilities.
- Participant count: **[U]** in this session (arXiv abstract page and PDF did not yield it). Commonly cited as 47 participants; confirm in the paper before using.
- Why it matters for this project: the confidence gap ("believe it is secure") is the core reason a deterministic external check is useful.

### A3. Veracode GenAI Code Security Report (vendor)
- 2025 edition (released 2025-07-30): https://www.veracode.com/resources/genai-code-security-report/ ; blog: https://www.veracode.com/blog/genai-code-security-report/ .
  - [V] "over 100" LLMs, Java/Python/C#/JavaScript; 45% of code samples failed security tests and introduced OWASP Top 10 vulnerabilities. Failure by language: Java 72%, C# 45%, JavaScript 43%, Python 38%. XSS (CWE-80) defended in only 14% of relevant samples (86% failed). Security flat regardless of model size/recency. Task count and CWE list are in the gated PDF **[U]** (secondary coverage says 80 tasks and mentions 88% log-injection failure [S]: https://www.helpnetsecurity.com/2025/08/07/create-ai-code-security-risks/ ).
  - Caveat: tasks are single-snippet completions with a secure/insecure choice, not full apps; Java-heavy failure rate reflects the task mix.
- 2026 updates:
  - Spring 2026 blog (flagship models incl. GPT-5.x, Gemini 3, Claude 4.5/4.6; numbers "barely moved") [S]: https://veracode.com/blog/spring-2026-genai-code-security
  - July 2026 report: average pass rate ~56% [S] (https://www.veracode.com/news/llms-are-getting-smarter-but-not-safer-veracode-2026-genai-code-security-report-finds-ai-generated-code-security-has-stalled-at-56%25-pass-rate/).
  - Oct 29 2026 update [V]: 18 models, 4 languages, 4 CWEs (SQLi, crypto, XSS, log injection); average pass 56% -> 62% (vulnerability rate 44% -> 38%); top models 73%; XSS pass rate "rose to 18%" (still very low); SQLi 84%, crypto 87%, log injection 13% flat; Java 31%, Python 64%, C# 60%, JS 57%. https://veracode.com/press-release/veracode-finds-first-meaningful-gain-in-ai-code-security-since-2025-as-average-pass-rate-hits-62
  - Takeaway: the 2026 data shows modest improvement on injection/crypto but nothing about authorization, RLS, webhooks or business logic. The CWE set tested does not include missing access control, so these reports are weak evidence for the exact rules in this PRD.

### A4. Georgetown CSET, "Cybersecurity Risks of AI-Generated Code" (Nov 2024)
- Source: https://cset.georgetown.edu/publication/cybersecurity-risks-of-ai-generated-code/ (authors Jessica Ji, Jenny Jun, Maggie Wu, Rebecca Gelles).
- [V] Five LLMs, same prompt set; "almost half" of snippets contained bugs, often impactful and potentially exploitable. Exact percentage, models and prompt count were not on the landing page **[U]**; secondary press cites ~48% [S]. Authors state results are limited to the narrow evaluation. Three risk classes: insecure output, model attack surface, downstream feedback loops. Notes benchmarks usually measure functionality, not security.

### A5. 2025-2026 peer-reviewed / institutional work on "vibe coding" security
- **SusVibes, "Is Vibe Coding Safe?"** (Zhao et al., CMU; ICML 2026): https://arxiv.org/abs/2512.03262 . 186 feature-request tasks from real OSS repos where humans previously committed vulnerabilities. Headline: SWE-Agent + Claude 4 Sonnet ~57-61% functionally correct but only ~10.5-11.8% secure (varies by arXiv version v1 vs v2) [S]. Security hints in prompts helped little [S]. Related SecureVibeBench (ACL 2026): 23.8% best case meeting both functionality and security [S] (https://aclanthology.org/2026.acl-long.1107.pdf).
- **Vibe Code Bench** (Tran et al., ACM CAIS 2026): https://arxiv.org/abs/2603.04601 . [V] 100 app specs, 964 browser workflows, 16 models, best 61.8%. Measures functional end-to-end completion, **not security**; cite only as evidence that whole-app generation remains unreliable.
- **UpGuard Research, "Everything Everywhere: Systemic Data Exposure in Supabase Apps"** (Greg Pollock, 2026-09-23; vendor research): https://www.upguard.com/labs/research/everything-everywhere-systemic-data-exposure-in-supabase-apps . [V] ~300,000 candidate domains showing Supabase use (BuiltWith + CrUX); probed for a readable `users` table; **16,326 databases with readable tables**; of those 55.8% (9,104) contain personal info, 9.7% (1,582) hard credentials, 8.2% (1,336) passwords/PINs, 12.1% (1,974) payment-system data (mostly provider reference IDs and billing metadata, not card numbers). Authors' caveats: `users` query biases toward PII; schema-level classification, not full row review; the page does not describe how "vibe-coded" status was determined, so do not claim these are all AI-built.
- **Symbiotic Security, "We Scanned 1,072 Vibe Coded Apps"** (vendor, 2026-06-02): https://symbioticsec.ai/blog/we-scanned-1-072-vibe-coded-apps-98-had-security-flaws . [V] 1,072 Supabase-backed sites fully scanned; 98% (1,046) had >=1 finding; 16% (173) had a critical finding; 6,185 findings; 39 sites had publicly readable tables. Caveats: non-random, publicly discoverable sample; unclear how vibe-coded status was confirmed (a generic Supabase adapter ran "regardless of the builder"); vendor's own 80 rules; severity counts do not sum to the stated total (6,166 vs 6,185); scan period not stated. Treat as indicative only.
- Other scanner-vendor stats seen only in search summaries, **do not cite without checking**: Vibe App Scanner 141/359 Supabase apps (39.3%) with RLS/exposure finding from voluntary submissions [S] (https://vibeappscanner.com/blog/vibe-coded-app-security-report-2026); "57% of 3,680 Supabase apps open" from a Reeve/vibe-eval monthly report [S] (https://vibe-eval.com/updates/vibe-coding-security-monthly-aug-2026/); Escape.tech "175 databases leaking PII across ~1,400 vibe-coded apps" quoted via UpGuard [S], original not seen.

### A6. Secrets leakage in AI-assisted repos (GitGuardian)
- 2025 edition: https://blog.gitguardian.com/yes-github-copilot-can-leak-secrets/ [V]: ~20,000 repos where Copilot is active; >1,200 leaked at least one secret = 6.4%, vs 4.6% across all public repos ("40% higher"). Methodology (selection, period) not described on the page. Secondary outlets sometimes mis-state the baseline as "non-AI repos"; use GitGuardian's wording. Report hub: https://www.gitguardian.com/state-of-secrets-sprawl-report-2025
- 2026 edition (published 2026-03): https://blog.gitguardian.com/the-state-of-secrets-sprawl-2026/ [V]: 28.65M new hardcoded secrets in public GitHub commits in 2025 (+34% YoY); 1,275,105 AI-service secrets (+81% YoY); Claude Code-assisted commits 3.2% leak rate vs 1.5% baseline of all public commits (authors caution this reflects human workflow decisions, not a pure tool failure; sample size and attribution method not given on the page); MCP config files 24,008 unique secrets, 2,117 confirmed valid. Also https://www.helpnetsecurity.com/2026/03/27/gitguardian-exposed-credentials-risk-report/ .
- Caveat: GitGuardian is a secrets-scanning vendor (commercial interest); these are public GitHub numbers, not private repos.

### A7. Package hallucination ("slopsquatting"), brief
- Spracklen et al., USENIX Security 2025, https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen ; https://arxiv.org/abs/2406.10279 . 16 LLMs, ~576,000 code samples (586,000 in later versions); average hallucinated-package rate at least 5.2% for commercial and 21.7% for open-source models [S, via NSF copy]; 205,474 unique hallucinated names. Out of scope for v1 rules; mention only as a future dependency-check idea.

---

## B. Documented incidents

### B1. CVE-2025-48757 (Lovable, missing/insufficient Supabase RLS)
- NVD: https://nvd.nist.gov/vuln/detail/CVE-2025-48757 (page body did not render for the fetch tool; details from search summaries and mirrors **[S]**): "An insufficient database Row-Level Security policy in Lovable through 2025-04-15 allows remote unauthenticated attackers to read or write to arbitrary database tables of generated sites." Published 2025-05-29; CWE-863; NVD status Deferred; **supplier dispute note** says each Lovable customer is responsible for protecting their own application data. Mirrors: https://www.tenable.com/cve/CVE-2025-48757 , https://feedly.com/cve/CVE-2025-48757 , https://db.gcve.eu/vuln/cve-2025-48757 . CVSS reported variously (9.3 by Feedly [S]; 8.26 v3.1 on researcher's CVE record page [V]).
- Original research write-up (Matt Palmer, with Kody Low; statement page): https://mattpalmer.io/posts/statement-on-CVE-2025-48757/ [V]: **1,645** Lovable "Launched" showcase projects analysed; **170** (~10.3%) had inadequate RLS; **303** vulnerable endpoints; a Lovable-built marketing site exposed ~500 users' emails. Disclosure: found 2025-03-20, Lovable emailed 03-21, receipt acknowledged 03-24; a Palantir engineer publicly tweeted about the issue 04-14; Lovable 2.0 with "security scan" launched 04-24 (authors say it did not fix the underlying flaw); re-test 05-24 showed unauthenticated writes via removing the auth header; CVE published 05-29. Authors say Lovable gave no meaningful remediation or user notification and initially denied the issue publicly. Note: the 170/1,645 figure is a sample of showcase projects, not the full Lovable population.
- Mechanism: apps call Supabase directly from the browser with the public anon key; if RLS is absent or weak, REST requests such as `?select=*` return or modify rows. The Lovable publish check only verified that RLS was enabled, not that policies were sufficient (per researchers).
- Press: Semafor, https://www.semafor.com/article/05/29/2025/the-hottest-new-vibe-coding-startup-lovable-is-a-sitting-duck-for-hackers [S]; Superblocks explainer (vendor), https://www.superblocks.com/blog/lovable-rls-breach [S].
- Lovable's response: public denial and then the 2.0 scanner (above). No full public post-mortem found [S].
- **Follow-up Lovable incident (April 2026, different bug class: BOLA):** The Register, https://www.theregister.com/security/2026/04/21/lovable-denies-data-leak-cites-intentional-behavior/5226233 [V via mirror]: researcher @weezerOSINT claimed that from a free account, five API calls reached other users' source code, DB credentials, chat histories. Lovable first said "We did not suffer a data breach... That is intentional behavior," then conceded "our documentation of what 'public' implies was unclear, and that's a failure on us" and attributed report triage failure to HackerOne partners; Lovable said a Feb 2026 permissions change "accidentally re-enabled access to chats on public projects." Report first submitted 2026-03-03 (marked duplicate). Researcher's claims are not independently verified here.

### B2. Moltbook (vibe-coded, Supabase, Jan-Feb 2026)
- Primary: Wiz, https://www.wiz.io/blog/exposed-moltbook-database-reveals-millions-of-api-keys [V]. Supabase publishable key in the production JS bundle; no RLS, so unauthenticated read and write on the whole DB. Exposed: ~1.5M API auth tokens, ~35,000 emails (17,000+ owner emails and 29,631 early-access emails), 4,060 private agent DMs (some contained third-party API keys), ~4.75M records total; write access let researchers edit live posts. Founder quote: "I didn't write a single line of code for @moltbook." Disclosure 2026-01-31 21:48 UTC; staged fixes completed 2026-02-01 01:00 UTC (about 3 hours).
- Coverage: https://www.techradar.com/pro/security/ai-agent-social-media-network-moltbook-is-a-security-disaster-millions-of-credentials-and-other-details-left-unsecured ; https://infosecurity-magazine.com/news/moltbook-exposes-user-data-api [S]. Reported email counts vary by outlet (30,000 to 35,000+).

### B3. Tea app (July 2025) - verify, but note it is NOT a Supabase/vibe-coded case
- Tea confirmed unauthorized access to a legacy database of ~72,000 images (13,000 selfies/ID photos + 59,000 from posts/comments/DMs); 404 Media verified the exposed storage URL matched one in Tea's Android app; cause reported as an unsecured Firebase storage bucket; separate ~1.1M DMs exposure reported. Sources: https://www.engadget.com/cybersecurity/tea-app-suffers-breach-exposing-thousands-of-user-images-190731414.html ; https://simonwillison.net/2025/Jul/26/official-statement-from-tea/ [S for details]. I found no credible evidence that Tea was AI/vibe-coded; use only as an analogue for "unauthenticated client-reachable backend storage" (maps to SUPA-006 by analogy), and do not call it vibe-coded.

### B4. Stripe-related abuse
- **Forged webhooks:** no named, verified public incident found of a vibe-coded app being exploited via an unsigned Stripe webhook **[U]**. The control itself is documented: Stripe says to verify `Stripe-Signature` with `constructEvent` on the raw body (https://docs.stripe.com/webhooks/signature) and OWASP's Webhook Security Cheat Sheet lists forged deliveries as the primary threat (https://cheatsheetseries.owasp.org/cheatsheets/Webhook_Security_Cheat_Sheet.html). Do not claim real-world exploitation counts in the README for PAY-001; present it as a well-known class with first-party guidance.
- **Card testing:** Stripe states card-testing attempts are up "more than 100x since 2019" [S] (https://stripe.com/newsroom/news/card-testing-surge) and says custom integrations need their own code-level controls (https://docs.stripe.com/disputes/prevention/card-testing). Anecdotal incident posts only (e.g. https://dev.to/techresolve/solved-the-stripe-slow-burn-how-to-fraud-playbook-5hi5 [S], anecdotal). No vibe-coded-specific incident found **[U]**. Relevance: unauthenticated PaymentIntent/SetupIntent routes (a PAY/LLM-style "missing auth + rate limit" pattern).

### B5. LLM key theft / LLMjacking / runaway bills
- Sysdig first report (2024-05-06): https://sysdig.com/blog/llmjacking-stolen-cloud-credentials-used-in-new-ai-attack/ [V]. Credentials obtained via a vulnerable Laravel system (CVE-2021-3129); key-checker tested ten AI services (AI21, Anthropic, Bedrock, Azure, ElevenLabs, MakerSuite, Mistral, OpenAI, OpenRouter, Vertex AI); **worst-case $46,080/day** for Claude 2.x at 500K tokens/min across four regions (an estimate under stated assumptions, not a measured loss).
- Sysdig follow-up (2024-09-18): https://sysdig.com/blog/growing-dangers-of-llmjacking [V]: >85,000 Bedrock requests, ~61,000 in three hours on 2024-07-11; ~10x growth in LLM requests during July; cost estimate "over $100,000 per day" for newest models (an estimate). A figure of "$30,000 owed after three hours" appears in secondary coverage only [S] (https://www.msspalert.com/analysis/sysdig-llmjacking-victims-can-lose-money-and-fast).
- Microsoft Digital Crimes Unit, Storm-2139 (Feb 2025): https://blogs.microsoft.com/on-the-issues/2025/02/27/disrupting-cybercrime-abusing-gen-ai/ [S]. Group used exposed customer credentials to access Azure OpenAI and sell access; four individuals named in the amended complaint.
- Newer: a June 2026 Cloud Security Alliance research note on "LLMjacking evolved" exists (https://labs.cloudsecurityalliance.org/wp-content/uploads/2026/06/CSA_research_note_llmjacking_evolved_offensive_agentic_20260620-csa-styled.pdf) [S, not read].
- Gap: I did not find a verified, named case of a Next.js app with an unauthenticated `/api/chat` route or browser-exposed OpenAI key running up a specific bill **[U]**. Sysdig/Microsoft evidence is about stolen cloud/provider credentials; the link to unauthenticated app routes is an inference. GitGuardian's +81% AI-service secret leaks (A6) is the closest quantitative support for key exposure.
- Credit-deduction races (RACE-*): no verified public incident or study found **[U]**. Present as a general TOCTOU class, not as an evidenced AI-code failure.

---

## C. Market and commercial context (all vendor material; labelled commercial)

### C1. Triple Minds "$499 5-day Cleanup Audit"
- **Verified as a published offer, not independently reviewed.** Corroborated in a third-party roundup (publisher-affiliated, see caveat): "$499 audit in 5 days, standard cleanups $4k to $15k, enterprise from $20k, all published." https://vibecoding.app/blog/vibe-coding-cleanup-services (prices "checked 2026-08-31"; author described as an "AI editorial avatar"; the site hosts sponsored profiles and affiliate links, so it is not independent). Triple Minds' own pages are https://tripleminds.co/ai/vibe-coding-cleanup-services and https://tripleminds.co/ai/vibe-code-security-audit/ (both returned HTTP 403 to the fetch tool; offer text seen via search snippet only [S]). No independent customer reviews found.
- Other rescue-service price points from the same roundup (as reported there, unverified on vendor sites): Beesoul free audit, tracks from $1,500; Vibe Code Janitors $500/$1,500/$3,000+ per month; Hey Ferrante from $5,000 (typically $8k-$15k, 2-6 weeks); one freelancer $60/hr.

### C2. BeevR (Kite/Nebula)
- **Not findable.** Searches for "BeevR Kite Nebula vibe coding audit" and "BeevR Kite Nebula" returned nothing relevant (only astronomy and kite results). Treat the user's brief reference as unverified; ask the user for a URL before relying on it.

### C3. Commercial vibe-code security scanners (prices from search summaries, **verify on vendor pages**; they change often)
- Vibe App Scanner (https://vibeappscanner.com): free first scan; $19/mo (20 scans) and $39/mo (150 scans) tiers listed in structured data [S]; older per-scan $5/$19 model reported by a roundup (https://simz.run/blog/vibe-coding-testing-tools) [S].
- Vibe Pit Crew (https://vibepitcrew.com/): free Lovable+Supabase scan; $39 one-time "Lockdown Kit"; $19/mo monitoring [S].
- PreflightVibe (https://preflightvibe.com/): free scan then $29 one-time report [S].
- VibeShield (https://www.vibe-shield.com/): free scan, $9 full report, $29/mo monitoring [S].
- ScanVibe (https://scanvibe.dev/en): free; Pro $9/mo [S].
- VibeEval (https://vibe-eval.com): free tier; Pro $19/mo per roundup [S].
- Apify "Vibe Code Security Scanner": $0.05 per site [S] (https://apify.com/magnova/vibe-code-security-scanner).
- Implication: the scanner space is crowded at $0-$40/scan or month, mostly black-box (URL-based) scanning. A free, local, source-level (static, migration/AST) CLI is differentiated mainly by running in CI before deploy and by checking code paths (webhooks, races, LLM routes) that black-box scans cannot see.

### C4. Platform-provided security tooling
- **Lovable:** "Security scan" first launched with Lovable 2.0 on 2025-04-24 (per researchers; checked only that an RLS policy existed, not that it was correct). June 2025 "Secure Vibe Coding" post (https://lovable.dev/blog/secure-vibe-coding) [S]. Current (2026-06-01) post, https://lovable.dev/blog/how-lovable-protects-your-apps-automatically [V]: basic scan on every publish (~10-15 s) covering DB misconfiguration, missing RLS policies, authorization gaps, project config; deep AI-powered code review (~2-4 min); opt-in non-breaking auto-fix; dependency checks per edit; only quantified claim is "~20%" fewer ignored findings from "security memory" (internal test). Page does not say whether RLS policy correctness (vs presence) is verified, and says nothing about webhooks, races or LLM abuse. Claims are Lovable's own; no independent evaluation found.
- **Supabase:** Security Retro 2025 (2026-01-07), https://supabase.com/blog/supabase-security-2025-retro [V]: RLS on by default for dashboard-created tables; event triggers auto-enable RLS for migration-created tables; warning labels and email alerts for RLS-disabled tables; Security Advisors (Splinter) flag no-RLS, overly permissive policies, exposed sensitive columns; weekly security emails to org owners; AI Assistant generates RLS SQL; Advisors via MCP; planned 2026: per-table grant toggles, more lints, an RLS test harness, GitHub push protection for secret keys. The page does not mention vibe coding. Third-party note: advisors check structure (is RLS on) rather than policy semantics; a `USING (true)` policy can clear them (https://www.guardlayer.io/blog/supabase-security-advisor [S]) - this is exactly the gap SUPA-002/003 target. Docs: https://supabase.com/docs/guides/database/database-advisors

---

## D. Top 8 evidence points for the README "why this exists"

1. **A real, assigned CVE for the exact bug class.** CVE-2025-48757: Lovable projects with insufficient Supabase RLS allowed unauthenticated reads/writes of arbitrary tables; researchers found 170 of 1,645 sampled showcase projects (10.3%) affected across 303 endpoints. (https://mattpalmer.io/posts/statement-on-CVE-2025-48757/ ; NVD https://nvd.nist.gov/vuln/detail/CVE-2025-48757 ; note the vendor dispute.)
2. **A vibe-coded production app lost 1.5M tokens and ~35k emails through the same pattern.** Wiz on Moltbook (Jan 2026): public Supabase key plus no RLS; founder said he wrote no code. (https://www.wiz.io/blog/exposed-moltbook-database-reveals-millions-of-api-keys)
3. **Internet-scale scan: 16,326 Supabase databases with readable tables**, 55.8% containing personal info, 9.7% credentials. (UpGuard, 2026-09-23, with stated sampling caveats and no confirmed vibe-coded attribution: https://www.upguard.com/labs/research/everything-everywhere-systemic-data-exposure-in-supabase-apps)
4. **Platform checks verify presence, not correctness.** Researchers said Lovable's first scanner only checked that RLS existed; Supabase's advisors are structural, and Lovable's current scanner docs do not claim policy-semantic verification. (mattpalmer.io statement; https://supabase.com/blog/supabase-security-2025-retro ; https://lovable.dev/blog/how-lovable-protects-your-apps-automatically)
5. **AI code is more often wrong on security than on function.** Veracode: 45% of samples failed (2025, >100 LLMs); 2026 average pass rate only 62% across 18 models, with XSS at 18% and log injection at 13%. (vendor: https://www.veracode.com/resources/genai-code-security-report/ ; https://veracode.com/press-release/veracode-finds-first-meaningful-gain-in-ai-code-security-since-2025-as-average-pass-rate-hits-62)
6. **Agents ship functional-but-insecure features.** SusVibes (ICML 2026): best agent about 57-61% functionally correct but only ~10.5-11.8% secure on 186 real-repo tasks. (https://arxiv.org/abs/2512.03262)
7. **Developers using assistants write less secure code and feel more confident.** Stanford (CCS 2023) and NYU (~40% of 1,689 Copilot programs vulnerable, IEEE S&P 2022) establish the long-standing pattern. (https://arxiv.org/abs/2211.03622 ; https://arxiv.org/abs/2108.09293)
8. **Secrets leak more in AI-assisted work, and AI-service keys are the fastest-growing category.** GitGuardian 2026: 28.65M new hardcoded secrets in 2025; AI-service secrets +81% to 1,275,105; Claude Code-assisted commits 3.2% vs 1.5% baseline; Copilot repos 6.4% vs 4.6% (2025). Attackers monetise stolen LLM keys (Sysdig estimates up to ~$46k-$100k/day worst-case). (https://blog.gitguardian.com/the-state-of-secrets-sprawl-2026/ ; https://blog.gitguardian.com/yes-github-copilot-can-leak-secrets/ ; https://sysdig.com/blog/growing-dangers-of-llmjacking)

Evidence-strength note for README wording: items 1, 2 are primary and specific; 3 is large but carries sampling caveats; 5, 8 are vendor data; the Sysdig dollar figures are estimates, not observed losses. Avoid claiming real-world exploitation for PAY-*, RACE-* rules (no verified incidents found).

---

## E. Incident patterns mapped to PRD rule IDs (PRD.md section 6)

| Incident / pattern | Evidence | PRD rules | Evidence status |
|---|---|---|---|
| Table in `public` with no RLS, reachable by anon key | CVE-2025-48757; Moltbook; UpGuard | SUPA-001 | Strong (primary) |
| RLS "enabled" but weak: permissive `USING (true)`, no policy, platform check only tests existence | Palmer statement on Lovable scanner; Supabase advisor limits (GuardLayer [S]) | SUPA-002, SUPA-003 | Moderate (researcher claim + vendor docs) |
| Unauthenticated write via anon key (Moltbook post editing; Linkable writes after removing auth header) | Wiz; Palmer re-test 2025-05-24 | SUPA-002 (write policies `TO anon`), SUPA-007 | Strong |
| Client trusts user-supplied `user_id` / BOLA (Lovable April 2026 cross-account access) | The Register 2026-04-21 (researcher claim) | SUPA-007, SUPA-003 | Weak-moderate (unverified claim; backend-side bug in Lovable itself, not in generated apps) |
| Supabase keys shipped in client bundle (Moltbook publishable key was by design, risk came from missing RLS) | Wiz | SUPA-004 (service_role), SUPA-001; SEC-003/SEC-005 for build output | Strong for key-in-bundle, but note anon key in bundle is normal; only `service_role` is a leak |
| Public storage / unsecured bucket (Tea, Firebase, not vibe-coded; Lovable public buckets [U]) | Tea coverage | SUPA-006 (by analogy) | Moderate; Tea is an analogue only |
| Hardcoded secrets in repos, AI-assisted commits leak more; AI-service keys +81%; MCP config secrets | GitGuardian 2025/2026 | SEC-001, SEC-002, SEC-003, SEC-004; consider an MCP-config check | Strong (vendor) |
| Stolen LLM keys monetised (LLMjacking), up to $46k-$100k/day worst-case | Sysdig; Microsoft Storm-2139 | SEC-002/SEC-003 (key exposure), LLM-005 | Strong for key theft; app-route link is inference |
| Unauthenticated / unmetered LLM routes causing runaway spend | no named incident found; inferred from LLMjacking economics | LLM-001, LLM-002, LLM-003, LLM-004 | Gap: label as risk, not incident |
| Unsigned Stripe webhook accepts forged `checkout.session.completed` | Stripe docs and OWASP only; no verified incident | PAY-001, PAY-002, PAY-003 | Documented control; no incident evidence |
| Client-trusted price/amount; entitlement from success URL | Stripe docs guidance; no incident found | PAY-005, PAY-006 | Same gap |
| Card testing via unauthenticated payment-creation endpoints | Stripe newsroom/docs; anecdotal posts | PAY-004 (idempotency, partial); LLM-002-style rate-limit rule for payment routes (consider a new PAY rule) | Moderate (Stripe) but not vibe-coded-specific |
| Credit/balance read-then-write races, deduct-after-LLM-call | no verified incident or study found | RACE-001, RACE-002, RACE-003, RACE-004 | Gap: justify via first principles, label as hypothesis; exploit harness can supply own evidence |
| Secure-by-default platform scanners are shallow (basic scan ~10-15 s; no logic checks) | Lovable 2026 post | positioning for all rules; SUPA-002/003 in particular | Moderate |

### Suggested README honesty guardrails
- Say "scanner-flagged exposures" rather than "breaches" for UpGuard/Symbiotic-type numbers.
- Mark Veracode, GitGuardian, UpGuard, Symbiotic, Sysdig as vendor research.
- Do not cite BeevR (unverifiable) and do not call Tea app "vibe-coded".
- Do not state exploitation statistics for Stripe webhooks, race conditions, or unauthenticated LLM routes; cite them as known classes with first-party guidance and the project's own fixtures instead.
