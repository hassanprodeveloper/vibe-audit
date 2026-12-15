# SUPA-002: Permissive RLS policy

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** Critical

## What it detects

USING (true) or WITH CHECK (true), anon writes, or a policy named for the service role without TO service_role or a role check.

## Why it matters

A policy that looks restricted by name but applies to every role exposes the table to every API caller.

## Severity and counterevidence

**Why Critical.** A policy that applies to every role exposes the table to anyone with the anon key.

**Strongest case against a finding.** The table may hold intentionally public data (a catalog, public profiles), or the permissive policy may be shadowed by a RESTRICTIVE policy or revoked table grants.

**Raise severity when:** The table holds PII, money or entitlements, or anon can write.

**Lower severity, or dismiss, when:** The table is intentionally public read-only data and anon has no write grant.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API1:2023
- **CWE:** CWE-863, CWE-285
- **NIST:** SP 800-53 AC-3, SP 800-53 AC-6, SP 800-228 REC-API-12

## Examples and fix

Vulnerable and safe examples live in [`fixtures/supa-002`](../../fixtures/supa-002). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "SUPA-002": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore SUPA-002 explain why this is safe
```

```ts
// vibe-sentinel-ignore SUPA-002 explain why this is safe
```
