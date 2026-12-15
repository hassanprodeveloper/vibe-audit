import { Command, CommanderError } from "commander";
import { existsSync, statSync } from "node:fs";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  applyBaseline, applyConfig, applySuppressions, createBaseline, parseBaseline, parseConfig, scanWithDiagnostics, sortFindings,
  type Config, type Finding, type Severity,
} from "@hassanprodeveloper/core";
import {
  TOOL_VERSION, buildReport, compareReports, parseReport, renderComparisonMarkdown, renderJson, renderMarkdown, renderPretty, renderSarif,
} from "@hassanprodeveloper/report";
import { scanLive, redact, type Queryable } from "@hassanprodeveloper/live";
import { SEVERITY_RANK } from "./severity.js";

export interface Io {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  cwd: string;
  /** Environment variables; defaults to `process.env`. */
  env?: Record<string, string | undefined>;
  /** Test seam: an open database used instead of connecting to `--db-url`. */
  liveDb?: Queryable;
}

const FORMATS = ["pretty", "json", "sarif", "markdown"] as const;
type Format = (typeof FORMATS)[number];
const FAIL_ON = ["critical", "high", "medium", "low", "none"] as const;
const CONFIG_NAME = "vibe-audit.config.json";
const SOURCE_EXTENSIONS = /\.(sql|ts|tsx|js|jsx|mjs|cjs)$/;
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", ".next", "coverage"]);

class ToolError extends Error {}

