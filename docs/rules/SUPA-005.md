# SUPA-005: SECURITY DEFINER without pinned search_path

- **Status:** implemented
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

A SECURITY DEFINER function without a pinned search_path, or a view that bypasses RLS without security_invoker.

## Why it matters

Privileged code can be redirected to attacker-controlled objects.

## Severity and counterevidence

**Why High.** A privileged function can be redirected to attacker-controlled objects, but that needs a schema the attacker can create objects in.

**Strongest case against a finding.** Functions run by trusted roles only, or with no unqualified object references, are not practically redirectable.

**Raise severity when:** The function is callable by anon or authenticated and references unqualified tables.

**Lower severity, or dismiss, when:** The function qualifies every object name or only trusted roles can call it.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025
- **CWE:** CWE-863, CWE-250
- **NIST:** SP 800-53 AC-6

## Examples and fix

Vulnerable and safe examples live in [`fixtures/supa-005`](../../fixtures/supa-005). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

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
-- vibe-sentinel-ignore SUPA-005 explain why this is safe
```

```ts
// vibe-sentinel-ignore SUPA-005 explain why this is safe
```
