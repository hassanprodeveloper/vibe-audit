# Contributing

Thanks for helping. Read `docs/agents/conventions.md` first; it is the source of truth. The summary:

## Setup

```sh
pnpm install
pnpm exec tsc -b        # typecheck
pnpm exec vitest run    # tests
pnpm run build
```

Node 22 or newer. TypeScript is strict, the code is ESM.

## Workflow: test first, small commits

1. Write one failing test, then the minimum code to make it pass, then repeat. Do not write all tests first and do not refactor inside the red-green loop.
2. Test through public interfaces only: `scan(path)` against a fixture directory for rules, and the CLI, Action or report renderer for the other packages. Do not mock internal collaborators.
3. Commit after every small task with a [Conventional Commit](https://www.conventionalcommits.org/) message (`feat(core): ...`, `fix(report): ...`, `docs: ...`). Keep `pnpm exec tsc -b` and `pnpm exec vitest run` green at every commit.
4. Do not add AI attribution to commits or pull requests (no `Co-Authored-By` trailer and no "generated with" line).

## Fixtures

- Fixtures live in `fixtures/<rule-id>/{vulnerable,safe*}`. Use `fixture()` from `packages/core/src/test-helpers.ts`.
- Build them from the real shapes catalogued in `research/09`, recreated synthetically. Never copy code from a repository, and never run code from cloned third-party repos.
- Every rule needs a vulnerable fixture, at least one safe fixture, and a "must not fire" fixture for each known false-positive shape (for example a hand-rolled HMAC webhook, or a `.env` with only public Supabase values).
- Use fake, obviously fake secrets (`sk_test_FAKE_EXAMPLE_...`). Never put a real key in the repository; redact to the first 4 characters when printing.
- Keep shared fixtures clean of unrelated rules so one rule's fixture does not fail another rule's test.

## Rule checklist

- [ ] Metadata row in `packages/core/src/rules/metadata.ts` (id, title, tier, severity, description, why it matters, standards mapping, `implemented: true`).
- [ ] Rule implemented in `packages/core/src/rules/<rule>.ts` and registered with one line in `packages/core/src/rules/index.ts`.
- [ ] One test file `packages/core/src/rules/<rule>.test.ts` using `scan(path)`.
- [ ] Vulnerable, safe and must-not-fire fixtures under `fixtures/`.
- [ ] Findings carry `ruleId, severity, confidence, file, line, message, fix`; paths are relative with forward slashes; output order is deterministic.
- [ ] Confidence reflects the evidence (race and dedupe shapes are medium; unresolved imports lower it).
- [ ] Rule page regenerated: `UPDATE_RULE_DOCS=1 pnpm exec vitest run docs`.
- [ ] README rules table row updated (Status, Tier, Evidence strength). A test checks it against the metadata.
- [ ] If the rule applies to the example apps, update `examples/expected-findings.json` (move it from `pending` to `seeded`) and regenerate the sample report: `UPDATE_SAMPLE_REPORT=1 pnpm exec vitest run scripts`.
- [ ] Evidence wording follows the discipline in `PRD.md` section 2: do not describe webhook forgery, credit races or entitlement tampering as mass incidents, and do not quote vendor statistics without provenance.

## Documentation

Do not add claims you cannot source. Cite files in `research/` for evidence statements, and label anything unexecuted as a static reading.
