# SUPA-008: Credit RPC callable by anyone

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** Critical

## What it detects

A SECURITY DEFINER function that changes credits, balances, plans or roles and is executable by anon or authenticated users (no REVOKE EXECUTE, replayed to final migration state).

## Why it matters

Anyone holding the public anon key can call the function through the Supabase API and grant themselves credits or a plan.

## Severity and counterevidence

**Why Critical.** The anon key ships in every browser bundle, so a callable credit-granting function lets anyone mint credits or plans with one request.

**Strongest case against a finding.** The function may only be reachable through a role the scan cannot see (a grant made outside the migrations), or it may check auth.uid() and the caller's own plan inside the body.

**Raise severity when:** The function grants a paid plan or role, or the live database (scan --db-url) confirms the EXECUTE grant to anon.

**Lower severity, or dismiss, when:** The body rejects callers that are not the service role, or the live database shows EXECUTE revoked from anon and authenticated.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API1:2023, API6:2023
- **CWE:** CWE-862, CWE-284
- **NIST:** SP 800-53 AC-3, SP 800-53 AC-6

## Examples and fix

Vulnerable and safe examples live in [`fixtures/supa-008`](../../fixtures/supa-008). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "SUPA-008": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore SUPA-008 explain why this is safe
```

```ts
// vibe-sentinel-ignore SUPA-008 explain why this is safe
```
