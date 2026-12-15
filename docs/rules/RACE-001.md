# RACE-001: Read-then-write balance update

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** High

## What it detects

A balance read followed by a write outside a transaction or atomic statement. Reported with medium confidence.

## Why it matters

Parallel requests can spend or grant the same balance twice.

## Severity and counterevidence

**Why High.** Parallel requests can spend or grant one balance twice, and any signed-in user can send parallel requests.

**Strongest case against a finding.** A row lock, an advisory lock, a serializable transaction or a single-writer queue may serialize the sequence outside what the scan sees.

**Raise severity when:** The value spent is paid for (LLM calls, credits) and no database constraint backs the balance.

**Lower severity, or dismiss, when:** The path is serialized (SELECT ... FOR UPDATE, an atomic UPDATE, a queue) or the amounts are trivial.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A06:2025, API6:2023
- **CWE:** CWE-362, CWE-367
- **NIST:** SSDF PW.8.2

## Examples and fix

Vulnerable and safe examples live in [`fixtures/race-001`](../../fixtures/race-001). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "RACE-001": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore RACE-001 explain why this is safe
```

```ts
// vibe-sentinel-ignore RACE-001 explain why this is safe
```
