# EDGE-001: Edge Function without JWT verification doing privileged work

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** High

## What it detects

An Edge Function with verify_jwt = false and no in-code signature or shared-secret check. The anon key is itself a valid JWT, so verify_jwt = true alone does not prove a signed-in user.

## Why it matters

Anyone on the internet can invoke privileged server code.

## Severity and counterevidence

**Why High.** Anyone on the internet can invoke privileged server code, but harm depends on what the function does.

**Strongest case against a finding.** The function may do nothing privileged, or may verify the caller in a helper the scan did not follow. Note that verify_jwt = true is also satisfied by the public anon key.

**Raise severity when:** The function uses the service role to write money, credits or plans.

**Lower severity, or dismiss, when:** The function is a public webhook that verifies its own signature, or does only public reads.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API2:2023
- **CWE:** CWE-306, CWE-862
- **NIST:** SP 800-53 AC-3, SP 800-228 REC-API-11

## Examples and fix

Vulnerable and safe examples live in [`fixtures/edge-001`](../../fixtures/edge-001). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "EDGE-001": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore EDGE-001 explain why this is safe
```

```ts
// vibe-sentinel-ignore EDGE-001 explain why this is safe
```
