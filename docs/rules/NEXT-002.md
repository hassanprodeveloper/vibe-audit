# NEXT-002: Auth only in middleware

- **Status:** implemented
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

Auth enforced only in middleware or proxy.ts while route handlers and Server Actions have no check of their own.

## Why it matters

Middleware matchers do not cover Server Actions, so unauthenticated calls reach them.

## Severity and counterevidence

**Why High.** Middleware does not cover Server Actions, so an unauthenticated call can reach them.

**Strongest case against a finding.** The handler may call an auth helper the scan does not recognize, or the matcher may cover the action route.

**Raise severity when:** The handler writes data or uses a service-role client.

**Lower severity, or dismiss, when:** Each handler checks the session itself, or the matcher demonstrably covers it.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API5:2023
- **CWE:** CWE-862
- **NIST:** SP 800-53 AC-3

## Examples and fix

Vulnerable and safe examples live in [`fixtures/next-002`](../../fixtures/next-002). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "NEXT-002": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore NEXT-002 explain why this is safe
```

```ts
// vibe-sentinel-ignore NEXT-002 explain why this is safe
```
