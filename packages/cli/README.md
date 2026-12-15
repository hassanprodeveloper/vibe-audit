# @hassanprodeveloper/cli

The CI check for how AI-built apps lose money and entitlements.

`vibe-audit` statically scans Supabase-backed SaaS projects (the layouts Lovable, Bolt and Next.js produce) for defects that let users take credits, plans, roles or data they are not entitled to. Every finding has file and line evidence, a severity, a confidence level and a concrete fix.

```sh
npx @hassanprodeveloper/cli scan .
```

Requires Node 22 or newer.

A clean scan does not prove an app is secure. Findings are static evidence to confirm.

Full documentation, the rules table and the GitHub Action: https://github.com/hassanprodeveloper/vibe-audit#readme

MIT licensed.
