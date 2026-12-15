import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { globToRegExp } from "./config.js";

/** A text file anywhere in the project (path relative to the root, forward slashes). */
export interface ProjectFile {
  path: string;
  text: string;
}

const SKIPPED_DIRS = new Set(["node_modules", ".git", "dist", "build", ".next", ".output", ".vercel", ".turbo", "coverage", ".wrangler", ".svelte-kit"]);
const TEXT_EXTENSION = /\.(ts|tsx|js|jsx|mjs|cjs|mts|cts|sql|json|toml|ya?ml|sh|env|properties|conf|ini)$/i;
const ENV_FILE = /^\.env(\.|$)/;
const BACKUP_SUFFIX = /\.(backup|bak|old|orig|save)$/i;
const LOCKFILES = new Set(["package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "npm-shrinkwrap.json"]);
const MAX_BYTES = 500_000;
const MAX_LOCK_BYTES = 6_000_000;

async function walk(root: string, dir: string, out: ProjectFile[]): Promise<void> {
  const entries = await readdir(join(root, dir), { withFileTypes: true }).catch(() => []);
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const rel = dir === "" ? entry.name : `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) await walk(root, rel, out);
      continue;
    }
    if (!entry.isFile() || entry.name.endsWith(".d.ts")) continue;
    const base = entry.name.replace(BACKUP_SUFFIX, "");
    const wanted = TEXT_EXTENSION.test(base) || ENV_FILE.test(base) || LOCKFILES.has(entry.name) || entry.name === ".gitignore";
    if (!wanted) continue;
    const size = (await stat(join(root, rel))).size;
    if (size > (LOCKFILES.has(entry.name) ? MAX_LOCK_BYTES : MAX_BYTES)) continue;
    out.push({ path: rel, text: await readFile(join(root, rel), "utf8") });
  }
}

/** Every text file a project rule may read: code, SQL, config, `.env*` (also backups) and lockfiles. Sorted by path. */
export async function collectProjectFiles(root: string): Promise<ProjectFile[]> {
  const files: ProjectFile[] = [];
  await walk(root, "", files);
  return files.sort((a, b) => (a.path < b.path ? -1 : 1));
}

/** Minimal `.gitignore` support: comments, negation, `dir/`, anchored paths and `*`/`**` globs. Root file only. */
export function gitIgnoreMatcher(gitignore: string | undefined): (path: string) => boolean {
  const rules = (gitignore ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#"))
    .map((raw) => {
      const negated = raw.startsWith("!");
      let pattern = negated ? raw.slice(1) : raw;
      const dirOnly = pattern.endsWith("/");
      if (dirOnly) pattern = pattern.slice(0, -1);
      const anchored = pattern.includes("/");
      pattern = pattern.replace(/^\//, "");
      const re = globToRegExp(pattern);
      return { negated, dirOnly, anchored, re };
    });
  return (path) => {
    const parts = path.split("/");
    let ignored = false;
    for (const rule of rules) {
      let hit = false;
      for (let i = 1; i <= parts.length && !hit; i++) {
        const isFile = i === parts.length;
        if (rule.dirOnly && isFile) continue;
        const candidate = rule.anchored ? parts.slice(0, i).join("/") : (parts[i - 1] as string);
        if (rule.anchored && !(rule.re.test(candidate))) continue;
        if (!rule.anchored && !rule.re.test(candidate)) continue;
        hit = true;
      }
      if (hit) ignored = !rule.negated;
    }
    return ignored;
  };
}
