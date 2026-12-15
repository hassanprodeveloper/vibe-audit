# 02. Authoritative Standards and Encyclopedic Reference

Retrieval date: 2026-12-15. Scope: Wikipedia, OWASP, CWE/MITRE, NIST, CISA. Rule IDs refer to PRD.md section 6.
Convention: "(quote)" = verbatim from the fetched page; "(paraphrase)" = my wording; **[UNVERIFIED]** = not confirmed from a primary page in this session.
Method note: pages were read through a summarizing fetch tool, so quotes are as returned by that tool. ASVS 5.0.0 requirement text, the SP 800-53 Rev 5.2.0 catalog (OSCAL JSON) and the CWE definitions were read from primary files and are exact.

---

## 1. Wikipedia background

### 1.1 Insecure direct object reference (IDOR)
URL: https://en.wikipedia.org/wiki/Insecure_direct_object_reference
- Defined as "a type of access control vulnerability in digital security" (quote). It arises when an application uses an identifier to reach an internal object without verifying the user's access (paraphrase).
- Example: `https://example.com/document/1234` with an easily enumerated identifier exposes many records. Complex IDs are still exposed if an attacker obtains them elsewhere (paraphrase).
- The article's only mitigation example is a 2020 US DoD bug fixed by adding a user session mechanism (paraphrase). The article is thin on remediation. Use the OWASP IDOR cheat sheet (section 2.5) for guidance.
- Says IDOR was for years among the OWASP Top 10 and is classed as an access control flaw (paraphrase).
- Directory traversal is described as a special case of IDOR (paraphrase).

### 1.2 Race condition (incl. TOCTOU)
URL: https://en.wikipedia.org/wiki/Race_condition
- A race condition occurs when "the system's substantive behavior is dependent on the sequence or timing of uncontrollable events" (quote). It becomes a bug when one possible outcome is undesirable.
- Check-then-act code can be invalidated if state changes between the check and the use. This gap is a time-of-check to time-of-use (TOCTOU) vulnerability, especially dangerous in security-sensitive code (paraphrase).
- Attackers with access to a shared resource can exploit races for denial of service and privilege escalation (paraphrase).
- Mitigation: "Using mutual exclusion can prevent race conditions" (quote). Critical sections or locks are the general remedy.
- Notable incidents cited: Therac-25 and the 2003 North American blackout alarm failure (paraphrase). Not relevant to this tool's audience.

### 1.3 Row-level security
- **GAP:** https://en.wikipedia.org/wiki/Row-level_security did not resolve to a distinct RLS article. The fetch returned the "Data control language" article (GRANT/REVOKE/DENY), so it appears to redirect there. Wikipedia is not a usable RLS source. Use the PostgreSQL documentation instead (primary source, below).
- PostgreSQL docs, https://www.postgresql.org/docs/current/ddl-rowsecurity.html :
  - "If no policy exists for the table, a default-deny policy is used, meaning that no rows are visible or can be modified." (quote). Relevant to SUPA-002 (RLS on, no policies).
  - "Superusers and roles with the BYPASSRLS attribute always bypass the row security system... Table owners normally bypass row security as well, though a table owner can choose to be subject to row security with ALTER TABLE ... FORCE ROW LEVEL SECURITY." (quote)
  - Without an explicit WITH CHECK, a policy "implicitly provides a WITH CHECK clause identical to its USING clause" (quote). "Separate expressions may be specified" (quote). Relevant to SUPA-002/003 write-path checks.
  - Policies combine with OR (permissive, default) or AND (restrictive) (paraphrase).
  - "Disabling row security does not remove any policies... they are simply ignored." (quote)
  - Views and `security_invoker` are NOT covered on that page. The statement that views bypass RLS unless `security_invoker = true` (PG 15+) is **[UNVERIFIED]** here. Check the CREATE VIEW docs before adding a rule.

### 1.4 Idempotence
URL: https://en.wikipedia.org/wiki/Idempotence
- An idempotent operation "can be repeated or retried as often as necessary" without unintended effects (quote).
- Per the HTTP standard, GET, PUT and DELETE "should be implemented in an idempotent manner," while POST need not be (quote). Placing an order is the classic non-idempotent example.
- "Idempotence is not closed under sequential composition" (quote): chaining idempotent steps does not guarantee an idempotent whole. Relevant to multi-step webhook handlers.
- In event processing, idempotence means the same event delivered more than once yields the same outcome (paraphrase). This is the PAY-003 rationale.
- Primary-source corroboration: RFC 9110 section 9.2.2 (https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods): a method is idempotent if "the intended effect on the server of multiple identical requests with that method is the same as the effect for a single such request. Of the request methods defined by this specification, PUT, DELETE, and safe request methods are idempotent." (quote, exact via rfc9110.txt). POST is not on that list.
- IETF `Idempotency-Key` header: draft-ietf-httpapi-idempotency-key-header-09, last updated 2026-11-21, expires 25 May 2027, still an Internet-Draft with no intended RFC status listed (https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/). Not an RFC as of retrieval. Cite as "draft" only.

