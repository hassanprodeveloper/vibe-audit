# DRIFT-004: Table or function live but absent from migrations

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** Medium

## What it detects

A table or function in an exposed schema exists in the live database but in no committed migration, so its security posture is unreviewed.

## Why it matters

Objects created by hand in a dashboard or SQL editor are never reviewed, versioned or recreated by CI.

## Severity and counterevidence

**Why Medium.** Unreviewed objects are an unknown, not a demonstrated exposure.

**Strongest case against a finding.** The object may be created by an extension or platform feature, not by a person.

**Raise severity when:** The object is a table with no RLS or a function that is executable by anon.

**Lower severity, or dismiss, when:** The object belongs to an extension or a managed schema.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A02:2025, A01:2025
- **CWE:** CWE-16
- **NIST:** SP 800-53 CM-2, SP 800-53 CM-3

## Examples and fix

Findings include a concrete suggested fix where one is known.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "DRIFT-004": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore DRIFT-004 explain why this is safe
```

```ts
// vibe-sentinel-ignore DRIFT-004 explain why this is safe
```
