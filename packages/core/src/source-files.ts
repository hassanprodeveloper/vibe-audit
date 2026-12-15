import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

/** A source file a rule can read without parsing it (path is relative to the scanned root, forward slashes). */
export interface SourceFile {
  path: string;
  text: string;
}

const SOURCE_DIRS = ["src", "supabase/functions"];
const SOURCE_EXTENSION = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
const SKIPPED_DIRS = new Set(["node_modules", "dist", "build", ".next", ".git"]);

async function walk(root: string, relative: string, out: SourceFile[]): Promise<void> {
  const entries = await readdir(join(root, relative), { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const path = `${relative}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) await walk(root, path, out);
    } else if (SOURCE_EXTENSION.test(entry.name) && !entry.name.endsWith(".d.ts")) {
      out.push({ path, text: await readFile(join(root, path), "utf8") });
    }
  }
}

/** Application code under `src/**` and `supabase/functions/**`, sorted by path. */
export async function collectSourceFiles(root: string): Promise<SourceFile[]> {
  const files: SourceFile[] = [];
  for (const dir of SOURCE_DIRS) await walk(root, dir, files);
  return files.sort((a, b) => (a.path < b.path ? -1 : 1));
}
