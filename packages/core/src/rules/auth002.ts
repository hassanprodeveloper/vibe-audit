import type { Finding } from "../types.js";
import { isClientModule } from "./client-module.js";
import type { ProjectRule } from "./project-rule.js";

const CREDENTIAL_NAME = String.raw`\w*(?:password|passwd|passcode|pin|secret|apikey|api_key)\w*`;
const NOT_A_CREDENTIAL = /^(password|text|email|number|hidden|tel|current-password|new-password|)$/i;
const AUTH_FLAG = String.raw`["'](?:is_?authenticated|is_?auth|is_?logged_?in|logged_?in|is_?admin|admin|authenticated|auth|is_?authorized|user_?role|role)["']`;

/** `password === "literal"` (either order), or compared with a public (NEXT_PUBLIC_/VITE_) env var. */
const LITERAL_COMPARE = new RegExp(String.raw`\b${CREDENTIAL_NAME}\s*[!=]==?\s*(["'\`])([^"'\`]*)\1|(["'\`])([^"'\`]*)\3\s*[!=]==?\s*${CREDENTIAL_NAME}\b`, "i");
const ENV_COMPARE = new RegExp(String.raw`[!=]==?\s*(?:import\.meta\.env|process\.env)\.(?:VITE|NEXT_PUBLIC)_\w*(?:PASSWORD|PASSCODE|PIN|SECRET|ADMIN_?KEY)\w*|(?:PASSWORD|PASSCODE|PIN|SECRET)\w*\s*[!=]==?\s*(?:import\.meta\.env|process\.env)`, "i");
const FLAG_WRITE = new RegExp(String.raw`(?:localStorage|sessionStorage)\.setItem\(\s*${AUTH_FLAG}\s*,\s*["']?(?:true|1|admin|yes)["']?\s*\)`, "i");
const FLAG_READ = new RegExp(String.raw`(?:localStorage|sessionStorage)\.getItem\(\s*${AUTH_FLAG}\s*\)\s*[!=]==?\s*["']?(?:true|1|admin|yes)["']?`, "i");

const FIX = [
  "// Authenticate on the server and let the platform hold the session:",
  "const { error } = await supabase.auth.signInWithPassword({ email, password });",
  "// Authorise in RLS / the server (never from a flag the user can edit in devtools):",
  "//   using (public.has_role(auth.uid(), 'admin'))",
].join("\n");

export const auth002: ProjectRule = ({ files }) => {
  const isNext = files.some((f) => f.path === "package.json" && /"next"\s*:/.test(f.text));
  const out: Finding[] = [];
  for (const f of files) {
    if (!isClientModule(f, isNext)) continue;
    f.text.split("\n").forEach((line, i) => {
      if (/^\s*(\/\/|\*)/.test(line)) return;
      const literal = LITERAL_COMPARE.exec(line);
      const value = literal?.[2] ?? literal?.[4];
      const isLiteralCredential = literal !== null && value !== undefined && !NOT_A_CREDENTIAL.test(value);
      const kind = isLiteralCredential || ENV_COMPARE.test(line) ? "credential" : FLAG_WRITE.test(line) || FLAG_READ.test(line) ? "flag" : undefined;
      if (!kind) return;
      out.push({
        ruleId: "AUTH-002",
        severity: "high",
        confidence: kind === "credential" ? "high" : "medium",
        file: f.path,
        line: i + 1,
        message:
          kind === "credential"
            ? "A credential is compared in browser code, so it ships in the JavaScript bundle and anyone can read it or skip the check. Authenticate on the server."
            : "Login state is a localStorage/sessionStorage flag that any visitor can set in devtools (localStorage.setItem(\"isAdmin\", \"true\")). Use a server-issued session and enforce access in RLS or the server.",
        fix: { type: "ts", code: FIX },
      });
    });
  }
  return out;
};
