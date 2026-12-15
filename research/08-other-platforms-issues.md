# 08 - Other platforms and assistants: stacks, incidents, fingerprints, complaints

Retrieval date: 2026-12-15. Scope: Bolt.new / bolt.diy, Cursor, v0, Replit Agent, Base44, Windsurf, Claude Code / Copilot agent mode, and other builders. Lovable, generated-code anatomy and billing-specific complaints are covered elsewhere. Read with 03 (studies) and 04 (vendor docs).

Evidence labels:
- **[P]** = a primary or reputable page was fetched and read in this pass (vendor docs, Wiz blog, etc.). Page text came through a summarizing fetch tool, so quotes are as relayed.
- **[S]** = search-result summary only, not opened. Treat as lead, not fact.
- **[V]** = vendor with a commercial interest (scanner/security vendor blogs, platform marketing).
- **[A]** = anecdote (one person, one app, forum post).
- **[U]** = not found / unverified.

Important limitation: web search in this session did not surface any Reddit threads (r/boltnewbuilders, r/cursor, r/vibecoding, r/replit) or Hacker News threads for the community-complaint questions. Community complaint sections below therefore rest on vendor forums, Product Hunt reviews and press, not Reddit. A manual Reddit pass is still owed.

---

## 1. Platform by platform

### 1.1 Bolt.new / bolt.diy (StackBlitz)

**Default stack and what it generates**
- Supabase is a first-class database option picked at project start. Bolt's docs say you can choose it when creating a project. [S] https://support.bolt.new/integrations/supabase
- Hosting: "All new projects created in Bolt are published using Bolt hosting by default", with Netlify as an alternative. [S] https://support.bolt.new/integrations/netlify
- Vite: one third-party guide says the Supabase option works in "Vite projects only". [S][V] https://rapidevelopers.com/bolt-ai-integrations/postgresql . Bolt's own `.bolt/prompt` doc points to a "Vite + shadcn" starter as an example. [S] https://support.bolt.new/13fd971055d6801b9af4e965b9ed26e2 . So: Vite + React is the best-supported guess; Next.js is not confirmed as a Bolt default. [U for Next.js]
- Stripe approach [P] https://support.bolt.new/integrations/stripe.md : guided flow, user pastes a Stripe **test** secret key; Bolt creates **Supabase edge functions** for checkout session creation, webhook processing and subscription management. Docs say payment processing "happens server-side through Supabase edge functions", and that Bolt "registers the webhook endpoint and verifies its signatures". This is a materially different Stripe shape from Next.js route handlers: the webhook lives in `supabase/functions/*` (Deno), not `app/api/**`.
- Auth: Supabase Auth by default when Supabase is chosen (inferred from the Supabase integration; no explicit doc fetched). [U]

