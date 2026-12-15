# SUPPRESSION-001: Suppression without a reason

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** Medium

## What it detects

An inline vibe-sentinel-ignore comment with no reason. It does not suppress anything.

## Why it matters

Silent suppressions hide real findings from reviewers.

## Severity and counterevidence

**Why Medium.** Silent suppressions hide findings from reviewers; the tool treats the comment as not suppressing.

**Strongest case against a finding.** The comment may be a leftover from another tool that uses the same marker.

**Raise severity when:** The suppressed rule is critical.

**Lower severity, or dismiss, when:** The comment is unrelated to this tool.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

None.

## Examples and fix

Findings include a concrete suggested fix where one is known.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "SUPPRESSION-001": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore SUPPRESSION-001 explain why this is safe
```

```ts
// vibe-sentinel-ignore SUPPRESSION-001 explain why this is safe
```
