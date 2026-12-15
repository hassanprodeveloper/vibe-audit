# AUTH-002: Client-side credential comparison

- **Status:** implemented
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

A client-side credential comparison or a localStorage auth flag.

## Why it matters

Anyone can edit the flag or read the credential in the bundle.

## Severity and counterevidence

**Why High.** Anyone can edit the flag or read the credential in the bundle.

**Strongest case against a finding.** The check may be only a UI convenience in front of a real server check.

**Raise severity when:** The client check is the only gate in front of privileged data or actions.

**Lower severity, or dismiss, when:** The server re-verifies every privileged request.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A07:2025
- **CWE:** CWE-602, CWE-798

## Examples and fix

Vulnerable and safe examples live in [`fixtures/auth-002`](../../fixtures/auth-002). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "AUTH-002": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore AUTH-002 explain why this is safe
```

```ts
// vibe-sentinel-ignore AUTH-002 explain why this is safe
```
