import type { Finding } from "../types.js";
import { BACKUP_ENV, isEnvFile, type ProjectRule } from "./project-rule.js";
import { envSecrets } from "./secrets.js";

const TEMPLATE = /\.(example|sample|template|dist)$/i;

const FIX = [
  "# 1. Stop tracking the file and ignore it from now on:",
  "git rm --cached .env",
  "echo \".env\" >> .gitignore",
  "# 2. Rotate every secret that was in it, and set them in your hosting provider instead.",
  "# Only the public Supabase URL and publishable/anon key are safe to commit.",
].join("\n");

/** A committed env file is only a finding when it holds a secret: Lovable commits the public-only .env on purpose. */
export const sec004: ProjectRule = ({ files, isGitIgnored }) =>
  files
    .filter((f) => isEnvFile(f.path) && !BACKUP_ENV.test(f.path) && !TEMPLATE.test(f.path) && !isGitIgnored(f.path))
    .flatMap((f): Finding[] => {
      const secrets = envSecrets(f.text);
      const first = secrets[0];
      if (!first) return [];
      return [
        {
          ruleId: "SEC-004",
          severity: "high",
          confidence: secrets.some((s) => s.confidence === "high") ? "high" : "medium",
          file: f.path,
          line: first.line,
          message: `${f.path} is committed (not git-ignored) and holds secrets: ${[...new Set(secrets.map((s) => s.name))].join(", ")}. Anyone with repository access can read them.`,
          fix: { type: "ts", code: FIX },
        },
      ];
    });
