# Build conventions (read before changing code)

- Spec: `PRD.md` (v0.3). Vocabulary: `GLOSSARY.md`. Decisions: `docs/adr/`. Evidence: `research/` (especially 04, 07, 09, 10 for rule accuracy and real code shapes).
- Tickets live in `.scratch/<slice>/issues/NN-*.md`; add new ones there for your slice before building if none exist.
- **TDD, vertical slices:** one failing test, then the minimum code to pass, repeat. Never write all tests first. No refactoring inside the red-green loop.
- **Seams (approved):** test only through each package's public interface. Core rules: `scan(path)` against fixture directories under `/fixtures/<rule-or-feature>/{vulnerable,safe*}` (use `fixture()` from `packages/core/src/test-helpers.ts`). Other packages: their public entry point (CLI function or subprocess, Action entry, report renderer). Do not mock internal collaborators.
- Every rule needs a vulnerable fixture and at least one safe fixture, built from real shapes in `research/09` (recreated synthetically, never copied from repos). Include a "must not fire" fixture for each known false-positive shape.
- **Register rules** in `packages/core/src/rules/index.ts` (one line each). One test file per rule: `rules/<rule>.test.ts`.
- Finding fields: `ruleId, severity, confidence, file, line, message, fix`. Keep file paths relative with forward slashes. Output order must be deterministic.
- **Git:** commit after every task with a Conventional Commit message, keeping build, typecheck (`pnpm exec tsc -b`) and tests (`pnpm exec vitest run`) green. NEVER add AI attribution: no `Co-Authored-By` trailer, no "Generated with" line.
- Never run code from cloned third-party repos, never contact deployed apps, never print real secrets (redact to first 4 chars).
- Node 22+, ESM, TypeScript strict. Prefer plain data and small functions; no speculative abstractions.