async function readJson(path: string, what: string): Promise<unknown> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch {
    throw new ToolError(`cannot read ${what}: ${path}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ToolError(`${what} is not valid JSON: ${path}`);
  }
}

async function loadConfig(root: string, explicit: string | undefined, cwd: string): Promise<Config> {
  const path = explicit ? resolve(cwd, explicit) : join(root, CONFIG_NAME);
  if (!explicit && !existsSync(path)) return {};
  try {
    return parseConfig(await readJson(path, "config file"));
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw new ToolError(`invalid ${explicit ?? CONFIG_NAME}: ${(error as Error).message}`);
  }
}

/** Reads source files under root (relative, forward-slash keys) so suppression comments can be found. */
async function readSources(root: string): Promise<Map<string, string>> {
  const sources = new Map<string, string>();
  async function walk(dir: string, rel: string): Promise<void> {
    const entries = (await readdir(dir, { withFileTypes: true })).sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const e of entries) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) await walk(join(dir, e.name), r);
      } else if (SOURCE_EXTENSIONS.test(e.name)) sources.set(r, await readFile(join(dir, e.name), "utf8"));
    }
  }
  await walk(root, "");
  return sources;
}

async function scanCommand(path: string, opts: { format: string; failOn: string; config?: string; baseline?: string; writeBaseline?: string; output?: string; gitleaksReport?: string; allRules?: boolean; dbUrl?: string; allowPrivilegedRole?: boolean }, io: Io): Promise<number> {
  if (!(FORMATS as readonly string[]).includes(opts.format)) throw new ToolError(`unknown --format "${opts.format}" (use ${FORMATS.join(", ")})`);
  if (!(FAIL_ON as readonly string[]).includes(opts.failOn)) throw new ToolError(`unknown --fail-on "${opts.failOn}" (use ${FAIL_ON.join(", ")})`);
  const format = opts.format as Format;
  const root = resolve(io.cwd, path);
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new ToolError(`cannot read project directory: ${root}`);

  const config = await loadConfig(root, opts.config, io.cwd);
  const baseline = opts.baseline ? parseBaselineFile(await readJson(resolve(io.cwd, opts.baseline), "baseline file")) : undefined;

  const gitleaksReport = opts.gitleaksReport ? resolve(io.cwd, opts.gitleaksReport) : undefined;
  if (gitleaksReport && !existsSync(gitleaksReport)) throw new ToolError(`cannot read gitleaks report: ${opts.gitleaksReport}`);
  let scanned;
  try {
    scanned = await scanWithDiagnostics(root, { gitleaksReport });
  } catch (error) {
    if (gitleaksReport) throw new ToolError(`invalid gitleaks report ${opts.gitleaksReport}: ${(error as Error).message}`);
    throw error;
  }
  const dbUrl = opts.dbUrl ?? (io.env ?? process.env).VIBE_AUDIT_DB_URL;
  if (dbUrl) {
    try {
      const live = await scanLive({ root, url: dbUrl, allowPrivilegedRole: opts.allowPrivilegedRole === true, ...(io.liveDb ? { db: io.liveDb } : {}) });
      scanned.findings = sortFindings([...scanned.findings, ...live.findings]);
      scanned.diagnostics.push(...live.diagnostics);
    } catch (error) {
      throw new ToolError(redact(error instanceof Error ? error.message : String(error), dbUrl));
    }
  }
  const sources = await readSources(root);
  const configured = applyConfig(scanned.findings, config, { allRules: opts.allRules === true });
  const { findings: afterSuppression } = applySuppressions(configured, (f) => sources.get(f), [...sources.keys()].filter((f) => !isIgnored(f, config)));

  if (opts.writeBaseline) {
    await writeFile(resolve(io.cwd, opts.writeBaseline), JSON.stringify(createBaseline(afterSuppression), null, 2) + "\n");
    io.stderr(`Wrote baseline with ${afterSuppression.length} finding${afterSuppression.length === 1 ? "" : "s"} to ${opts.writeBaseline}\n`);
    return scanned.diagnostics.some((d) => d.severity === "error") ? 2 : 0;
  }

  const split = baseline ? applyBaseline(afterSuppression, baseline) : { new: afterSuppression, baselined: [] as Finding[] };
  const report = buildReport(split.new, scanned.diagnostics);
  const text =
    format === "json" ? renderJson(report)
    : format === "sarif" ? renderSarif(report.findings)
    : format === "markdown" ? renderMarkdown(report)
    : renderPretty(report, { baselined: split.baselined.length });

  if (opts.output) await writeFile(resolve(io.cwd, opts.output), text);
  else io.stdout(text);

  if (scanned.diagnostics.some((d) => d.severity === "error")) return 2;
  if (opts.failOn === "none") return 0;
  const threshold = SEVERITY_RANK[opts.failOn as Severity];
  return report.findings.some((f) => SEVERITY_RANK[f.severity] <= threshold) ? 1 : 0;
}

function isIgnored(file: string, config: Config): boolean {
  return applyConfig([{ ruleId: "-", severity: "low", confidence: "low", file, line: 1, message: "" }], { ignore: config.ignore ?? [] }).length === 0;
}

function parseBaselineFile(data: unknown) {
  try {
    return parseBaseline(data);
  } catch (error) {
    throw new ToolError((error as Error).message);
  }
}

async function readReport(path: string, cwd: string) {
  let text: string;
  try {
    text = await readFile(resolve(cwd, path), "utf8");
  } catch {
    throw new ToolError(`cannot read report file: ${path}`);
  }
  try {
    return parseReport(text);
  } catch (error) {
    throw new ToolError(`${path}: ${(error as Error).message}`);
  }
}

async function reportCommand(input: string | undefined, opts: { before?: string; after?: string; output?: string; cta?: string }, io: Io): Promise<number> {
  let text: string;
  if (opts.before || opts.after) {
    if (!opts.before || !opts.after) throw new ToolError("--before and --after must be given together");
    text = renderComparisonMarkdown(compareReports(await readReport(opts.before, io.cwd), await readReport(opts.after, io.cwd)));
  } else if (input) {
    text = renderMarkdown(await readReport(input, io.cwd), opts.cta ? { cta: opts.cta } : {});
  } else throw new ToolError("give a JSON report file, or --before and --after");
  if (opts.output) await writeFile(resolve(io.cwd, opts.output), text);
  else io.stdout(text);
  return 0;
}

/**
 * Runs the CLI in-process. Exit codes: 0 clean, 1 findings at or above --fail-on, 2 tool error.
 * Output goes through `io` so tests can capture it.
 */
export async function run(argv: string[], io: Io): Promise<number> {
  let code = 0;
  const program = new Command();
  program
    .name("vibe-audit")
    .description("Billing and entitlement integrity scanner for AI-built SaaS")
    .version(TOOL_VERSION)
    .exitOverride()
    .configureOutput({ writeOut: io.stdout, writeErr: io.stderr });

  program
    .command("scan")
    .description("Scan a project and report findings")
    .argument("[path]", "project root", ".")
    .option("--format <format>", `output format: ${FORMATS.join(", ")}`, "pretty")
    .option("--fail-on <severity>", `lowest severity that fails the run: ${FAIL_ON.join(", ")}`, "low")
    .option("--config <file>", `config file (default: ${CONFIG_NAME} in the project)`)
    .option("--baseline <file>", "hide findings already recorded in this baseline file")
    .option("--write-baseline <file>", "record current findings as a baseline and exit")
    .option("--all-rules", "also run Tier 3 rules that are off by default (config can still disable a rule)")
    .option("--gitleaks-report <file>", "ingest a gitleaks JSON or SARIF report as SEC-001 findings (gitleaks is not run)")
    .option("-o, --output <file>", "write the report to a file instead of stdout")
    .option("--db-url <url>", "also introspect a live Postgres database, read-only, and report drift (env: VIBE_AUDIT_DB_URL)")
    .option("--allow-privileged-role", "let --db-url connect as a superuser, BYPASSRLS or write-capable role")
    .action(async (path: string, opts) => {
      code = await scanCommand(path, opts, io);
    });

  program
    .command("report")
    .description("Render a Markdown audit report from a JSON scan, or compare two scans")
    .argument("[input]", "JSON file from `scan --format json`")
    .option("--before <file>", "earlier JSON scan")
    .option("--after <file>", "later JSON scan")
    .option("--cta <text>", "call-to-action text for the report footer")
    .option("-o, --output <file>", "write the report to a file instead of stdout")
    .action(async (input: string | undefined, opts) => {
      code = await reportCommand(input, opts, io);
    });

  program
    .command("exploit")
    .description("Opt-in exploit reproduction against targets you own: webhook, race, idor (see docs/exploit-harness.md)")
    .argument("[args...]")
    .allowUnknownOption()
    .helpOption(false)
    .action(async (args: string[]) => {
      // Loaded on demand so `scan` never touches the harness.
      const { runExploit } = await import("@hassanprodeveloper/exploit");
      code = await runExploit(args, { stdout: io.stdout, stderr: io.stderr, ...(io.env ? { env: io.env } : {}) });
    });

  try {
    await program.parseAsync(argv, { from: "user" });
  } catch (error) {
    if (error instanceof CommanderError) return error.exitCode === 0 ? 0 : 2;
    io.stderr(`vibe-audit: ${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
  return code;
}