### 1.5 Webhook
URL: https://en.wikipedia.org/wiki/Webhook
- Webhooks are "user-defined HTTP callbacks" (quote): the source sends an HTTP request to a configured URL when an event occurs.
- Senders may include an HMAC signature header, computed from a shared secret, so the receiver can confirm authenticity and reject spoofed POSTs (paraphrase). The Standard Webhooks spec also supports asymmetric Ed25519 signatures (paraphrase).
- The request timestamp should be checked so a captured, resent request is rejected (paraphrase). This is the replay angle (CWE-294).
- The article does not cover retry behavior. Take retry/duplicate semantics from the vendor docs (out of scope here).

### 1.6 Rate limiting
URL: https://en.wikipedia.org/wiki/Rate_limiting
- "Rate limiting is used to control the rate of requests sent or received" (quote). It can "prevent DoS attacks" and "limit web scraping" (quote).
- Algorithms named: token bucket, leaky bucket, fixed window counter, sliding window log, sliding window counter (paraphrase; the article does not explain them).
- Servers that detect too many requests can respond with HTTP 429 (paraphrase).
- Caveat: per-IP limiting can block many legitimate users behind one NAT address (paraphrase). Relevant for LLM-002 guidance (key by user id, not only IP).

### 1.7 Broken access control
- https://en.wikipedia.org/wiki/Broken_access_control returned HTTP 404. No dedicated article. Use OWASP A01 (section 2.1).

---

## 2. OWASP

