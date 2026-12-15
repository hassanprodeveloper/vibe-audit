# EDGE-001: Edge Function without JWT verification doing privileged work

- **Status:** planned, not implemented yet
- **Tier:** Tier 1 (launch)
- **Default severity:** High

## What it detects

An Edge Function with verify_jwt = false and no in-code signature or shared-secret check. The anon key is itself a valid JWT, so verify_jwt = true alone does not prove a signed-in user.

## Why it matters

Anyone on the internet can invoke privileged server code.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API2:2023
- **CWE:** CWE-306, CWE-862
- **NIST:** SP 800-53 AC-3, SP 800-228 REC-API-11

## Examples and fix

Not available yet: this rule is in the catalog (PRD section 7) but has no implementation or fixtures.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "EDGE-001": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore EDGE-001 explain why this is safe
```

```ts
// vibe-audit-ignore EDGE-001 explain why this is safe
```
