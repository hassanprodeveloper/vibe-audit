import type { Finding } from "../types.js";
import type { ProjectRule } from "./project-rule.js";
import { findSecrets } from "./secrets.js";

const SCANNED = /\.(ts|tsx|js|jsx|mjs|cjs|mts|cts|sql|json|toml|ya?ml|sh|env|properties|conf|ini)$|(^|\/)\.env/i;
const NOT_SECRET_FILE = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lock)$/;

const FIX = [
  "// 1. Rotate the key in the provider dashboard: it must be treated as compromised.",
  "// 2. Read it from the environment instead of source:",
  "const key = process.env.STRIPE_SECRET_KEY!; // Deno: Deno.env.get(\"STRIPE_SECRET_KEY\")",
  "// 3. Remove it from git history (git filter-repo) if the repository was ever shared.",
].join("\n");

/** Minimal built-in secret rules (ADR 0003): known Stripe and Supabase formats, never generic entropy. */
export const sec001: ProjectRule = ({ files, isGitIgnored }) =>
  files
    .filter((f) => SCANNED.test(f.path) && !NOT_SECRET_FILE.test(f.path) && !isGitIgnored(f.path))
    .flatMap((f) =>
      findSecrets(f.text).map(
        (hit): Finding => ({
          ruleId: "SEC-001",
          severity: "critical",
          confidence: "high",
          file: f.path,
          line: hit.line,
          message: `${hit.label} (${hit.redacted}) is committed in ${f.path}. Anyone with repository access has it, so treat it as compromised.`,
          fix: { type: "ts", code: FIX },
        }),
      ),
    );
