# Security policy

## Reporting a vulnerability in vibe-sentinel

If you find a security problem in this tool itself (for example a path traversal when scanning a hostile repository, a crash or code execution triggered by a crafted file, or a secret leaking into a report), please report it privately and do not open a public issue.

- Use GitHub's private vulnerability reporting for this repository ("Security" tab, "Report a vulnerability") once the repository is public. Until a public contact is set up, do not publish details.
- Include the version, a minimal reproduction and the impact you expect.

This is a volunteer project. There is no bounty and no guaranteed response time. We aim to acknowledge reports within a few days, fix confirmed issues in a patch release, and credit reporters who want credit.

## Scope

In scope: the CLI, the core and report packages, the GitHub Action in `action/`, and the generated reports.

Out of scope: findings the tool reports about *your* project (those are what the tool is for), and the deliberately vulnerable app in `examples/vulnerable-lovable-saas`, which is vulnerable on purpose and uses fake keys only.

## Design rules that matter for security

- A default scan reads local files only. Live database introspection (`--db-url`) and the exploit harness are opt-in and never run in the Action.
- It never executes code from the repository being scanned.
- Secret-looking values are redacted to their first four characters in output.
- Never commit real credentials, even to test fixtures. Fixtures and examples use obviously fake placeholders.

## Reporting a problem you found with the tool's findings

False positives and false negatives are not security issues. Open a normal issue with a minimal fixture.
