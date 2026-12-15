import { loadMigrationSchema, type Diagnostic, type Finding } from "@hassanprodeveloper/core";
import { connect, redact } from "./connect.js";
import { detectDrift } from "./drift.js";
import { liveFindings } from "./findings.js";
import { introspect } from "./introspect.js";
import type { Queryable } from "./queryable.js";
import { runSplinter } from "./splinter.js";

export interface ScanLiveOptions {
  /** Project root holding `supabase/migrations`. */
  root: string;
  /** A postgres:// URL. Never logged; errors are redacted. */
  url?: string;
  /** An already open connection (tests, or a custom driver). Used instead of `url`. */
  db?: Queryable;
  allowPrivilegedRole?: boolean;
}

/** Live mode: introspect the database, run schema rules on it, diff it against the migrations and run vendored splinter lints. */
export async function scanLive(options: ScanLiveOptions): Promise<{ findings: Finding[]; diagnostics: Diagnostic[] }> {
  const connection = options.db ? undefined : await connect(options.url ?? "");
  const db = options.db ?? connection!;
  const read = { allowPrivilegedRole: options.allowPrivilegedRole === true };
  try {
    const live = await introspect(db, read);
    const migrations = await loadMigrationSchema(options.root);
    const lints = await runSplinter(db, read);
    return {
      findings: [...liveFindings(live), ...detectDrift(migrations.schema, live)],
      diagnostics: lints.map((l) => ({
        code: `SPLINTER-${l.name}`,
        severity: "warning" as const,
        file: "live",
        line: 1,
        message: `splinter (${l.level}): ${l.detail}`,
      })),
    };
  } catch (error) {
    throw new Error(redact(error instanceof Error ? error.message : String(error), options.url));
  } finally {
    await connection?.close().catch(() => undefined);
  }
}
