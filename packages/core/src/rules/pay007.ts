import type { Finding } from "../types.js";
import { isEnvFile, type ProjectRule } from "./project-rule.js";
import { findSecrets, parseEnv, redact } from "./secrets.js";

const PUBLIC_WEBHOOK_SECRET = /^(NEXT_PUBLIC|VITE|EXPO_PUBLIC|NUXT_PUBLIC|REACT_APP|PUBLIC)_\w*(WEBHOOK_?SECRET|WHSEC)\w*$/i;

const FIX = "// Read it server-side only, from a non-public variable:\nconst secret = process.env.STRIPE_WEBHOOK_SECRET!; // rotate the exposed one in the Stripe dashboard";

export const pay007: ProjectRule = ({ files, isGitIgnored }) => {
  const out: Finding[] = [];
  const add = (file: string, line: number, message: string): void => {
    out.push({ ruleId: "PAY-007", severity: "critical", confidence: "high", file, line, message, fix: { type: "ts", code: FIX } });
  };
  for (const f of files) {
    if (isGitIgnored(f.path) || !/\.(tsx?|jsx?|mjs|cjs|mts|cts|json|toml|ya?ml|env)$|(^|\/)\.env/.test(f.path)) continue;
    for (const hit of findSecrets(f.text)) {
      if (hit.kind === "stripe-webhook-secret") add(f.path, hit.line, `Stripe webhook signing secret (${hit.redacted}) is hardcoded in ${f.path}. Anyone who reads the repository can forge webhooks.`);
    }
    if (isEnvFile(f.path)) {
      for (const e of parseEnv(f.text)) {
        if (e.value !== "" && PUBLIC_WEBHOOK_SECRET.test(e.name)) add(f.path, e.line, `${e.name} (${redact(e.value)}) carries a public prefix, so the build ships the webhook secret to every browser.`);
      }
      continue;
    }
    f.text.split("\n").forEach((line, i) => {
      const m = /\b(?:process\.env|import\.meta\.env)\.([A-Z0-9_]+)/.exec(line);
      if (m && PUBLIC_WEBHOOK_SECRET.test(m[1] as string)) add(f.path, i + 1, `${m[1]} carries a public prefix, so the build ships the webhook secret to every browser.`);
    });
  }
  return out;
};
