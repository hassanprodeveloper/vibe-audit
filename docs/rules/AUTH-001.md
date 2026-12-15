# AUTH-001: Admin gating only in client code

- **Status:** implemented
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

Admin or role gating only in client code, with admin data reachable through RLS or RPC. Reported with medium confidence.

## Why it matters

Users can reach admin data by skipping the UI.

## Severity and counterevidence

**Why High.** Users can reach admin data by skipping the UI, if the data really is reachable.

**Strongest case against a finding.** RLS may already restrict the admin data by role in a way the scan could not link to the client check.

**Raise severity when:** A direct API read as a normal user returns admin data.

**Lower severity, or dismiss, when:** RLS or an RPC checks the role.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API5:2023
- **CWE:** CWE-602, CWE-862

## Examples and fix

Vulnerable and safe examples live in [`fixtures/auth-001`](../../fixtures/auth-001). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "AUTH-001": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore AUTH-001 explain why this is safe
```

```ts
// vibe-sentinel-ignore AUTH-001 explain why this is safe
```
