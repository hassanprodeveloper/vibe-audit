# INPUT-001: No server-side validation

- **Status:** implemented
- **Tier:** Tier 3 (off by default)
- **Default severity:** Low

## What it detects

Request JSON written straight to the database. Off by default because it is noisy.

## Why it matters

Unvalidated input can break invariants.

## Severity and counterevidence

**Why Low.** Noisy and without a demonstrated path to loss.

**Strongest case against a finding.** Database constraints, RLS or types may already restrict the written values.

**Raise severity when:** The written columns include privileged ones (see NEXT-003).

**Lower severity, or dismiss, when:** Constraints or policies enforce the invariants.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A06:2025
- **CWE:** CWE-20
- **NIST:** SSDF PW.5.1

## Examples and fix

Vulnerable and safe examples live in [`fixtures/input-001`](../../fixtures/input-001). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "INPUT-001": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore INPUT-001 explain why this is safe
```

```ts
// vibe-sentinel-ignore INPUT-001 explain why this is safe
```
