# SUPA-011: RPC missing from committed SQL

- **Status:** planned, not implemented yet
- **Tier:** Tier 1 (launch)
- **Default severity:** Medium

## What it detects

.rpc() calls to functions not defined in committed migrations, or no migrations committed.

## Why it matters

The security posture of the deployed function is unknown and can drift from the repository.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025
- **CWE:** CWE-862
- **NIST:** SP 800-53 AC-3

## Examples and fix

Not available yet: this rule is in the catalog (PRD section 7) but has no implementation or fixtures.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "SUPA-011": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore SUPA-011 explain why this is safe
```

```ts
// vibe-audit-ignore SUPA-011 explain why this is safe
```
