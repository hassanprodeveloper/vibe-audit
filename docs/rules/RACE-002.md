# RACE-002: Deduction after the paid call

- **Status:** implemented
- **Tier:** Tier 3 (off by default)
- **Default severity:** Low

## What it detects

Credit deduction after the paid LLM call, or skipped on failure paths.

## Why it matters

Failures can give away paid calls for free. Evidence for this pattern is weak, so the rule is off by default.

## Severity and counterevidence

**Why Low.** Evidence for this pattern is weak and the loss per event is one call.

**Strongest case against a finding.** Charging after success is often the intended product behavior, so free failures may be by design.

**Raise severity when:** Failures are attacker-triggerable at no cost against an expensive model.

**Lower severity, or dismiss, when:** Failures are rare or the call is cheap.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** API4:2023, API6:2023, LLM10:2025
- **CWE:** CWE-841, CWE-770

## Examples and fix

Vulnerable and safe examples live in [`fixtures/race-002`](../../fixtures/race-002). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "RACE-002": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore RACE-002 explain why this is safe
```

```ts
// vibe-sentinel-ignore RACE-002 explain why this is safe
```
