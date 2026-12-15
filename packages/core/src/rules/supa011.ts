import type { Finding } from "../types.js";
import type { Schema } from "../sql/schema.js";
import type { SourceFile } from "../source-files.js";

/** `.rpc('name'`, `.rpc("name"` or `.rpc(`name`` with an optional generic and any whitespace. */
const RPC_CALL = /\.rpc\s*(?:<[^>()]*>)?\s*\(\s*(['"`])([A-Za-z_][\w]*)\1/g;
const SUPABASE_IMPORT = /@supabase\/(supabase-js|ssr)|\.rpc\s*\(/;

interface RpcCall {
  name: string;
  file: string;
  line: number;
}

/** Blank out comments (keeping offsets and newlines) so commented-out calls are ignored. */
const stripComments = (text: string): string =>
  text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, " "));

function rpcCalls(files: SourceFile[]): RpcCall[] {
  const calls: RpcCall[] = [];
  for (const file of files) {
    const text = stripComments(file.text);
    for (const m of text.matchAll(RPC_CALL)) {
      const literalAt = m.index! + m[0].lastIndexOf(m[1]! + m[2]!);
      calls.push({ name: m[2]!, file: file.path, line: text.slice(0, literalAt).split("\n").length });
    }
  }
  return calls;
}

export function supa011(schema: Schema, sourceFiles: SourceFile[]): Finding[] {
  const calls = rpcCalls(sourceFiles);
  const usesSupabase = schema.hasSupabaseConfig || calls.length > 0 || sourceFiles.some((f) => SUPABASE_IMPORT.test(f.text));

  if (schema.migrationCount === 0) {
    if (!usesSupabase) return [];
    const first = calls[0];
    const names = [...new Set(calls.map((c) => c.name))];
    return [
      {
        ruleId: "SUPA-011",
        severity: "medium",
        confidence: "medium",
        file: first?.file ?? "supabase/config.toml",
        line: first?.line ?? 1,
        message:
          `The project uses Supabase but commits no migrations (no supabase/migrations/*.sql), so its policies, grants and functions cannot be checked and may drift from production.` +
          (names.length > 0 ? ` Code calls these RPCs: ${names.join(", ")}.` : ""),
        fix: { type: "sql", code: "-- Capture the deployed schema in version control:\n--   supabase db pull\n-- then commit supabase/migrations and re-run the scan." },
      },
    ];
  }

  const defined = new Set(schema.functions.map((f) => f.name));
  const reported = new Set<string>();
  const findings: Finding[] = [];
  for (const call of calls) {
    if (defined.has(call.name) || reported.has(call.name)) continue;
    reported.add(call.name);
    const sites = calls.filter((c) => c.name === call.name).length;
    findings.push({
      ruleId: "SUPA-011",
      severity: "medium",
      confidence: "high",
      file: call.file,
      line: call.line,
      message: `Code calls supabase.rpc("${call.name}") (${sites} call site${sites === 1 ? "" : "s"}) but no committed migration defines public.${call.name}. Its access control is unknown and the database may have drifted from the repository.`,
      fix: {
        type: "sql",
        code: [
          `-- Commit the definition (for example with \`supabase db pull\`), then lock it down:`,
          `revoke execute on function public.${call.name} from public, anon, authenticated;`,
          `grant execute on function public.${call.name} to service_role;`,
        ].join("\n"),
      },
    });
  }
  return findings;
}