### 2.1 OWASP Top 10, 2021 and 2025
- **2021 A01 Broken Access Control** (https://top10.owasp.org/2021/A01_2021-Broken_Access_Control): moved up from 5th to 1st; 34 mapped CWEs; incidence rate max 55.97%, average 3.81%; max coverage 94.55%, average coverage 47.72%; 318,487 total occurrences; 19,013 CVEs. It "has the most occurrences in the contributed dataset" (quote).
- **2025 edition exists.** Categories (https://top10.owasp.org/2025/0x00_2025-Introduction): A01 Broken Access Control, A02 Security Misconfiguration, A03 Software Supply Chain Failures, A04 Cryptographic Failures, A05 Injection, A06 Insecure Design, A07 Authentication Failures, A08 Software or Data Integrity Failures, A09 Security Logging & Alerting Failures, A10 Mishandling of Exceptional Conditions.
  - The intro page states neither "final" nor "release candidate" and gives no date. A news report says the list was published in November 2025 with the write-up still in preview (https://www.theregister.com/2025/11/11/new_owasp_top_ten_broken/). Search results disagreed on final status. Treat the edition as **published; finality of text [UNVERIFIED]**. Cite as "OWASP Top 10:2025".
- **2025 A01 stats** (https://top10.owasp.org/2025/A01_2025-Broken_Access_Control): 40 CWEs mapped; max incidence 20.15%, average 3.74%; 1,839,701 occurrences; 32,654 CVEs. The mapped list includes CWE-200, 285, 284, 639, 862, 863, 732, 540, 552, 918 (SSRF) and 352 (CSRF).
  - A search summary claimed SSRF (2021 A10) was merged into A01:2025. The A01 page itself lists CWE-918 among its mapped CWEs, which is consistent with a merge, but it does not state the merge in the text I read. Treat the merge claim as **[UNVERIFIED]**.
  - Caution: "20.15% max incidence" (2025) versus "55.97%" (2021) reflects a different methodology and dataset. Do not present as an improvement trend.
- A01 prevention (same pages; quotes/paraphrase): "Except for public resources, deny by default"; build access control once and reuse it; "enforce record ownership"; enforce business limits in domain models; log access-control failures; rate limit API and controller access; include access control tests. These directly match SUPA-001/003 (deny by default, record ownership).
- A02:2025 Security Misconfiguration is the natural home for SEC-004/005 (committed `.env`, secrets in build output).

### 2.2 OWASP API Security Top 10, 2023
List (https://api-security.owasp.org/editions/2023/en/0x11-t10): API1 Broken Object Level Authorization; API2 Broken Authentication; API3 Broken Object Property Level Authorization; API4 Unrestricted Resource Consumption; API5 Broken Function Level Authorization; API6 Unrestricted Access to Sensitive Business Flows; API7 Server Side Request Forgery; API8 Security Misconfiguration; API9 Improper Inventory Management; API10 Unsafe Consumption of APIs.
- **API1 BOLA** (https://api-security.owasp.org/editions/2023/en/0xa1-broken-object-level-authorization):
  - Attackers change an object ID in the path, query, headers or payload to reach someone else's data (paraphrase).
  - Comparing the session user ID to the requested ID "isn't a sufficient solution" (quote). Check every function that fetches a record from client input.
  - "Prefer the use of random and unpredictable values as GUIDs for records' IDs" (quote). Supplementary only (see IDOR cheat sheet).
- **API4 Unrestricted Resource Consumption** (https://api-security.owasp.org/editions/2023/en/0xa4-unrestricted-resource-consumption/):
  - An API is vulnerable if it lacks limits on CPU, memory, upload size, records per page, and also "a limit on third-party spending" (paraphrase). Worked example: an SMS provider at $0.05/message losing thousands of dollars in minutes; a cloud storage bill rising from about $13 to $8k (paraphrase).
  - Prevention: rate limiting tuned to business needs, server-side validation of parameters controlling returned records, and "Configure spending limits for all service providers/API integrations" (quote). If limits are impossible, configure billing alerts.
  - This is the closest standards text to the LLM-002/003 "denial of wallet" rationale.
- **API6 Unrestricted Access to Sensitive Business Flows** (https://api-security.owasp.org/editions/2023/en/0xa6-unrestricted-access-to-sensitive-business-flows):
  - "An API Endpoint is vulnerable if it exposes a sensitive business flow, without appropriately restricting the access to it." (quote). Examples: buying products, creating posts, making reservations (paraphrase).
  - Mitigations: device fingerprinting, human detection (CAPTCHA), non-human pattern detection, and "Secure and limit access to APIs that are consumed directly by machines" (quote).
  - Fit for credit-purchase and credit-spend flows (PAY-005, RACE-*).
- **API8 Security Misconfiguration** (https://api-security.owasp.org/editions/2023/en/0xa8-security-misconfiguration):
  - Can occur at any layer; includes "insecure default settings" and "unprotected files" (paraphrase). Prevention includes "a repeatable process" for hardening, automated configuration checks, restricted HTTP methods, proper CORS, and error responses that do not return stack traces (paraphrase).

### 2.3 OWASP Top 10 for LLM Applications (2025 edition is current on the project page)
List (https://genai.owasp.org/llm-top-10/): LLM01 Prompt Injection; LLM02 Sensitive Information Disclosure; LLM03 Supply Chain; LLM04 Data and Model Poisoning; LLM05 Improper Output Handling; LLM06 Excessive Agency; LLM07 System Prompt Leakage; LLM08 Vector and Embedding Weaknesses; LLM09 Misinformation; LLM10 Unbounded Consumption.
- **LLM10:2025 Unbounded Consumption** (https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/):
  - Occurs when an LLM application "allows users to conduct excessive and uncontrolled inferences" (quote). Impacts: denial of service, economic loss, model theft, service degradation.
  - Denial of Wallet attacks "exploit the cost-per-use model of cloud-based AI services" (quote), "causing unsustainable costs for the service provider" (quote).
  - Mitigations: input size limits, rate limiting and per-user quotas, timeouts and throttling, resource monitoring/logging, RBAC/least privilege on model access (paraphrase). This maps directly to LLM-002, LLM-003, LLM-004.
- **LLM02:2025 Sensitive Information Disclosure** (https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/): sensitive data includes "credentials" among other categories (paraphrase). Prevention includes least-privilege access controls on data sources and limiting who can view the system preamble. Marginal fit for this tool: include as a reference for "secrets in prompts/system prompts" only if a rule is added.
- **LLM06:2025 Excessive Agency** (https://genai.owasp.org/llmrisk/llm062025-excessive-agency/): root causes are excessive functionality, permissions and autonomy. "Implement authorization in downstream systems rather than relying on an LLM to decide if an action is allowed or not" (quote). Also: require human approval for high-impact actions; minimize tool permissions. No PRD rule covers this yet. Candidate future rule: agent tool handlers (e.g. Vercel AI SDK `tools`) that call Supabase with a service_role client.

### 2.4 OWASP ASVS 5.0.0
Source: ASVS 5.0.0 machine-readable file, https://github.com/OWASP/ASVS/tree/v5.0.0/5.0/docs_en (tag v5.0.0). Released 30 May 2025 at Global AppSec EU Barcelona per search results (https://github.com/OWASP/ASVS, **date [UNVERIFIED] against the OWASP page**). Quotes below are exact requirement text, truncated. Level in brackets.
- V8.2.1 [L1] "Verify that the application ensures that function-level access is restricted to consumers with explicit permissions."
- V8.2.2 [L1] "...data-specific access is restricted to consumers with explicit permissions to specific data items to mitigate insecure direct object reference (IDOR) and broken object level authorization (BOLA)." Primary mapping for SUPA-001..003, 007.
- V8.2.3 [L2] field-level access (BOPLA). Relevant to over-broad Supabase `select *`/column grants.
- V8.3.1 [L1] "...enforces authorization rules at a trusted service layer and doesn't rely on controls that an untrusted consumer could manipulate, such as client-side JavaScript." Relevant to SUPA-007, PAY-006, LLM-004.
- V8.4.1 [L2] multi-tenant cross-tenant controls.
- V13.3.1 [L2] "Verify that a secrets management solution, such as a key vault, is used to securely create, store, control access to, and destroy backend secrets..." V13.3.2 [L2] least privilege on secrets. V13.3.4 [L3] expiry and rotation. V13.1.4 [L3] documented secrets and rotation schedule. Map to SEC-*, SUPA-004.
- V7.2.2 [L1] sessions use dynamically generated tokens, "not using static API secrets and keys."
- V2.3.1 [L1] flows processed "in the expected sequential step order and without skipping steps." PAY-005.
- V2.3.2 [L2] "business logic limits are implemented per the application's documentation." PAY-006, RACE-003, LLM-003.
- V2.3.3 [L2] "transactions are being used at the business logic level such that either a business logic operation succeeds in its entirety or it is rolled back." RACE-001, PAY-003.
- V2.3.4 [L2] "business logic level locking mechanisms are used to ensure that limited quantity resources... cannot be double-booked." RACE-001 (credits are limited-quantity resources).
- V2.4.1 [L2] "anti-automation controls are in place to protect against excessive calls to application functions that could lead to data exfiltration, garbage-data creation, quota exhaustion, rate-limit breaches, denial-of-service..." (truncated). LLM-002, LLM-003.
- V15.4.2 [L3] "checks on a resource's state... and the actions that depend on them are performed as a single atomic operation to prevent time-of-check to time-of-use (TOCTOU) race conditions." RACE-001/004.
- V2.2.2 [L1] input validation enforced at a trusted service layer.
- V13.2.1 [L2] communications between backend components that don't use the user session are authenticated. Nearest fit for webhook sender authentication (PAY-001). **ASVS 5.0 has no webhook-specific requirement that I found**; searching requirement text for "webhook" returned nothing. Mark the mapping as "nearest fit".
- Idempotency: **no ASVS requirement mentions idempotency**. Use V2.3.3 as the nearest fit.

### 2.5 OWASP Cheat Sheets
- **Authorization** (https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html): sections include Enforce Least Privileges, Deny by Default, Validate the Permissions on Every Request, Prefer ABAC and ReBAC over RBAC, Ensure Lookup IDs are Not Accessible Even When Guessed or Cannot Be Tampered With, Create Unit and Integration Test Cases for Authorization Logic. Quotes: "an application should be configured to deny access by default"; "Permission should be validated correctly on every request".
- **IDOR Prevention** (https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html): "even with complex identifiers, access control checks are essential" and "If attackers obtain URLs for unauthorized objects, the application should still block their access attempts" (quotes). Derive the current user from the session and scope lookups to the user's data. Recommends testing with multiple accounts. This is the standards basis for the two-account exploit harness (PRD 6.7).
- **Secrets Management** (https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html): "Many organizations have them hardcoded within the source code in plaintext" (quote, sec. 1); "Centralizing secrets storage reduces secret sprawl" (quote, sec. 2.2); "Automated rotation must be triggered immediately upon suspected compromise" (quote, sec. 2.4); "Consider enabling secrets detection at the developer level" (quote, sec. 8.1); secrets should "Never be logged" (sec. 8.3).
- **Denial of Service** (https://cheatsheetseries.owasp.org/cheatsheets/Denial_of_Service_Cheat_Sheet.html): application-layer attacks "do not have to consume the network bandwidth to be effective" (quote). Controls: rate limiting, request size limits, timeouts, and keeping CPU-heavy work out of the request path (paraphrase). Also states CAPTCHAs "will not help defend against DoS attacks" (quote), so do not suggest CAPTCHA as an LLM-002 fix.
- **REST Security** (https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html): "Return 429 Too Many Requests HTTP response code if requests are coming in too quickly" (quote). API keys help against "excessive bills for bandwidth or compute cycles" (quote) but "Do not rely exclusively on API keys to protect sensitive, critical or high-value resources" (quote). "Non-public REST services must perform access control at each API endpoint" (quote).
- **Transaction Authorization** (https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html): exists, but scoped to second-factor approval of sensitive operations such as wire transfers. Generates and enforces transaction data server-side so the client cannot tamper with it (paraphrase). Only tangentially relevant (PAY-006: server-side amounts). No cheat sheet on idempotency, webhooks or race conditions was checked, so none is cited. **[UNVERIFIED whether a Webhook cheat sheet exists]**.

---

## 3. CWE (MITRE), mapped to PRD rules

Definitions read from https://cwe.mitre.org/data/definitions/N.html (CWE v5.0 pages). Top 25 source: 2025 CWE Top 25 (https://cwe.mitre.org/top25/archive/2025/2025_cwe_top25.html; page "last updated December 15, 2025", no separate release date shown). Ranks as listed on that page.

| CWE | Name | 2025 Top 25 | PRD rules |
|---|---|---|---|
| CWE-862 | Missing Authorization | #4 (13.28) | SUPA-001, SUPA-006, LLM-001 |
| CWE-863 | Incorrect Authorization | #17 (4.14) | SUPA-002, SUPA-003, SUPA-005 |
| CWE-285 | Improper Authorization | not listed | SUPA-002, SUPA-003 (parent class of 862/863) |
| CWE-284 | Improper Access Control | #19 (4.07) | SUPA-001, SUPA-006 (broad parent) |
| CWE-639 | Authorization Bypass Through User-Controlled Key | #24 (2.62) | SUPA-003, SUPA-007 (the IDOR/BOLA CWE) |
| CWE-306 | Missing Authentication for Critical Functionality | #21 (3.47) | LLM-001 (def: functionality that "consumes a significant amount of resources") |
| CWE-798 | Use of Hard-coded Credentials | not in 2025 top 25 | SEC-001, SEC-002, SEC-003, SUPA-004, LLM-005 |
| CWE-522 | Insufficiently Protected Credentials | not listed | SEC-002, SEC-003, SEC-005, SUPA-004 |
| CWE-200 | Exposure of Sensitive Information to an Unauthorized Actor | #20 (4.01) | SEC-003, SEC-005, SUPA-004 |
| CWE-540 | Inclusion of Sensitive Information in Source Code | not listed | SEC-001, SEC-004 |
| CWE-732 | Incorrect Permission Assignment for Critical Resource | not listed | SUPA-006 (public buckets) |
| CWE-250 | Execution with Unnecessary Privileges | not listed | SUPA-004, SUPA-005 |
| CWE-362 | Concurrent Execution using Shared Resource with Improper Synchronization ("Race Condition") | not listed | RACE-001 |
| CWE-367 | Time-of-check Time-of-use (TOCTOU) Race Condition | not listed | RACE-001 |
| CWE-841 | Improper Enforcement of Behavioral Workflow | not listed | PAY-005, RACE-002 |
| CWE-770 | Allocation of Resources Without Limits or Throttling | #25 (2.54) | LLM-002, LLM-003, LLM-004 |
| CWE-400 | Uncontrolled Resource Consumption | not listed | LLM-002, LLM-003 |
| CWE-799 | Improper Control of Interaction Frequency | not listed | LLM-002 |
| CWE-345 | Insufficient Verification of Data Authenticity | not listed | PAY-001, PAY-002, PAY-005 |
| CWE-347 | Improper Verification of Cryptographic Signature | not listed | PAY-001, PAY-002 |
| CWE-294 | Authentication Bypass by Capture-replay | not listed | PAY-003 (replayed webhook events) |
| CWE-602 | Client-Side Enforcement of Server-Side Security | not listed | PAY-006, LLM-004, SUPA-007 |
| CWE-20 | Improper Input Validation | #18 (4.09) | LLM-004, RACE-003 |
| CWE-426 | Untrusted Search Path | not listed | SUPA-005 (search_path hijack; fit is **[UNVERIFIED]**, 426 is not Postgres-specific) |

Notes:
- "not listed" means not in the 25 entries on the 2025 page. Not verified against the "On the Cusp" list.
- CWE-639 definition (quote): "The system's authorization functionality does not prevent one user from gaining access to another user's data or record by modifying the key value identifying the data."
- CWE-367 definition (quote): "The product checks the state of a resource before using that resource, but the resource's state can change between the check and the use in a way that invalidates the results of the check."
- CWE-294 definition (paraphrase): replaying captured traffic to bypass authentication with the same effect as the original message. Using it for webhooks is an analogy: **an analogy, not an official mapping**.
- CWE-200, 285, 284, 639, 862, 863 are all in the OWASP A01:2025 CWE list (section 2.1). CWE-798 is not in that list as read.
- Mapping of rules to CWEs is my judgment, not an official crosswalk.

---

## 4. NIST and CISA

### 4.1 NIST SP 800-218 SSDF v1.1 (Feb 2022, final)
Source: https://csrc.nist.gov/pubs/sp/800/218/final ; task text from https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-218.pdf (read directly).
- **PW.1.1** "Use forms of risk modeling – such as threat modeling, attack modeling, or attack surface mapping – to help assess the security risk for the software." (quote)
- **PW.5.1** "Follow all secure coding practices that are appropriate to the development languages and environment..." Example: validate all inputs, validate and encode outputs. (quote, truncated). SUPA-007, LLM-004.
- **PW.7.1 / PW.7.2** code review and/or code analysis based on secure coding standards, with results recorded and triaged in the workflow or issue tracker (paraphrase). This is the practice a static scanner in CI supports.
- **PW.8.2** "Scope the testing, design the tests, perform the testing, and document the results..." (quote). Supports the exploit harness (PRD 6.7).
- **PW.9.1** "Define a secure baseline... so that the default settings are secure and do not weaken the security functions provided by the platform..." (quote, truncated). SEC-004, SUPA-001.
- **PS.1.1** "Store all forms of code – including source code, executable code, and configuration-as-code – based on the principle of least privilege..." (quote, truncated). SEC-001, SEC-004.
- SSDF v1.2 draft: a project page entry dated 12/17/2025 was reported in search results (https://csrc.nist.gov/projects/ssdf). **Task numbers may change; [UNVERIFIED] on the NIST page.**
- NIST SP 800-218A (July 2024), the generative AI/dual-use foundation model community profile: https://csrc.nist.gov/pubs/sp/800/218/a/final. Targets model and AI system producers, not app developers using an LLM API. Mention only as context. Not a source for LLM-* rules.

### 4.2 NIST SP 800-228, Guidelines for API Protection for Cloud-Native Systems
- Original: June 2025, authors R. Chandramouli (NIST) and Z. Butcher (Tetrate). **The csrc page shows the original was withdrawn on 13 March 2026 and superseded by SP 800-228-upd1** (https://csrc.nist.gov/pubs/sp/800/228/final). Cite the update: https://doi.org/10.6028/NIST.SP.800-228-upd1 (PDF https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-228-upd1.pdf; title page says "Includes updates as of 03-13-2026; see Appendix F"). The update added Table 3 (API risks by risk category, Appendix D) and Table 4 (controls by lifecycle stage, Appendix E).
- Control IDs are "REC-API-n" recommendations. I read the text from the PDF directly. Section numbers other than 3.2.2 (Appendix E lists REC-API-23..26 as "Runtime Advanced", Sec. 3.2.2) were not verified.
  - **REC-API-12** "Authorize the calling user and service for each identity on the request, including whether the calling software system is allowed to access the API endpoint and whether the end user is authorized to take the action on the resource" (quote). Sub-items: 12.1 ABAC for fine-grained authorization; 12.3 "Implement an authorization auditing tool to regularly check for missing or weak authorization mechanisms" (quote), plus tests that identify exposed data. Direct support for a tool like vibe-audit.
  - **REC-API-14** "Authenticate, authorize, then validate in that order" (quote).
  - **REC-API-15** "Enforce limits on API and resource usage"; **15-1** "Rate-limit all API access for all callers... and mitigate the risk of unrestricted resource consumption" (quote); **15-2** apply timeouts to all requests.
  - **REC-API-11** robust authentication; 11-2: at minimum two identities per API call, the calling software and the end user (paraphrase).
  - **REC-API-13** validate each request and response against the API schema before business logic.
  - **REC-API-23** error codes must not allow resource enumeration (e.g. return 403 rather than distinguishing missing from unauthorized). **REC-API-24** block enumeration through rate limiting. Relevant to IDOR hardening.
  - **REC-API-22** payload scanning for generative AI APIs (non-signature, content-based). Not a static-analysis target.
- The document says nothing I found on secrets in client bundles. Do not cite it for SEC-*.

### 4.3 NIST SP 800-53 Rev 5 (catalog v5.2.0, OSCAL JSON read directly)
Source: https://github.com/usnistgov/oscal-content/tree/main/nist.gov/SP800-53/rev5 . Titles and statement text exact; many statements contain organization-defined parameters.
- **AC-3 Access Enforcement**: "Enforce approved authorizations for logical access to information and system resources in accordance with applicable access control policies." SUPA-001..003, LLM-001.
- **AC-6 Least Privilege**: "Employ the principle of least privilege, allowing only authorized accesses for users (or processes acting on behalf of users) that are necessary to accomplish assigned organizational tasks." SUPA-004, SUPA-005.
- **SC-5 Denial-of-service Protection**: protect against or limit the effects of DoS events using organization-defined controls (paraphrase). LLM-002.
- **SC-6 Resource Availability**: "Protect the availability of resources by allocating [parameter] by [parameter]." LLM-003. Fit is by analogy (quota allocation).
- **SC-12 Cryptographic Key Establishment and Management**; **SC-28 Protection of Information at Rest**. SEC-*, only loosely (key lifecycle, storage).
- **IA-5(7) No Embedded Unencrypted Static Authenticators**: "Ensure that unencrypted static authenticators are not embedded in applications or other forms of static storage." The closest 800-53 text to SEC-001..003.
- **SI-10 Information Input Validation**: "Check the validity of the following information inputs." LLM-004, PAY-006.
- **SC-8 Transmission Confidentiality and Integrity**: protect the integrity of transmitted information. PAY-001 by analogy (integrity of a received event), **an analogy, not a direct fit**.
- **SA-11 Developer Testing and Evaluation**, **SA-15 Development Process, Standards, and Tools**, **SA-8 Security and Privacy Engineering Principles**: process controls supporting static analysis in CI.
- No 800-53 control is specific to idempotency or race conditions. Closest is SI-10 / SC-4 style integrity controls. **No mapping given; none verified.**

### 4.4 CISA Secure by Design
- Joint guidance, "Secure by Design: Shifting the Balance of Cybersecurity Risk" (Oct 2023 update, CISA plus international partners): https://www.cisa.gov/resources-tools/resources/secure-by-design . Direct PDF read: https://www.cisa.gov/sites/default/files/2023-10/SecureByDesign_1025_508c.pdf
  - "Secure by default products are those that are secure to use 'out of the box' with little to no configuration changes necessary, and security features available without additional cost." (quote)
  - "'Secure by default' means products are resilient against prevalent exploitation techniques out of the box without added charge. These products protect against the most prevalent threats and vulnerabilities without end-users having to take additional steps to secure them." (quote)
  - Together, these philosophies "move much of the burden of staying secure to manufacturers" (quote).
  - The CISA page names three principles: "Take Ownership of Customer Security Outcomes," "Embrace Radical Transparency and Accountability," "Lead From the Top" (quotes).
- CISA blog "Software Must Be Secure by Design, and Artificial Intelligence Is No Exception" (Lai and Spring, 18 Aug 2023): "AI is a type of software system. And like any software system, AI must be Secure by Design." (quote) https://cisa.gov/news-events/news/software-must-be-secure-design-and-artificial-intelligence-no-exception
- CISA/NCSC "Guidelines for Secure AI System Development" (Nov 2023), per search result https://cisa.gov/news-events/alerts/2023/11/26/cisa-and-uk-ncsc-unveil-joint-guidelines-secure-ai-system-development . Page not opened. **[UNVERIFIED] detail.**
- **GAP:** I found no CISA guidance specific to AI-generated code (or vibe coding) as of retrieval. Do not claim one exists. Secure by Design applies to manufacturers, not to individual app builders, so use it as framing ("insecure defaults are a vendor-side problem too"), not as a compliance basis.

---

## 5. PRD rule to standards crosswalk (paste into PRD)

"Nearest fit" = mapping by analogy; no standard names the exact scenario. API = OWASP API Top 10 2023; A = OWASP Top 10:2025; ASVS = v5.0.0; 800-228 = SP 800-228-upd1 (REC-API-n); SSDF = SP 800-218 v1.1.

| Rule | OWASP | CWE | NIST |
|---|---|---|---|
| SUPA-001 RLS not enabled | A01:2025; API1:2023; ASVS V8.2.2, V8.3.1 | CWE-862, CWE-284 | SP 800-53 AC-3; 800-228 REC-API-12; SSDF PW.9.1 |
| SUPA-002 RLS no policy / permissive policy | A01:2025; API1:2023; ASVS V8.2.1, V8.2.2 | CWE-863, CWE-285 | AC-3, AC-6; 800-228 REC-API-12 |
| SUPA-003 Policy not scoped to auth.uid() | A01:2025; API1:2023; ASVS V8.2.2; Cheat Sheet: IDOR Prevention | CWE-639, CWE-863 | AC-3; 800-228 REC-API-12.3 |
| SUPA-004 service_role in client | A01:2025, A02:2025; API8:2023; ASVS V13.3.1, V13.3.2 | CWE-798, CWE-522, CWE-250 | AC-6; IA-5(7); SSDF PS.1.1 |
| SUPA-005 SECURITY DEFINER / search_path | A01:2025; ASVS V8.2.1 | CWE-863, CWE-250 (CWE-426 [UNVERIFIED] fit) | AC-6 |
| SUPA-006 Public storage buckets | A01:2025; API8:2023 | CWE-732, CWE-862 | AC-3; SSDF PW.9.1 |
| SUPA-007 Client-supplied user_id | A01:2025; API1:2023; ASVS V8.3.1, V8.2.2 | CWE-639, CWE-602 | AC-3; SI-10; SSDF PW.5.1 |
| SEC-001 sk_live/rk_live in source/history | A02:2025; API8:2023; ASVS V13.3.1; Cheat Sheet: Secrets Mgmt | CWE-798, CWE-540 | IA-5(7); SSDF PS.1.1 |
| SEC-002 Secret imported into client module | A02:2025; ASVS V13.3.1, V13.3.2 | CWE-798, CWE-522, CWE-200 | IA-5(7); AC-6 |
| SEC-003 Secret in NEXT_PUBLIC_/VITE_ | A02:2025; API8:2023; ASVS V13.3.1 | CWE-200, CWE-522, CWE-798 | IA-5(7); SSDF PW.9.1 |
| SEC-004 .env committed / not ignored | A02:2025; Cheat Sheet: Secrets Mgmt (sec. 8.1) | CWE-540, CWE-798 | SSDF PS.1.1, PW.9.1 |
| SEC-005 Secrets in built output | A02:2025; ASVS V13.3.1 | CWE-200, CWE-522 | IA-5(7) |
| PAY-001 Webhook signature unverified | A08:2025 (Software or Data Integrity Failures); ASVS V13.2.1 (nearest fit); API10:2023 (nearest fit) | CWE-345, CWE-347 | 800-228 REC-API-11-2; SC-8 (analogy) |
| PAY-002 Body parsed before verification | A08:2025 | CWE-345, CWE-347 | 800-228 REC-API-13 (validate before business logic) |
| PAY-003 No event-id idempotency | API6:2023; ASVS V2.3.3 (nearest fit); RFC 9110 sec. 9.2.2 | CWE-294 (analogy), CWE-362 | none verified |
| PAY-004 Outbound create without idempotencyKey | ASVS V2.3.3 (nearest fit); IETF draft-ietf-httpapi-idempotency-key-header-09 (draft only) | CWE-362 (duplicate side effects under retry; analogy) | none verified |
| PAY-005 Credit from success URL redirect | API6:2023; ASVS V2.3.1; A06:2025 Insecure Design | CWE-841, CWE-345 | SSDF PW.1.1 |
| PAY-006 Amount/price from request body | A06:2025; ASVS V2.3.2, V2.2.2, V8.3.1; Cheat Sheet: Transaction Authorization (server-side data) | CWE-602 | SI-10; 800-228 REC-API-13 |
| RACE-001 Read-then-write balance | A06:2025; API6:2023; ASVS V2.3.3, V2.3.4, V15.4.2 | CWE-362, CWE-367 | SSDF PW.8.2 |
| RACE-002 Deduction after LLM call | API4:2023; API6:2023; LLM10:2025; ASVS V2.3.3 | CWE-841, CWE-770 | none verified |
| RACE-003 No CHECK (credits >= 0) | ASVS V2.3.2 | CWE-20 | SI-10 (analogy) |
| RACE-004 Atomic RPC fix | ASVS V2.3.3, V2.3.4, V15.4.2 | CWE-362, CWE-367 | none verified |
| LLM-001 Unauthenticated LLM route | A01:2025; API2:2023; LLM10:2025; ASVS V8.2.1 | CWE-306, CWE-862 | AC-3; 800-228 REC-API-11, REC-API-14 |
| LLM-002 No rate limiting | API4:2023; API6:2023; LLM10:2025; ASVS V2.4.1; Cheat Sheets: DoS, REST (429) | CWE-770, CWE-799, CWE-400 | SC-5; 800-228 REC-API-15-1 |
| LLM-003 No per-user cap / unbounded max_tokens | API4:2023 ("spending limits"); LLM10:2025 (Denial of Wallet); ASVS V2.3.2, V2.4.1 | CWE-770, CWE-400 | SC-6 (analogy); 800-228 REC-API-15 |
| LLM-004 Client-controlled model/max_tokens | API4:2023 (server-side validation of limit params); LLM10:2025; ASVS V2.2.2 | CWE-602, CWE-20, CWE-770 | SI-10; 800-228 REC-API-13; SSDF PW.5.1 |
| LLM-005 Provider key used client-side | A02:2025; API8:2023; ASVS V13.3.1 | CWE-798, CWE-522 | IA-5(7); AC-6 |

Not covered by any PRD rule but present in sources: LLM06 Excessive Agency (service_role in agent tools), API3 BOPLA / ASVS V8.2.3 (over-broad column exposure), REC-API-23 (enumeration-safe error codes).

---

## 6. Five citable points for the README

1. Broken access control is the number one risk in both editions of the OWASP Top 10, with 318,487 occurrences in 34 mapped CWEs in 2021 and 1,839,701 occurrences in 40 CWEs in 2025. Sources: https://top10.owasp.org/2021/A01_2021-Broken_Access_Control and https://top10.owasp.org/2025/A01_2025-Broken_Access_Control
2. "Verify that the application ensures that data-specific access is restricted to consumers with explicit permissions to specific data items to mitigate insecure direct object reference (IDOR) and broken object level authorization (BOLA)." (OWASP ASVS 5.0.0, V8.2.2, Level 1). Source: https://github.com/OWASP/ASVS/tree/v5.0.0/5.0/docs_en
3. The 2025 MITRE CWE Top 25 ranks Missing Authorization (CWE-862) 4th, and also lists Incorrect Authorization (17th), Authorization Bypass Through User-Controlled Key (24th) and Allocation of Resources Without Limits or Throttling (25th). Source: https://cwe.mitre.org/top25/archive/2025/2025_cwe_top25.html
4. OWASP names a "Denial of Wallet" attack on LLM apps: attackers "exploit the cost-per-use model of cloud-based AI services," "causing unsustainable costs for the service provider," and the API Top 10 says to "Configure spending limits for all service providers/API integrations." Sources: https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/ and https://api-security.owasp.org/editions/2023/en/0xa4-unrestricted-resource-consumption/
5. NIST SP 800-228 (updated March 2026) recommends implementing "an authorization auditing tool to regularly check for missing or weak authorization mechanisms" (REC-API-12.3), and CISA's Secure by Design guidance says secure-by-default products are "secure to use 'out of the box' with little to no configuration changes necessary." Sources: https://doi.org/10.6028/NIST.SP.800-228-upd1 and https://www.cisa.gov/sites/default/files/2023-10/SecureByDesign_1025_508c.pdf

Caveat for README use: points 1 and 3 are statistics from different datasets and methodologies. Do not claim a trend across editions.
