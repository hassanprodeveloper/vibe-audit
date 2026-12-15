# Launch checklist

Nothing here has been done. This file tracks what a maintainer must do by hand before and at launch. Do not publish, push or create remote resources until each "before" item is checked.

## Decisions pending

- [ ] **Name.** `vibe-audit` is taken on npm (a different tool). `vibe-audit-cli` returned 404 "Unpublished on 2026-06-15" when checked; reclaimability is unverified (`research/RESEARCH.md`). Pick a name, then check npm, GitHub and domain availability before first publish. The CLI binary name, package names (`@hassanprodeveloper/*`), README title and the Action reference all change with it.
- [ ] **License holder.** `LICENSE` uses the placeholder "vibe-audit contributors". Confirm or replace it.
- [ ] **Security contact.** `SECURITY.md` relies on GitHub private vulnerability reporting. Enable it on the repository, or add an email.

## Documentation checks

- [ ] **Spot-check every README citation and URL** before publishing. `research/` notes several sources were seen only as search snippets or paywalled excerpts, and some figures are vendor-grade. Re-verify at least: CVE-2025-48757 and Lovable's dispute, the Stripe discount-race bounty, CVE-2026-21894, CVE-2026-9832, CVE-2026-41432, the Lovable documentation quotes in "How this compares", and the vibeaudit claims (re-read its README; ideally run it, since the comparison is currently a static reading).
- [ ] The vibeaudit statements in README "How this compares" are static readings from `research/11` section 5 and were not executed. Run vibeaudit on the fixtures in a sandbox before keeping any claim about what it misses or flags.
- [ ] Re-read README "Limitations" and "Responsible use" against the shipped feature set.
- [ ] Re-run `pnpm sample-report` on the final build, review `sample-audit-report.md`, and confirm the reproduction section is still labelled NOT EXECUTED unless it really was executed against a local stack. If you do execute it, record real outputs and change the label.
- [ ] Update `examples/expected-findings.json` when PAY-005 (the only pending seeded issue) is implemented. A test fails until you move it to `seeded`. SEC-005 and RACE-004 are documented exclusions.

## GitHub Action

- [ ] Replace placeholder values in `action/` and the README example: `OWNER/vibe-audit-cli/action@v0`, the pinned CLI version, and any package name placeholders.
- [ ] Decide how the Action gets the CLI (published npm version vs. built from source) and update `action/README.md`.
- [ ] Create a `v0` tag only after the first release exists.

## npm publish (NOT EXECUTED)

Do these only after the name is decided and the checks above pass.

1. `pnpm install && pnpm exec tsc -b && pnpm exec vitest run` all green on a clean checkout.
2. Set the final package names, `version`, `license`, `repository`, `files` and `bin` in each `package.json`. Remove `private` where needed. Packages currently have version `0.0.0`.
3. `pnpm run build` and inspect `dist/`.
4. `npm pack --dry-run` in each package and review the file list (no fixtures with fake keys that scanners may flag, no `.env`).
5. Log in to npm with an account that owns the name, enable 2FA, and publish with provenance if available.
6. Smoke test from an empty directory: `npx <name> scan examples/vulnerable-lovable-saas` against a checkout.
7. Create the GitHub release and tag.

## Repository hygiene

- [ ] `examples/vulnerable-lovable-saas/.env` is committed on purpose with fake values. Confirm GitHub secret scanning and push protection do not block it; if they do, rename the placeholders or adjust.
- [ ] Add a repository description, topics and the "not deployable" warning to the examples in the GitHub UI if desired.

## Traject

- [ ] **Traject entry pending.** Per the maintainer's workflow, one entry is saved per completed vertical slice. This slice (starter apps, sample report, docs launch) has not been logged yet.
