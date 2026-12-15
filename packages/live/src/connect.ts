import pg from "pg";
import type { Queryable } from "./queryable.js";

/** Removes credentials from any text: URL userinfo, plus the password and user from `url` wherever they appear. */
export function redact(text: string, url?: string): string {
  let out = text;
  if (url) {
    const secrets = new Set<string>([url]);
    try {
      const u = new URL(url);
      for (const part of [u.password, u.username]) {
        if (!part) continue;
        secrets.add(part);
        try {
          secrets.add(decodeURIComponent(part));
        } catch {
          /* keep the raw form only */
        }
      }
    } catch {
      /* not a parsable URL: still redact the raw text below */
    }
    // Replace the whole URL first (as a redacted form), then any lone credential.
    out = out.split(url).join(redact(url));
    for (const secret of [...secrets].filter((s) => s !== url).sort((a, b) => b.length - a.length)) out = out.split(secret).join("***");
  }
  return out.replace(/\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@]*@/gi, "$1***@");
}

export interface Connection extends Queryable {
  close(): Promise<void>;
}

/** Connects with `pg`. Errors are rewritten so they can never contain the connection string or password. */
export async function connect(url: string): Promise<Connection> {
  if (!/^postgres(ql)?:\/\//i.test(url)) throw new Error("the database URL must be a postgres:// or postgresql:// URL");
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 10_000 });
  try {
    await client.connect();
  } catch (error) {
    const reason = redact(error instanceof Error ? error.message : String(error), url);
    throw new Error(`could not connect to the database: ${reason}`);
  }
  return {
    query: async <T>(sql: string, params?: unknown[]) => {
      try {
        const result = await client.query(sql, params as unknown[]);
        return { rows: result.rows as T[] };
      } catch (error) {
        throw new Error(redact(error instanceof Error ? error.message : String(error), url));
      }
    },
    close: () => client.end(),
  };
}
