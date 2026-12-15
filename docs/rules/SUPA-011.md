# SUPA-011: RPC missing from committed SQL

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** Medium

## What it detects

.rpc() calls to functions not defined in committed migrations, or no migrations committed.

## Why it matters

The security posture of the deployed function is unknown and can drift from the repository.

## Severity and counterevidence

**Why Medium.** The deployed function's security is unknown, so risk is unquantified rather than demonstrated.

**Strongest case against a finding.** The function may live in an extension, or in a migration directory outside the scanned root.

**Raise severity when:** The function name suggests it changes credits, plans or roles. Run scan --db-url to check it.

**Lower severity, or dismiss, when:** The function is a built-in or extension function, or migrations are committed elsewhere.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025
- **CWE:** CWE-862
- **NIST:** SP 800-53 AC-3

## Examples and fix

Vulnerable and safe examples live in [`fixtures/supa-011`](../../fixtures/supa-011). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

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
-- vibe-sentinel-ignore SUPA-011 explain why this is safe
```

```ts
// vibe-sentinel-ignore SUPA-011 explain why this is safe
```
