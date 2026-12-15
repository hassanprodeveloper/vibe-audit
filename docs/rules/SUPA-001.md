# SUPA-001: Table reachable without RLS

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** Critical

## What it detects

A table reachable by anon or authenticated, taking GRANT and REVOKE into account, without row level security.

## Why it matters

Without RLS every row is readable and writable through the public API by anyone with the anon key.

## Severity and counterevidence

**Why Critical.** Without RLS every row is readable and writable through the public API by anyone with the anon key.

**Strongest case against a finding.** The table may be in a schema that is not exposed by the API, or access may be limited by REVOKE rules in a migration the scan could not replay.

**Raise severity when:** The table holds PII, money or entitlements, or the live database confirms it is exposed.

**Lower severity, or dismiss, when:** The schema is not in the API's exposed schemas, or the live database shows RLS enabled.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API1:2023
- **CWE:** CWE-862, CWE-284
- **NIST:** SP 800-53 AC-3, SP 800-228 REC-API-12, SSDF PW.9.1

## Examples and fix

Vulnerable and safe examples live in [`fixtures/supa-001`](../../fixtures/supa-001). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "SUPA-001": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore SUPA-001 explain why this is safe
```

```ts
// vibe-sentinel-ignore SUPA-001 explain why this is safe
```
