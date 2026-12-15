# SUPA-009: Owner-writable privileged column

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** Critical

## What it detects

An UPDATE or INSERT policy lets the row owner set credits, plan, role or similar, with no guard trigger, column REVOKE or pinned WITH CHECK.

## Why it matters

A signed-in user can edit their own balance, plan or role with a single API call from the browser.

## Severity and counterevidence

**Why Critical.** A user can rewrite their own balance, plan or role from the browser with one authenticated API call.

**Strongest case against a finding.** A guard trigger, column-level REVOKE or a policy WITH CHECK the scan could not parse may already pin the column, or the column may not actually carry entitlement meaning.

**Raise severity when:** The column is a role or admin flag, or the app reads it to grant access without re-checking server-side.

**Lower severity, or dismiss, when:** The column is cosmetic or derived and recomputed from a trusted source, or a trigger rejects client writes.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API3:2023
- **CWE:** CWE-863, CWE-285
- **NIST:** SP 800-53 AC-3, SP 800-53 AC-6

## Examples and fix

Vulnerable and safe examples live in [`fixtures/supa-009`](../../fixtures/supa-009). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "SUPA-009": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore SUPA-009 explain why this is safe
```

```ts
// vibe-sentinel-ignore SUPA-009 explain why this is safe
```
