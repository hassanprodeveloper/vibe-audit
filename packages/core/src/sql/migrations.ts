import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export interface MigrationFile {
  /** Path relative to the project root, forward slashes. */
  file: string;
}

const sqlIn = async (root: string, dir: string): Promise<string[]> =>
  (await readdir(join(root, dir)).catch(() => [])).filter((n) => n.endsWith(".sql")).sort().map((n) => `${dir}/${n}`);

/**
 * Migration files in replay order: `supabase/migrations`, then `drizzle/migrations` (4 of 100 Lovable TanStack
 * projects). Drizzle files only count when the project uses Supabase, because plain Postgres has no anon role.
 */
export async function listMigrations(root: string): Promise<MigrationFile[]> {
  const files = await sqlIn(root, "supabase/migrations");
  const config = await readFile(join(root, "supabase/config.toml"), "utf8").catch(() => "");
  const pkg = await readFile(join(root, "package.json"), "utf8").catch(() => "");
  if (config !== "" || /"@supabase\//.test(pkg) || files.length > 0) files.push(...(await sqlIn(root, "drizzle/migrations")));
  return files.map((file) => ({ file }));
}
