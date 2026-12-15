import type { Finding } from "../types.js";
import { BACKUP_ENV, type ProjectRule } from "./project-rule.js";
import { envSecrets, findSecrets } from "./secrets.js";

const FIX = [
  "-- Rotate the leaked key first. Then read secrets from Vault instead of embedding them:",
  "--   select vault.create_secret('<new service role key>', 'service_role_key');",
  "select net.http_post(",
  "  url := 'https://<project>.supabase.co/functions/v1/<fn>',",
  "  headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key'))",
  ");",
].join("\n");

export const sec006: ProjectRule = ({ files, isGitIgnored }) => {
  const out: Finding[] = [];
  for (const f of files) {
    if (isGitIgnored(f.path)) continue;
    if (f.path.endsWith(".sql")) {
      const job = /cron\.schedule|net\.http_/i.test(f.text) ? " (pg_cron/pg_net job)" : "";
      for (const hit of findSecrets(f.text)) {
        out.push({
          ruleId: "SEC-006",
          severity: "critical",
          confidence: "high",
          file: f.path,
          line: hit.line,
          message: `${hit.label} (${hit.redacted}) is embedded in SQL${job}. Migrations are committed and replayed everywhere, so every developer and every database restore carries the key.`,
          fix: { type: "sql", code: FIX },
        });
      }
    } else if (BACKUP_ENV.test(f.path)) {
      const [first] = envSecrets(f.text);
      if (!first) continue;
      out.push({
        ruleId: "SEC-006",
        severity: "critical",
        confidence: first.confidence,
        file: f.path,
        line: first.line,
        message: `Backup env file ${f.path} is committed and holds ${first.name}. Backup copies of .env files escape .gitignore patterns such as \`.env\` and keep real secrets in the repository.`,
        fix: { type: "ts", code: `git rm --cached ${f.path}\necho ".env*.backup\\n.env*.bak\\n.env*.old" >> .gitignore\n# then rotate every secret that was in it` },
      });
    }
  }
  return out;
};
