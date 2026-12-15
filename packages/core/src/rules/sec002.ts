import type { ProjectFile } from "../project-files.js";
import type { Finding } from "../types.js";
import { isEnvFile, type ProjectRule } from "./project-rule.js";
import { findSecrets, parseEnv } from "./secrets.js";

const CODE = /\.(tsx?|jsx?|mjs|cjs|mts|cts)$/;
const USE_CLIENT = /^\s*(\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*["']use client["']/;
const SERVER_ONLY = /(^|\/)(supabase\/functions|api|scripts)\/|\.server\.[jt]sx?$|\.functions\.[jt]sx?$|(^|\/)(route|server|middleware|proxy)\.[jt]sx?$|\.(test|spec)\.[jt]sx?$|(^|\/)[\w.-]*\.config\.[jt]s$/;
const SERVER_CODE = /createServerFn|server:\s*\{\s*(handlers|middleware)|["']use server["']/;

/** Env var prefixes that frameworks inline into the browser bundle. */
const PUBLIC_PREFIX = /^(NEXT_PUBLIC|VITE|EXPO_PUBLIC|NUXT_PUBLIC|REACT_APP|GATSBY|PUBLIC)_/;
const SECRET_NAME = /SECRET|SERVICE_?ROLE|PRIVATE|PASSWORD|OPENAI|ANTHROPIC|STRIPE_SK|DATABASE_URL|WEBHOOK/i;
const PUBLIC_BY_DESIGN = /PUBLISHABLE|ANON/i;
const PROP_SECRET_NAME = /SECRET|SERVICE_?ROLE|PRIVATE|PASSWORD|TOKEN|API_?KEY|DATABASE_URL/i;

const lineOf = (text: string, index: number): number => text.slice(0, index).split("\n").length;

function isClientModule(file: ProjectFile, isNext: boolean): boolean {
  if (!CODE.test(file.path) || SERVER_ONLY.test(file.path) || SERVER_CODE.test(file.text)) return false;
  if (USE_CLIENT.test(file.text)) return true;
  if (isNext) return /(^|\/)pages\/(?!api\/)/.test(file.path) && !/(^|\/)pages\/_/.test(file.path);
  return /^src\//.test(file.path);
}

function resolveImport(byPath: Map<string, ProjectFile>, from: string, spec: string): ProjectFile | undefined {
  const bases = spec.startsWith(".")
    ? [join(dirname(from), spec)]
    : /^[@~]\//.test(spec) ? [spec.slice(2), `src/${spec.slice(2)}`] : [];
  for (const base of bases) {
    for (const ext of ["", ".tsx", ".ts", ".jsx", ".js", "/index.tsx", "/index.ts", "/index.jsx", "/index.js"]) {
      const hit = byPath.get(base + ext);
      if (hit) return hit;
    }
  }
  return undefined;
}

const dirname = (p: string): string => p.split("/").slice(0, -1).join("/");
function join(dir: string, rel: string): string {
  const parts = dir === "" ? [] : dir.split("/");
  for (const seg of rel.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== ".") parts.push(seg);
  }
  return parts.join("/");
}

/** Local binding name to module specifier for the imports of a file. */
function importsOf(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of text.matchAll(/import\s+(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*["']([^"']+)["']/g)) {
    if (m[1]) out.set(m[1], m[3] as string);
    for (const part of (m[2] ?? "").split(",")) {
      const name = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (name) out.set(name, m[3] as string);
    }
  }
  return out;
}

const FIX = [
  "// Keep secrets on the server. Rename the variable without the public prefix and read it only in server code:",
  "//   STRIPE_SECRET_KEY=...            (not NEXT_PUBLIC_/VITE_)",
  "// Call the provider from a route handler, Server Action or Edge Function, never from a component.",
  "// If the key was ever shipped, rotate it.",
].join("\n");

export const sec002: ProjectRule = ({ files }) => {
  const out: Finding[] = [];
  const add = (file: string, line: number, message: string): void => {
    out.push({ ruleId: "SEC-002", severity: "critical", confidence: "high", file, line, message, fix: { type: "ts", code: FIX } });
  };
  const isNext = files.some((f) => f.path === "package.json" && /"next"\s*:/.test(f.text));
  const byPath = new Map(files.map((f) => [f.path, f]));

  for (const f of files) {
    if (isEnvFile(f.path)) {
      for (const e of parseEnv(f.text)) {
        if (e.value !== "" && PUBLIC_PREFIX.test(e.name) && SECRET_NAME.test(e.name) && !PUBLIC_BY_DESIGN.test(e.name)) {
          add(f.path, e.line, `${e.name} is defined with a public prefix, so the build inlines its value into the browser bundle. Secrets must not use NEXT_PUBLIC_/VITE_ names.`);
        }
      }
      continue;
    }
    if (!CODE.test(f.path)) continue;

    if (isClientModule(f, isNext)) {
      for (const hit of findSecrets(f.text)) {
        add(f.path, hit.line, `${hit.label} (${hit.redacted}) is hardcoded in a client module, so it ships to every visitor's browser.`);
      }
    }

    const seen = new Set<number>();
    for (const m of f.text.matchAll(/\b(?:process\.env|import\.meta\.env)\.([A-Z][A-Z0-9_]*)/g)) {
      const name = m[1] as string;
      if (!PUBLIC_PREFIX.test(name) || !SECRET_NAME.test(name) || PUBLIC_BY_DESIGN.test(name)) continue;
      const line = lineOf(f.text, m.index);
      if (seen.has(line)) continue;
      seen.add(line);
      add(f.path, line, `${name} carries a public prefix, so its value is inlined into the browser bundle. Secrets must not use NEXT_PUBLIC_/VITE_ names.`);
    }

    // RSC props: a server component handing a non-public secret to a "use client" component serialises it into the page payload.
    if (isNext && CODE.test(f.path) && !USE_CLIENT.test(f.text)) {
      const imports = importsOf(f.text);
      for (const m of f.text.matchAll(/\w+=\{[^{}]*process\.env\.([A-Z][A-Z0-9_]*)/g)) {
        const name = m[1] as string;
        if (PUBLIC_PREFIX.test(name) || !PROP_SECRET_NAME.test(name) || PUBLIC_BY_DESIGN.test(name)) continue;
        const tag = [...f.text.slice(0, m.index).matchAll(/<([A-Z][\w.]*)/g)].pop()?.[1];
        const spec = tag ? imports.get(tag.split(".")[0] as string) : undefined;
        const target = spec ? resolveImport(byPath, f.path, spec) : undefined;
        if (!tag || !target || !USE_CLIENT.test(target.text)) continue;
        add(f.path, lineOf(f.text, m.index + m[0].lastIndexOf("process.env")), `${name} is passed as a prop to the client component <${tag}>. React serialises props into the page payload, so the secret reaches the browser.`);
      }
    }
  }
  return out;
};
