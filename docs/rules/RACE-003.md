# RACE-003: No CHECK constraint on balance columns

- **Status:** implemented
- **Tier:** Tier 2 (after launch)
- **Default severity:** Medium

## What it detects

No CHECK (balance >= 0) on balance or credit columns.

## Why it matters

Nothing in the database stops a balance from going negative.

## Severity and counterevidence

**Why Medium.** A missing constraint removes a safety net; it is not itself an exploit.

**Strongest case against a finding.** Application code or an RPC may already keep the balance non-negative.

**Raise severity when:** A race rule (RACE-001, RACE-005) also fires on the same column.

**Lower severity, or dismiss, when:** All writes go through one atomic RPC that enforces the bound.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** ASVS V2.3.2
- **CWE:** CWE-20
- **NIST:** SP 800-53 SI-10 (analogy)

## Examples and fix

Vulnerable and safe examples live in [`fixtures/race-003`](../../fixtures/race-003). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "RACE-003": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore RACE-003 explain why this is safe
```

```ts
// vibe-sentinel-ignore RACE-003 explain why this is safe
```
