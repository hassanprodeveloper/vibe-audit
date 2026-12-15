# SUPA-005: SECURITY DEFINER without pinned search_path

- **Status:** planned, not implemented yet
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

A SECURITY DEFINER function without a pinned search_path, or a view that bypasses RLS without security_invoker.

## Why it matters

Privileged code can be redirected to attacker-controlled objects.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025
- **CWE:** CWE-863, CWE-250
- **NIST:** SP 800-53 AC-6

## Examples and fix

Not available yet: this rule is in the catalog (PRD section 7) but has no implementation or fixtures.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "SUPA-005": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore SUPA-005 explain why this is safe
```

```ts
// vibe-audit-ignore SUPA-005 explain why this is safe
```
