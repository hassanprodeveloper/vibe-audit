# EDGE-003: Service-role client without auth check

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** High

## What it detects

A handler uses a service-role client and never calls auth.getUser() or getClaims().

## Why it matters

The service role bypasses RLS, so every caller acts with full database rights.

## Severity and counterevidence

**Why High.** The service role bypasses RLS, so a missing caller check hands out full database rights.

**Strongest case against a finding.** The handler may be reachable only from another trusted function, or may authenticate through a path the scan does not recognize.

**Raise severity when:** The handler is internet-reachable and writes data.

**Lower severity, or dismiss, when:** The function is not exposed, or a shared secret or signature check exists in a helper.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API5:2023
- **CWE:** CWE-862, CWE-250
- **NIST:** SP 800-53 AC-6

## Examples and fix

Vulnerable and safe examples live in [`fixtures/edge-003`](../../fixtures/edge-003). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "EDGE-003": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore EDGE-003 explain why this is safe
```

```ts
// vibe-sentinel-ignore EDGE-003 explain why this is safe
```
