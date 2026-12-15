import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Queryable } from "./queryable.js";
import { withReadOnly, type IntrospectOptions } from "./introspect.js";

/**
 * Lints from supabase/splinter (PostgreSQL License, see vendor/splinter/LICENSE) run verbatim, except that the
 * `create view lint."..." as` header is dropped so the SELECT runs without creating anything.
 */
const VENDOR_DIR = fileURLToPath(new URL("../vendor/splinter/", import.meta.url));

export interface SplinterLint {
  name: string;
  title: string;
  level: string;
  detail: string;
  remediation: string;
  metadata: unknown;
}

export async function runSplinter(db: Queryable, options: IntrospectOptions = {}): Promise<SplinterLint[]> {
  const files = (await readdir(VENDOR_DIR)).filter((f) => f.endsWith(".sql")).sort();
  const queries = await Promise.all(
    files.map(async (f) => (await readFile(join(VENDOR_DIR, f), "utf8")).replace(/^\s*create\s+view\s+lint\."[^"]+"\s+as\s+/i, "").replace(/;\s*$/, "")),
  );
  return withReadOnly(db, options, async () => {
    const out: SplinterLint[] = [];
    for (const q of queries) out.push(...(await db.query<SplinterLint>(q)).rows);
    return out;
  });
}
