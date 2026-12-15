import { mkdtemp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse, loadModule, scan as tokenize } from "libpg-query";
import type { Diagnostic } from "../types.js";

export interface Sanitized {
  /** Directory to scan: the original root, or a temp copy with unparsable statements blanked out. */
  root: string;
  diagnostics: Diagnostic[];
}

const lineOf = (text: string, offset: number): number => text.slice(0, offset).split("\n").length;

async function parses(sql: string): Promise<string | undefined> {
  try {
    await parse(sql);
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/**
 * Parses every migration statement by statement. Statements that fail to parse become diagnostics and
 * are replaced by spaces (newlines kept) in a temp copy, so later statements keep their line numbers.
 */
export async function sanitizeMigrations(root: string): Promise<Sanitized> {
  await loadModule();
  const dir = join(root, "supabase", "migrations");
  const names = (await readdir(dir).catch(() => [])).filter((n) => n.endsWith(".sql")).sort();
  const diagnostics: Diagnostic[] = [];
  const rewritten = new Map<string, string>();

  for (const name of names) {
    const sql = await readFile(join(dir, name), "utf8");
    if ((await parses(sql)) === undefined) continue;
    const file = `supabase/migrations/${name}`;
    const { tokens } = await tokenize(sql);
    let out = sql;
    let start = 0;
    const boundaries = tokens.filter((t) => t.tokenName === "ASCII_59").map((t) => t.end);
    boundaries.push(sql.length);
    for (const end of boundaries) {
      const statement = sql.slice(start, end);
      if (statement.trim() !== "" && statement.trim() !== ";") {
        const reason = await parses(statement);
        if (reason !== undefined) {
          const offset = start + (statement.length - statement.trimStart().length);
          diagnostics.push({ code: "sql-parse-error", severity: "error", file, line: lineOf(sql, offset), message: `Could not parse SQL statement: ${reason}` });
          out = out.slice(0, start) + statement.replace(/[^\n]/g, " ") + out.slice(end);
        }
      }
      start = end;
    }
    rewritten.set(name, out);
  }

  if (rewritten.size === 0) return { root, diagnostics };
  const tmp = await mkdtemp(join(tmpdir(), "vibe-audit-"));
  await mkdir(join(tmp, "supabase", "migrations"), { recursive: true });
  for (const name of names) {
    await writeFile(join(tmp, "supabase", "migrations", name), rewritten.get(name) ?? (await readFile(join(dir, name), "utf8")));
  }
  return { root: tmp, diagnostics };
}
