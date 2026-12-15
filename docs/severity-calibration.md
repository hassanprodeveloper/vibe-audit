# Severity calibration and counterevidence

Every finding carries two pieces of fixed, per-rule text so a reviewer can judge it without guessing:

- **Counterevidence:** the strongest case that this finding is a false positive or overstated.
- **Severity guidance:** why the rule's default severity matches its anchor, what facts would raise it, and what facts would lower it or dismiss the finding.

The text is static and written by the maintainers. Nothing is computed, inferred or generated at scan time, and a finding's severity is never changed by it. Config can still re-grade a rule (`rules.<ID>.severity`); the text describes the rule's default severity.

It appears in the JSON output (`finding.calibration`), the Markdown report, the SARIF rule help and each page under [`docs/rules/`](rules/).

## Severity anchors

| Severity | Anchor |
|---|---|
| Critical | Anyone holding only the public anon key (or no credentials), or any reader of the source, can directly take money, credits, plans, roles or other users' data, or already holds a full secret. |
| High | A signed-in user, or a caller who must meet one realistic precondition, can take or change entitlements or data; or a missing control makes the critical case likely. |
| Medium | Harm needs extra preconditions, only reduces reliability or reviewability, or is gated by another control that this scan cannot rule out. |
| Low | Hygiene or weak-evidence patterns with no demonstrated path to loss. |

A test requires every rule to carry an anchor equal to its default severity, so the two cannot drift apart when a severity is changed. The data lives in `packages/core/src/rules/calibration.ts`.

## Writing counterevidence

Good counterevidence names a specific, checkable reason the finding could be wrong ("a guard trigger the scan could not parse may already pin the column"). "None" or "this is definitely real" is not accepted by the tests.

## Attribution

The method (document the strongest case against each finding, anchor severities to concrete examples, state what would move a severity) is adapted from the methodology docs `counterevidence.md` and `severity_calibration.md` in [BitterSecurity/Decepticon](https://github.com/BitterSecurity/Decepticon), licensed Apache-2.0. The text here is written for this tool's rules and is not copied from that project. This project uses no AI at scan time.
