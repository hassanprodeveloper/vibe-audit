# SUPA-007: User id taken from the request body

- **Status:** planned, not implemented yet
- **Tier:** Tier 1 (launch)
- **Default severity:** High

## What it detects

user_id read from the request body instead of the verified session.

## Why it matters

Callers can act as any other user.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API1:2023, ASVS V8.3.1
- **CWE:** CWE-639, CWE-602
- **NIST:** SP 800-53 AC-3, SP 800-53 SI-10, SSDF PW.5.1

## Examples and fix

Not available yet: this rule is in the catalog (PRD section 7) but has no implementation or fixtures.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "SUPA-007": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore SUPA-007 explain why this is safe
```

```ts
// vibe-audit-ignore SUPA-007 explain why this is safe
```