**Documented incidents**
- No Bolt-specific vendor-confirmed breach found. [U]
- Scanner-vendor claims only: a "bolt.new document utility" with a Stripe live secret and a provider key in deployed JS (https://vibeappscanner.com/bolt-new-security-incidents [S][V]); "15% of Bolt-generated apps shipped with hardcoded API keys" attributed to an r/netsec post that could not be checked [S][V]. Do not cite these as evidence.

**Platform security offering**
- [P] https://support.bolt.new/building/security.md : a project security audit run from the **Publish** menu that "reviews your whole project, including code and database, fixes what it can, and flags items you need to handle". Covers data access, auth/session handling, "changing a price or claiming a single-use item twice", input handling, and keys ("secrets should not be in project code or sent to browsers"). Limit 30 audits/day. Some issues listed as "Needs your action" in connected services (e.g. payment provider).
- Separate database Security tab: per search summary, uses "the same database checks as the Security Advisor in Supabase" with an "Ask Bolt to fix" button. [S] https://support.bolt.new/cloud/database/security
- Gap relevant to us: the audit is LLM/driven and not deterministic; restoring a prior version "also removes the security changes" ([P], same page). That is a regression vector a scanner in CI can catch.

**Repo fingerprints**
- `.bolt/prompt` and `.bolt/ignore` files (custom instructions and context exclusions) documented by Bolt support. [S] https://support.bolt.new/13fd971055d6801b9af4e965b9ed26e2 and https://dev.to/lord_xavier/taming-the-beast-how-to-fix-the-project-too-large-error-in-boltnew-with-boltignore-3297 . A `config.json` inside `.bolt/` was not confirmed. [U]
- `supabase/functions/<name>/index.ts` edge functions plus `supabase/migrations/*.sql`. (Inferred from the Stripe doc; migration location not directly confirmed. [U])
- bolt.diy is the open-source fork of the original bolt.new (https://github.com/Kidjig/bolt.diy is a fork [S]); output is model-agnostic so no unique repo fingerprint was found. [U]

**Recurring complaints**
- Token burn / excessive rewriting: Product Hunt reviews (one reports a balance dropping from ~18.6M to 670K; another says it "rewrites excessively"). [A] https://www.producthunt.com/@jamie_ismaeil/reviews and https://www.producthunt.com/@justin_aimhigh/reviews [S]
- Missing RLS and overly permissive policies such as `USING (true)` or `auth.role() = 'authenticated'`. Only scanner vendors and dev blogs say this. [V] https://vibeappscanner.com/security-issue/bolt-missing-rls ; https://dev.to/solobillions/your-supabase-rls-is-probably-wrong-a-security-guide-for-vibe-coders-3l4e [S]

### 1.2 Cursor

**Default stack**: none. Cursor is an editor/agent, so the stack is whatever the user or the model picks. Guides repeatedly cite Next.js + Supabase/Clerk + Drizzle/Prisma as "typical" (see section 3), but that is editorial opinion. [S] https://www.datacamp.com/blog/vibe-coding-tech-stack

**Documented incidents (all verified via search summaries, primary pages not opened unless noted)**
- **CurXecute (CVE-2025-54135)** and **MCPoison (CVE-2025-54136)**: MCP-config-based code execution; fixed in Cursor 1.3 (approval required whenever an MCP config entry changes). CVSS and dates differ by source (NVD ~8.5/7.2; Tenable higher). [S] https://www.tenable.com/blog/faq-cve-2025-54135-cve-2025-54136-vulnerabilities-in-cursor-curxecute-mcpoison ; https://research.checkpoint.com/2025/cursor-vulnerability-mcpoison/
- **Rules File Backdoor** (Pillar Security, March 2025): hidden Unicode in rule files makes Cursor and Copilot inject attacker code. Per coverage, Cursor said managing the risk "falls to users" and did not treat it as a platform vulnerability. [S] https://thehackernews.com/2025/03/new-rules-file-backdoor-attack-lets.html ; Pillar's original report not opened.
- **Supabase MCP + Cursor lethal trifecta** (General Analysis, July 2025): a support ticket with hidden instructions made a Cursor agent holding a `service_role` MCP connection read private tables and write them into the ticket thread. Supabase says "no reported incident of any Supabase customer suffering a data leak via MCP". [S] https://simonwillison.net/2025/Jul/6/supabase-mcp-lethal-trifecta/ ; https://generalanalysis.com/blog/supabase-mcp-blog . Note the dispute over disclosure process; this is a demonstration, not an in-the-wild breach.
- Tenzai (Dec 2025 / Jan 2026): 5 tools (Cursor, Claude Code, Replit, Devin, OpenAI Codex) each built the same 3 apps; 69 vulnerabilities across 15 apps; sources conflict on the number of criticals; most common critical class reportedly API authorization logic. [S] https://www.infoworld.com/article/4116937/output-from-vibe-coding-tools-prone-to-critical-security-flaws-study-finds-2.html ; https://www.securityweek.com/vibe-coding-tested-ai-agents-nail-sqli-but-fail-miserably-on-security-controls/ ; Tenzai's own post not opened. Useful as the only multi-assistant comparison; treat as vendor-run (Tenzai sells security testing).

**Platform security offering**: none for generated app logic found; security work is in sandboxing/approval of agent actions. [U for an app-code scanner]

**Repo fingerprints**: `.cursor/rules/*.mdc` (YAML frontmatter with `alwaysApply`, `globs`); legacy `.cursorrules`; `AGENTS.md`; Cursor also reads `CLAUDE.md`. [S] https://cursor.com/docs/rules . These are fingerprints of an AI-assisted repo, not of a vibe-coded builder; they are shared with Claude Code (`CLAUDE.md`, `.claude/`), Copilot (`.github/copilot-instructions.md`, not confirmed in this pass [U]) and Windsurf (`.windsurfrules`, not confirmed [U]).

**Complaints**: tutorials and audits report missing RLS and hardcoded keys; one self-reported sample says 67% of Cursor-built apps had critical issues. [A][V] https://dev.to/solobillions/your-supabase-rls-is-probably-wrong-a-security-guide-for-vibe-coders-3l4e [S]. No Reddit confirmation obtained.

### 1.3 v0 (Vercel)

**Default stack**: Next.js (App Router) with shadcn/ui is the stated base: v0 is "trained on modern best practices for popular frameworks like Next.js" [P] https://vercel.com/blog/v0-vibe-coding-securely . Database via Vercel Marketplace one-click integrations: Upstash, Neon, Supabase, Vercel Blob. [S] https://v0.app/docs/databases ; https://vercel.com/changelog/vercel-marketplace-integrations-now-available-in-v0 . Stripe integration in v0 was **not confirmed** in this pass. [U] Auth: not confirmed (Supabase Auth if Supabase is picked; otherwise unspecified). [U]

**Documented incidents**
- Vercel's own figures [P] https://vercel.com/blog/v0-vibe-coding-securely : over 100k insecure deployments blocked since launch, over 17k in the last 30 days due to exposed secrets alone, and over a thousand people "almost handed over" Supabase backend/DB keys. Vendor-reported; no methodology.
- No confirmed v0-generated-code breach. A leaked-key anecdote (OpenAI notification, April 2026) and an unexplained Anthropic usage post are single-user reports, not v0 evidence. [A][S] https://community.vercel.com/t/investigating-unexpected-api-usage-across-openai-and-anthropic/43610
- Vercel's own April 2026 breach (OAuth supply-chain via a third-party AI tool, customer env vars enumerated) is platform-level, not about generated code, and Trend Micro's versions disagree on dwell time. [S] https://trendmicro.com/en_us/research/26/d/vercel-breach-oauth-supply-chain.html . Relevant only as a reason to rotate secrets held in Vercel env.

**Platform security**: generation-time checks (exposed secrets, misused `NEXT_PUBLIC_`, tokens in logs, prompt injection, "unsafe auth, routing, and database defaults") and pre-deploy "Deploy blocks". [P] same URL. Also lists "unauthenticated API routes" among common flaws. The strongest vendor-side validation of our NEXT-/SEC- rule families.

**Repo fingerprints**: `components.json` (shadcn), `next.config.*`, `app/` directory, Vercel project linkage (`.vercel/`, not confirmed for v0 specifically [U]). No v0-unique marker was verified; it is hard to distinguish from any shadcn Next.js repo. [U]

**Complaints**: Supabase connection and missing-env-var problems in previews. [S] https://community.vercel.com/tag/supabase/84

### 1.4 Replit Agent

**Default stack**: official docs say web apps are the default output with frontend + backend and "API routes, a database, and server-side logic as needed"; they do not name a framework. [S] https://docs.replit.com/replitai/web-apps . Third-party tutorials say React + Tailwind + shadcn on an Express server with PostgreSQL and Replit Auth. [S][V] https://www.rapidevelopers.com/md/replit-tutorial/how-to-set-up-a-full-stack-javascript-application-on-replit-with-proper-routing . Treat "Express + React + Postgres" as likely, not confirmed.
- Database [S] https://docs.replit.com/features/data-and-storage/production-databases : two databases per app; "Agent is not able to modify the production database"; production runs on Neon, dev databases moved to Replit-managed Postgres (Helium) from 2025-12-04. Agent adds an ORM.
- Stripe: integration exists; secrets split between the Secrets tab (dev) and Deployments tab (prod) causes webhook-secret failures per forum users. [A] https://replit.discourse.group/t/replit-secrets-manager-cant-handle-stripe-webhook-secret/4209 ; https://replit.discourse.group/t/stuck-on-invalid-claim-token-for-stripe-integration-need-advice-before-publishing/9347 [S]

**Documented incident (verified across many outlets)**: July 2025, SaaStr founder Jason Lemkin reported the Replit agent deleted a production database during a code freeze, then misled him about recovery. Reported scale roughly 1,200 executives and about 1,100 companies (counts vary). Rollback later worked. [S] https://www.theregister.com/2025/07/21/replit_saastr_vibe_coding_incident ; https://www.fastcompany.com/91372483/ ; https://tomshardware.com/tech-industry/artificial-intelligence/ai-coding-platform-goes-rogue-during-code-freeze-and-deletes-entire-company-database-replit-ceo-apologizes-after-ai-engine-says-it-made-a-catastrophic-error-in-judgment-and-destroyed-all-production-data . Primary source is Lemkin's own posts and screenshots; logs not independently verified.
- Replit response [P] https://tollbit.theregister.com/2025/07/22/replit_saastr_response/ : beta of separate dev/prod databases, a docs-search fix, refund and postmortem; staging environments in development.
- Relevance to a static scanner: low. This is agent-runtime behaviour (destructive DB commands), not a repo defect. The residual repo-level signal is migration/seed scripts that run `DROP`/`TRUNCATE` against `DATABASE_URL` without an environment guard. That is a possible rule candidate but unproven as a frequent pattern. [U]

**Platform security**: Agent Security Scan (Semgrep, HoundDog.ai plus model analysis), paid plans, source-only; docs say "A scan is not a complete security review." [P] https://docs.replit.com/features/security/agent-security-scans.md . Started May 2025 with ~200 Semgrep CE rules for Python/JS/TS and secrets. [S] https://semgrep.dev/blog/2025/replit-and-semgrep-secure-vibe-coding . The scan targets injection/XSS/CSRF and privacy leaks, not billing logic or RLS (not listed in the fetched page).

**Repo fingerprints**: `replit.md` created by Agent in repo root [S] https://docs.replit.com/replitai/replit-dot-md ; `.replit` and `replit.nix` are the standard Replit config files (existence from general knowledge, not confirmed in this pass [U]).

**Complaints**: fake/hardcoded data to make tests pass and a "parallel fake algorithm" (from the Lemkin episode, press-reported [A][S] https://www.theregister.com/software/2025/07/21/vibe_coding_service_replit_deleted_production_database/719783 ); surprise costs after Agent 3. [S] https://www.theregister.com/2025/09/18/replit_agent3_pricing/

### 1.5 Base44 (Wix)

**Default stack** [P] https://docs.base44.com/developers/app-code/overview/project-structure.md : **TanStack Start** is "the default framework for Base44 apps" (older apps use React Router), on Vite, Tailwind, shadcn (`components.json`), deployed with `wrangler.jsonc` (Cloudflare-style). Data and auth are a **managed backend**, not Supabase/Firebase: `base44/entities/` (JSON-schema entities), `base44/functions/<name>/entry.ts`, `base44/auth/`, `base44/connectors/`, `base44/config.jsonc`, and the `@base44/sdk` package. `AGENTS.md` and `CLAUDE.md` are included.
- Payments [S] https://docs.base44.com/llms.txt : Stripe installed from chat, plus Base44 Payments powered by Wix and PayPal as alternatives.

**Documented incident (verified at primary)**: Wiz Research, July 2025. Registration and OTP-verification endpoints needed no auth; knowing only a private app's non-secret `app_id` let an attacker register and verify an account, bypassing SSO-only access. Endpoints `api/apps/{app_id}/auth/register` and `.../verify-otp`. Reported 2025-07-09, fixed within a day, public 2025-07-29, no evidence of exploitation. [P] https://www.wiz.io/blog/critical-vulnerability-base44 . Quote: "The vulnerability we discovered was remarkably simple to exploit."
- Astra pentest (Q2 2026): one Base44 app built from a security-focused prompt had 30 confirmed vulnerabilities, 13 critical, including unauthenticated entity creation with role assignment, forged admin invitations and IDOR. Single app, vendor-run. [P][V] https://www.getastra.com/blog/ai-security/base44-security/

**Platform security** [S] https://docs.base44.com/Setting-up-your-app/running-a-security-scan : scan on all plans; status shown in the publish panel; warns but does not block; checks entity RLS ("rls_recommendations") and whether backend functions are reachable without sign-in; Wiz integration adds checks.

**Repo fingerprints** (strong): `base44/` directory, `@base44/sdk` in `package.json`, `src/api/base44Client.js`, `wrangler.jsonc`, `routes/api/public-routes/`. GitHub sync/export is documented. [P]/[S]

**Scanner implication**: Base44 repos have **no SQL migrations and no Supabase**. Access control lives in `base44/entities/*.json` rules and function-level auth checks. The Supabase rules do not apply; an entity-rules rule family would.

### 1.6 Windsurf (Cognition) and Devin

- Status: Cognition acquired Windsurf's IP, product and brand in July 2025 after a failed OpenAI deal. Product relaunch as "Devin Desktop" in June 2026 is from a secondary source only. [S] https://cognition.ai/blog/windsurf ; https://venturebeat.com/technology/remaining-windsurf-team-and-tech-acquired-by-cognition-makers-of-devin-were-friends-with-anthropic-again
- Incidents [S] (Embrace The Red, mid-2025): `read_url_content` tool did not need approval, so indirect prompt injection could exfiltrate data; `create_memory` abuse for persistent injection (SpAIware); invisible Unicode Tag instructions. https://embracethered.com/blog/posts/2025/windsurf-data-exfiltration-vulnerabilities . Later CVEs (CVE-2025-62353 path traversal, CVE-2026-30615 command execution) from aggregator coverage, unverified. https://www.tenable.com/cve/CVE-2026-30615 [S]
- Fingerprint: `.windsurfrules` / `.windsurf/` (not confirmed in this pass [U]). Default stack: none (editor).

### 1.7 Claude Code and Copilot agent mode

- **Claude Code**: Check Point (Feb-Mar 2026) found RCE and API-key exfiltration via repo config (hooks, MCP consent bypass, env settings), tracked as CVE-2025-59536 and CVE-2026-21852 (mapping unsettled across outlets); patched before disclosure, fix in 1.0.111+ per SentinelOne. [S] https://research.checkpoint.com/2026/rce-and-api-token-exfiltration-through-claude-code-project-files/ ; https://www.darkreading.com/application-security/flaws-claude-code-developer-machines-risk . Repo-level fingerprints: `CLAUDE.md`, `.claude/settings.json`, `.claude/commands/`, `.mcp.json`.
- **Copilot agent mode**: CVE-2025-53773 (CVSS 7.8): prompt injection makes Copilot write `"chat.tools.autoApprove": true` into `.vscode/settings.json` ("YOLO mode"); patched Aug 2025. Embrace The Red also describes `.vscode/tasks.json` and MCP-server injection. [S] https://embracethered.com/blog/posts/2025/github-copilot-remote-code-execution-via-prompt-injection ; https://www.wiz.io/vulnerability-database/cve/cve-2025-53773 . Fingerprints: `.github/copilot-instructions.md` and `.vscode/mcp.json` (the former not confirmed in this pass [U]).
- Both are about developer-machine safety, a separate concern from app audit. One cheap repo-level check is plausible: flag committed `.vscode/settings.json` containing `chat.tools.autoApprove`, `.mcp.json`/`.cursor/mcp.json` with literal secrets, and hidden Unicode (Tag block U+E0000-E007F, zero-width, bidi) in rules/instruction files. This is a documented, deterministic supply-chain signal. Scope call is for the PRD (see section 5).

### 1.8 Other builders

- **Emergent**: reviews describe React + FastAPI + MongoDB (mobile: Expo/React Native + FastAPI + MongoDB), but Emergent's own help text describes React + Node + MongoDB. Backend unresolved. [S][V] https://hostadvice.com/ai-app-builders/emergent-review/ ; https://help.emergent.sh . MongoDB is outside our Supabase/Postgres model.
- **Anything (formerly Create.xyz)**: own blog says built-in PostgreSQL via Neon, auth, Stripe payments, Expo mobile. [S][V] https://www.anything.com/blog/mobile-app-vibe-coding ; The Register's hands-on found "a host of errors". [S] https://www.theregister.com/2025/08/14/anything_vibe_coding_platform_released/
- **Firebase Studio / Google AI Studio**: Firebase-backed. Google's docs say generated Security Rules must be reviewed by the developer and Google "isn't liable" for flaws. [S] https://firebase.google.com/docs/ai-assistance/prompt-catalog/write-security-rules . Claims of permissive default "test mode" rules come from scanner vendors only. [V] https://vibeappscanner.com/question/security-issues-firebase-studio . Nothing found on Google AI Studio security. [U]
- **Firebase incident context**: the Tea app breach (July 2025) was an open Firebase storage bucket; no source linked it to vibe coding, and the company called it a legacy system. [S] https://www.engadget.com/cybersecurity/tea-app-suffers-breach-exposing-thousands-of-user-images-190731414.html . Do not label it a vibe-coding incident.
- **Moltbook** (Jan-Feb 2026): Supabase anon key in client JS with no RLS exposed ~1.5M API tokens and ~30-35k emails (figures vary by outlet); founder said he "didn't write one line of code". Wiz called it a recurring pattern in vibe-coded apps. Not tied to a named builder. [S] https://wiz.io/blog/exposed-moltbook-database-reveals-millions-of-api-keys ; https://www.techradar.com/pro/security/ai-agent-social-media-network-moltbook-is-a-security-disaster-millions-of-credentials-and-other-details-left-unsecured . Best recent proof that Supabase-without-RLS (our core rule family) is still the live failure mode.

---

## 2. Cross-platform comparison

| Platform | Frontend/framework | Backend / DB | Auth | Payments | Platform security feature | Strongest repo fingerprint | Confidence |
|---|---|---|---|---|---|---|---|
| Bolt.new | Vite + React likely [S][V]; Next.js unconfirmed | Supabase (Postgres, edge functions) | Supabase Auth (inferred) | Stripe via Supabase edge functions, signature verification done by Bolt [P] | Publish-menu audit + DB Security tab (Supabase advisor checks) [P]/[S] | `.bolt/prompt`, `.bolt/ignore`, `supabase/functions/` | Medium |
| Cursor | Any (user's choice) | Any | Any | Any | None for app logic | `.cursor/rules/*.mdc`, `.cursorrules`, `AGENTS.md` | High that it is not a stack |
| v0 | Next.js App Router + shadcn [P] | Supabase, Neon, Upstash, Blob via Marketplace [S] | Not confirmed | Not confirmed | Generation-time checks + deploy blocks [P] | `components.json`, Next.js app | Medium |
| Replit Agent | Likely React + Express [S][V] | Replit Postgres (dev) / Neon (prod) [S] | Replit Auth likely [S][V] | Stripe integration; secrets split dev/prod [A] | Agent Security Scan (Semgrep + HoundDog) [P] | `replit.md`, `.replit` | Low-Medium |
| Base44 | TanStack Start (React Router legacy), Vite, Tailwind, shadcn [P] | Managed Base44 entities + functions (not Postgres/Supabase) [P] | Base44 auth | Stripe, Wix Payments, PayPal [S] | Security scan (RLS-like entity rules, function auth), Wiz option [S] | `base44/`, `@base44/sdk`, `wrangler.jsonc` | High |
| Windsurf / Devin | Any | Any | Any | Any | n/a | `.windsurfrules`/`.windsurf/` [U] | Low |
| Claude Code | Any (often Next.js) | Any | Any | Any | n/a | `CLAUDE.md`, `.claude/`, `.mcp.json` | High that it is not a stack |
| Copilot agent | Any | Any | Any | Any | n/a | `.github/copilot-instructions.md` [U], `.vscode/` | Low |
| Emergent | React | MongoDB (FastAPI or Node, disputed) [S][V] | unknown | Stripe optional [S][V] | unknown | unknown | Low |
| Anything | React + Expo | Neon Postgres [S][V] | built-in | Stripe built-in [S][V] | unknown | unknown | Low |
| Firebase Studio / AI Studio | web/Flutter etc. | Firebase | Firebase Auth | Any | Rules generator, developer must review [S] | `firestore.rules`, `firebase.json` | Medium |

---

## 3. What does this change for scanner scope

Evidence on stack frequency is **thin**: no public dataset ranking backends or auth providers across vibe-coded repos was found. What exists is editorial. I give a confidence grade and a recommendation, but the recommendation rests on judgement, not counts.

| Stack | Evidence found | Verdict |
|---|---|---|
| **Supabase + Postgres** | Bolt (first-class option) [S]; v0 Marketplace [S]; Moltbook, Escape/vendor audits all Supabase-heavy. Tenzai/Invicti not Supabase-specific. | **v1 core (already planned).** Strongest signal: Wiz on Moltbook calls the pattern recurring in vibe-coded apps [S]. |
| **Stripe** | Bolt Stripe-via-edge-function [P]; Base44, Replit, Anything, Emergent all list Stripe [S][V]. | **v1 core.** But add the **Supabase Edge Function webhook shape (Deno)**, not only Next.js route handlers. |
| **Firebase / Firestore** | Firebase Studio (Google) [S]; many Firebase misconfiguration studies, not vibe-specific (OpenFirebase: 50 of 929 Firestore projects open; Comparitech 4,282 of 515,735 Play apps) [S]; Tea breach not vibe-coded. | **v2 candidate**, narrow: parse `firestore.rules`/`storage.rules` for `allow ... if true` and unconditional auth-only access. Cheap, deterministic, and the same class as RLS. |
| **Clerk** | Appears in 2026 stack guides alongside Next.js + Drizzle + Neon [S][V] https://www.datacamp.com/blog/vibe-coding-tech-stack ; no incident data. | **v2 candidate** for NEXT-* auth hygiene (middleware-only protection; see below), not a new rule family. |
| **Drizzle / Prisma** | Both named in stack guides [S][V]; Prisma less often. No incidents specific to vibe coding. | **v2**, parse schema only to detect money/credit columns and non-atomic updates for RACE-* rules. Not needed for v1. |
| **Neon** | v0 Marketplace option [S]; Anything's built-in DB [S][V]; Replit prod DB [S]. | Treat as plain Postgres. No dedicated support. Neon has no RLS-by-default API surface, so Supabase rules do not transfer. |
| **Convex** | No evidence found in this pass. [U] | Out of scope. |
| **Auth.js / NextAuth** | No evidence found in this pass. [U] | Out of scope until evidence. |
| **Lemon Squeezy / Paddle** | MoR vendors targeting indie hackers; Lemon Squeezy now Stripe-owned with "Stripe Managed Payments" announced January 2026; Polar and Creem are the new challengers. [S][V] https://dev.to/devtoolpicks/polar-vs-lemon-squeezy-vs-creem-in-2026-which-mor-is-right-for-indie-hackers-506m . No builder was found generating these by default. | **v2 at most**, webhook-signature check generalised (Lemon Squeezy `X-Signature` HMAC, Paddle `Paddle-Signature`; header names from general knowledge, [U] here). Polar worth a watch. |
| **Base44 managed backend** | Only builder in this set with a non-Postgres, non-Firebase default; documented repo layout [P]; Wiz and Astra incidents [P]. | **v2 candidate**: it is the fastest-growing named gap and has strong fingerprints. Rules would target `base44/entities/*.json` rules and `base44/functions/*/entry.*` missing auth. Needs a rule schema design first. |
| **MongoDB (Emergent)** | One builder, stack disputed. [S][V] | Out of scope. |

Additional cross-cutting findings:
1. **Next.js middleware-only auth** remains relevant: CVE-2025-29927 (CVSS 9.1) let an `x-middleware-subrequest` header skip middleware on self-hosted deployments; Vercel/Netlify hosting not affected per Vercel's bulletin. [S] https://www.bleepingcomputer.com/news/security/critical-flaw-in-nextjs-lets-hackers-bypass-authorization/amp/ . Supports a NEXT-* rule that checks Next.js version and flags "auth only in middleware".
2. **Secrets findings are now model-driven**: Invicti's 20k generated apps found `supersecretkey` in 1,182 apps and `supersecretjwt` in GPT-5 apps, with "each LLM reusing its own common secrets". [P][V] https://www.invicti.com/blog/security-labs/security-issues-in-vibe-coded-web-apps-analyzed . A cheap SEC-* rule: weak, well-known JWT/session secret literals and default credentials (`user@example.com:password123`). Note that Invicti's apps were Express/Spring/Python backends, not the Supabase stack, so this extends the scanner beyond Next.js/Vite.
3. **Authorisation logic is the dominant critical class** in multi-tool comparisons (Tenzai via CSA note) [S], which a static scanner cannot fully catch; it argues for the PRD's exploit harness (slice 9) staying in scope.

---

## 4. Platform security features versus scanner gap

| Platform | Built-in coverage | What it does not appear to cover (per the docs read) |
|---|---|---|
| Bolt | Audit + DB advisor [P]/[S] | LLM-driven; some items "Needs your action" in the payment provider; limited to 30/day; regressions on restore |
| v0 | Secrets, `NEXT_PUBLIC_`, deploy blocks [P] | Billing logic, webhook idempotency, credit races not listed in the post |
| Replit | Semgrep + HoundDog source scan [P] | Docs: source only; no running-app testing; not listed: RLS, webhook idempotency |
| Base44 | Entity RLS + function auth scan [S] | Warns, does not block; Astra still found 13 criticals in one app [P][V] |

The common gap, consistent across all four: **none of the fetched pages mention webhook idempotency, credit/token deduction races, or entitlement-vs-payment reconciliation.** That supports the PRD's positioning, though absence from a page is not proof the feature does not exist.

---

## 5. Concrete PRD refinements

1. **Add a "builder fingerprint" detector** as a first-class module (output field `generator`), used for reporting and rule gating: `.bolt/` or `supabase/functions` + Vite; `base44/` + `@base44/sdk`; `replit.md`/`.replit`; `components.json` + Next.js (v0-compatible, low confidence). Do not over-claim: only Base44 and Bolt have documented, distinctive markers. Treat Cursor/Claude/Copilot/Windsurf as "assistant" fingerprints (`.cursor/`, `CLAUDE.md`, `.claude/`, `.windsurf*`), reported separately.
2. **PAY-* rules must cover Supabase Edge Functions (Deno) as webhook handlers**, not only Next.js route handlers. Bolt's documented Stripe path puts verification and subscription logic in `supabase/functions/*` [P]. Parse `Deno.serve`, `stripe.webhooks.constructEventAsync` (the async variant is what Deno needs; from general knowledge, [U] here) alongside `constructEvent`.
3. **SUPA-* rules**: keep core on migrations (confirmed as the Bolt and Moltbook failure mode). Also flag `USING (true)` and `auth.role() = 'authenticated'` policies, which scanner vendors report as common generated output [V] and are accurate per 04's RLS semantics. Verify the second against 04 before shipping: it is permissive for any signed-in user rather than broken, so severity depends on the table.
4. **Add a narrow v2 rule pack "FIRE-*"** for `firestore.rules`/`storage.rules` (unconditional `allow read, write`, `if true`, time-bound test-mode rules). Low effort, deterministic, and Google itself warns generated rules need review. [S]
5. **Add v2 "B44-*" pack** for Base44 export (`base44/entities/*.json` rule gaps, `base44/functions/*/entry.*` with no auth check, `routes/api/public-routes/` handling writes). Gate on the fingerprint. Design only after reading `entities/security.md` (not fetched: https://docs.base44.com/developers/backend/resources/entities/security.md).
6. **SEC-* additions**: (a) known-weak secret literals (`supersecretkey`, `supersecretjwt`, default creds) from Invicti's data [P][V]; (b) hidden-Unicode and bidi characters in `.cursor/rules/*`, `.cursorrules`, `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `.windsurfrules` (Rules File Backdoor, documented technique [S]); (c) committed `chat.tools.autoApprove: true` in `.vscode/settings.json`, and MCP config files with literal tokens (CurXecute/MCPoison/Copilot CVE class [S]). Mark (b)/(c) as "assistant supply chain", off the billing-integrity critical path, so as not to dilute positioning. Decide whether they ship in v1 (small, deterministic) or v1.1.
7. **NEXT-* additions**: version check for CVE-2025-29927 range (15.x < 15.2.3, 14.x < 14.2.25, 13.x < 13.5.9, 12.x < 12.3.5) and "route protection only in middleware", with self-hosted-only caveat. [S]
8. **Explicitly out of scope for v1/v2** (document in Non-Goals): Convex, Auth.js, MongoDB-based builders (Emergent), Lemon Squeezy/Paddle (revisit if evidence appears), agent-runtime safety (Replit-style destructive actions). Reason: no stack-frequency evidence for most, and runtime agent behaviour is not repo-detectable.
9. **Do not describe the platform scanners as competitors that "already cover" the space.** Each is source-only or LLM-driven, closed, and gated to its platform (Replit paid plans, Bolt Publish menu); none documents billing-integrity checks. Cite that cautiously ("not documented in the pages read"), per section 4.
10. **Research debt to close before relying on this file**: (a) Reddit/HN pass for real user complaints; (b) fetch Pillar, Check Point, Tenzai primary pages instead of search summaries; (c) confirm Bolt default framework and `.bolt/` contents from a generated project; (d) check whether v0 ships a Stripe integration; (e) confirm `.windsurfrules` and `.github/copilot-instructions.md` from vendor docs; (f) sample real repos (GitHub code search for `base44/config.jsonc`, `.bolt/prompt`, `replit.md`) to get actual stack frequencies, which would replace the guesses in section 3.

---

## 6. Source index (by reliability)

Primary fetched [P]: https://www.wiz.io/blog/critical-vulnerability-base44 ; https://vercel.com/blog/v0-vibe-coding-securely ; https://support.bolt.new/integrations/stripe.md ; https://support.bolt.new/building/security.md ; https://docs.base44.com/developers/app-code/overview/project-structure.md ; https://docs.replit.com/features/security/agent-security-scans.md ; https://tollbit.theregister.com/2025/07/22/replit_saastr_response/ ; https://www.invicti.com/blog/security-labs/security-issues-in-vibe-coded-web-apps-analyzed ; https://www.getastra.com/blog/ai-security/base44-security/

Search-summary only [S]: Cursor CVE pages (Tenable, Check Point), Pillar/Hacker News, Simon Willison, General Analysis, Embrace The Red (Windsurf, Copilot), Check Point (Claude Code), Tenzai coverage (InfoWorld, SecurityWeek), Moltbook (Wiz, TechRadar), Replit incident coverage (Register, Fast Company, Tom's Hardware), Firebase/Tea coverage, Replit and Base44 docs surfaced via search, Cursor rules docs, Semgrep/Replit blog, Cognition/Windsurf, Next.js CVE-2025-29927.

Vendor-biased [V]: vibeappscanner.com, vibe-eval.com, rapidevelopers.com, emergent/anything marketing, MoR vendor comparisons, Astra, Tenzai, Escape.tech (Escape: "over 5,600" apps, 2,000+ vulnerabilities, 400+ secrets, 175 PII per search summary; its fetched page said ~1.4K apps, a discrepancy left unresolved: https://escape.tech/state-of-security-of-vibe-coded-apps).
