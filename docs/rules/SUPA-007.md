# SUPA-007: User id taken from the request body

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** High

## What it detects

user_id read from the request body instead of the verified session.

## Why it matters

Callers can act as any other user.

## Severity and counterevidence

**Why High.** Callers can act as any other user whose id they know or guess.

**Strongest case against a finding.** The handler may compare the body id with the verified session id before use, or the id may be one the caller is entitled to name.

**Raise severity when:** User ids are enumerable and the action reads or writes private data.

**Lower severity, or dismiss, when:** The id is checked against the session, or only the caller's own data is reachable.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API1:2023, ASVS V8.3.1
- **CWE:** CWE-639, CWE-602
- **NIST:** SP 800-53 AC-3, SP 800-53 SI-10, SSDF PW.5.1

## Examples and fix

Vulnerable and safe examples live in [`fixtures/supa-007`](../../fixtures/supa-007). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "SUPA-007": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore SUPA-007 explain why this is safe
```

```ts
// vibe-sentinel-ignore SUPA-007 explain why this is safe
```
