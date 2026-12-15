# NEXT-003: Mass assignment with a service-role client

- **Status:** implemented
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

.update(body) or .insert(body) with a service-role client in a route handler.

## Why it matters

Callers can set any column, including privileged ones.

## Severity and counterevidence

**Why High.** A caller can set any column, including privileged ones, with the service role's reach.

**Strongest case against a finding.** The body may be validated or filtered to an allowlist before it reaches the query.

**Raise severity when:** The table has privileged columns such as role, plan or credits.

**Lower severity, or dismiss, when:** The body is parsed with a strict schema that strips unknown keys.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API3:2023
- **CWE:** CWE-915, CWE-602

## Examples and fix

Vulnerable and safe examples live in [`fixtures/next-003`](../../fixtures/next-003). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "NEXT-003": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore NEXT-003 explain why this is safe
```

```ts
// vibe-sentinel-ignore NEXT-003 explain why this is safe
```
