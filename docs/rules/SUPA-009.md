# SUPA-009: Owner-writable privileged column

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** Critical

## What it detects

An UPDATE or INSERT policy lets the row owner set credits, plan, role or similar, with no guard trigger, column REVOKE or pinned WITH CHECK.

## Why it matters

A signed-in user can edit their own balance, plan or role with a single API call from the browser.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API3:2023
- **CWE:** CWE-863, CWE-285
- **NIST:** SP 800-53 AC-3, SP 800-53 AC-6

## Examples and fix

Vulnerable and safe examples live in [`fixtures/supa-009`](../../fixtures/supa-009). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "SUPA-009": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore SUPA-009 explain why this is safe
```

```ts
// vibe-audit-ignore SUPA-009 explain why this is safe
```
