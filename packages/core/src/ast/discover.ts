import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Profile, SqlFile } from "./facts.js";

const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", ".next", ".output", ".vercel", ".turbo", "coverage", ".wrangler"]);
const CODE_FILE = /\.(ts|tsx|js|jsx|mjs|mts)$/;
const MAX_CODE_BYTES = 400_000;

export interface ProjectFiles {
  /** Relative path (forward slashes) to source text, code files only. */
  code: Map<string, string>;
  /** Every relative file path, sorted. */
  all: string[];
  sqlFiles: SqlFile[];
  packageJson: Record<string, unknown> | undefined;
  configToml: string | undefined;
}

async function walk(root: string, dir: string, out: string[]): Promise<void> {
  const entries = await readdir(join(root, dir), { withFileTypes: true });
  for (const entry of entries) {
    const rel = dir === "" ? entry.name : `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) await walk(root, rel, out);
    } else if (entry.isFile()) out.push(rel);
  }
}

const readOptional = (path: string): Promise<string | undefined> => readFile(path, "utf8").catch(() => undefined);

export async function loadProject(root: string): Promise<ProjectFiles> {
  const all: string[] = [];
  await walk(root, "", all);
  all.sort();

  const code = new Map<string, string>();
  await Promise.all(
    all
      .filter((f) => CODE_FILE.test(f) && !f.endsWith(".d.ts") && !/\.(test|spec)\.[tj]sx?$/.test(f))
      .map(async (f) => {
        const text = await readFile(join(root, f), "utf8");
        if (text.length <= MAX_CODE_BYTES) code.set(f, text);
      }),
  );

  const sqlFiles: SqlFile[] = [];
  for (const f of all.filter((p) => /(^|\/)supabase\/migrations\/[^/]+\.sql$/.test(p))) {
    sqlFiles.push({ file: f, text: await readFile(join(root, f), "utf8") });
  }

  const pkgText = await readOptional(join(root, "package.json"));
  let packageJson: Record<string, unknown> | undefined;
  try {
    packageJson = pkgText ? (JSON.parse(pkgText) as Record<string, unknown>) : undefined;
  } catch {
    packageJson = undefined;
  }
  return { code, all, sqlFiles, packageJson, configToml: await readOptional(join(root, "supabase/config.toml")) };
}

function hasDependency(pkg: Record<string, unknown> | undefined, name: string): boolean {
  if (!pkg) return false;
  return ["dependencies", "devDependencies"].some((k) => name in ((pkg[k] as Record<string, unknown> | undefined) ?? {}));
}

export function detectProfile(files: ProjectFiles): Profile {
  const { all, packageJson } = files;
  if (all.some((f) => f.startsWith(".bolt/"))) return "bolt";
  if (hasDependency(packageJson, "lovable-tagger") || hasDependency(packageJson, "@tanstack/react-start")) return "lovable";
  if (hasDependency(packageJson, "next")) return "next";
  if (all.some((f) => f.startsWith("supabase/functions/") || f === "supabase/config.toml")) return "lovable";
  return "unknown";
}

/**
 * Value Supabase applies when a function has no `verify_jwt` entry in config.toml.
 * TODO: verify against real Lovable exports (research/11 may land later). Supabase docs say the
 * default is true, and research/09 saw functions without a block behaving that way, but Lovable
 * scaffolds may write explicit blocks that change what "absent" means in practice.
 */
export const DEFAULT_VERIFY_JWT = true;

/** Parses `[functions.<name>]` / `verify_jwt = <bool>` pairs from supabase/config.toml. */
export function parseVerifyJwt(toml: string | undefined): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  if (!toml) return result;
  let current: string | undefined;
  for (const raw of toml.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const header = /^\[functions\.(?:"([^"]+)"|([^\]\s]+))\]$/.exec(line);
    if (header) {
      current = header[1] ?? header[2];
      continue;
    }
    if (line.startsWith("[")) {
      current = undefined;
      continue;
    }
    const value = /^verify_jwt\s*=\s*(true|false)$/.exec(line);
    if (current && value) result[current] = value[1] === "true";
  }
  return result;
}
