# Billing and Entitlement Scanner

A static scanner for AI-built SaaS apps. It finds the ways a user could take credits, plans, roles, money or API budget they are not entitled to.

## Scanning

**Finding**:
One detected defect, with evidence (file and line), severity, confidence, impact and a concrete fix.
_Avoid_: Issue, alert, vulnerability

**Rule**:
A named check with a stable ID (for example `SUPA-008`) that produces Findings, with a vulnerable fixture and a safe fixture.
_Avoid_: Check, detector, lint

**Tier**:
How early a Rule ships: Tier 1 at launch, Tier 2 after launch, Tier 3 off by default.
_Avoid_: Priority, phase

**Confidence**:
How sure a Rule is that a Finding is real: high, medium or low. Unresolved imports lower it.
_Avoid_: Certainty, score

**Project profile**:
The detected app layout (`lovable`, `bolt`, `next`) that tells the scanner where handlers, migrations and configuration live.
_Avoid_: Framework, template, stack

**Final state**:
The database schema left after replaying every migration in order, including re-created and dropped policies.
_Avoid_: Current schema, latest migration

## Entitlements

**Entitlement**:
Anything a user is allowed to have only by paying or being granted it: credits, a plan, a role, or API budget.
_Avoid_: Permission, benefit, quota

**Privileged column**:
A column that stores an Entitlement (`credits`, `balance`, `plan`, `role` and similar) and must never be writable by the row's owner.
_Avoid_: Sensitive column, protected field

**Credit RPC**:
A database function that grants, spends or changes an Entitlement and is callable through the Supabase API.
_Avoid_: Stored procedure, credit function

**Grant path**:
A code path that adds Entitlement to a user, typically a webhook, an admin action or a Credit RPC.
_Avoid_: Top-up, credit-in

**Spend path**:
A code path that deducts Entitlement from a user, typically before a paid LLM call.
_Avoid_: Deduction route, usage path

## Billing events

**Event-level dedupe**:
Recording a processed Stripe event (by event id, session id or ledger key) so redelivery cannot grant twice.
_Avoid_: Idempotency (use only for Stripe request keys), replay protection

**Verification primitive**:
Any code that proves a webhook came from Stripe, either `constructEvent`/`constructEventAsync` or a hand-rolled HMAC with a timing-safe compare.
_Avoid_: Signature check, auth
