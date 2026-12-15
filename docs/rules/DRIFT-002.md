# DRIFT-002: RLS enabled in migrations but disabled live

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** Critical

## What it detects

A table has row level security enabled in the committed migrations but disabled in the live database.

## Why it matters

The repository looks safe while the deployed table is open to every caller of the public API.

## Severity and counterevidence

**Why Critical.** The repository looks safe while the live table is open to every caller of the public API.

**Strongest case against a finding.** The introspected database may be a different environment from production.

**Raise severity when:** The table holds PII, money or entitlements.

**Lower severity, or dismiss, when:** The connected database is a scratch or development copy.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, A02:2025
- **CWE:** CWE-862, CWE-16
- **NIST:** SP 800-53 AC-3, SP 800-53 CM-6

## Examples and fix

Findings include a concrete suggested fix where one is known.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "DRIFT-002": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore DRIFT-002 explain why this is safe
```

```ts
// vibe-sentinel-ignore DRIFT-002 explain why this is safe
```
