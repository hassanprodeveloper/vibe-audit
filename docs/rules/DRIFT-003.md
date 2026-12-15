# DRIFT-003: Function privileges differ between migrations and the live database

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** High

## What it detects

A function exists both in migrations and live, but its EXECUTE grants, SECURITY DEFINER flag or search_path differ.

## Why it matters

A function that migrations revoked from anon and authenticated can still be callable in production.

## Severity and counterevidence

**Why High.** A function the migrations revoked can still be callable in production.

**Strongest case against a finding.** The live difference may be in a role that has no external caller.

**Raise severity when:** The function changes credits, plans or roles and anon can execute it.

**Lower severity, or dismiss, when:** The live grant is narrower than the migrations.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, A02:2025, API5:2023
- **CWE:** CWE-862, CWE-16
- **NIST:** SP 800-53 AC-3, SP 800-53 CM-6

## Examples and fix

Findings include a concrete suggested fix where one is known.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "DRIFT-003": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore DRIFT-003 explain why this is safe
```

```ts
// vibe-sentinel-ignore DRIFT-003 explain why this is safe
```
