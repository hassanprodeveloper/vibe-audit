import { sortFindings } from "./order.js";
import type { Finding, Severity } from "./types.js";
import { getRuleMetadata } from "./rules/metadata.js";

export type Profile = "lovable" | "bolt" | "next" | "cursor";

/** Contents of `vibe-sentinel.config.json`. */
export interface Config {
  /** Per-rule switches. A rule is enabled unless `enabled: false`. */
  rules?: Record<string, { enabled?: boolean; severity?: Severity }>;
  /** Glob patterns (relative, forward slashes; `*`, `**`, `?`) of files whose findings are dropped. */
  ignore?: string[];
  /** Project profile override. Parsed and validated; no implemented rule reads it yet. */
  profile?: Profile;
}

const SEVERITIES = ["critical", "high", "medium", "low"];
const PROFILES = ["lovable", "bolt", "next", "cursor"];
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Validates untrusted JSON and returns a typed config; throws an Error with a readable message. */
export function parseConfig(input: unknown): Config {
  if (!isObject(input)) throw new Error("config must be a JSON object");
  const config: Config = {};
  if (input.rules !== undefined) {
    if (!isObject(input.rules)) throw new Error('config "rules" must be an object');
    config.rules = {};
    for (const [id, raw] of Object.entries(input.rules)) {
      if (!isObject(raw)) throw new Error(`config rules.${id} must be an object`);
      const entry: { enabled?: boolean; severity?: Severity } = {};
      if (raw.enabled !== undefined) {
        if (typeof raw.enabled !== "boolean") throw new Error(`config rules.${id}.enabled must be a boolean`);
        entry.enabled = raw.enabled;
      }
      if (raw.severity !== undefined) {
        if (typeof raw.severity !== "string" || !SEVERITIES.includes(raw.severity)) throw new Error(`config rules.${id}.severity must be one of ${SEVERITIES.join(", ")}`);
        entry.severity = raw.severity as Severity;
      }
      config.rules[id] = entry;
    }
  }
  if (input.ignore !== undefined) {
    if (!Array.isArray(input.ignore) || input.ignore.some((g) => typeof g !== "string")) throw new Error('config "ignore" must be an array of strings');
    config.ignore = input.ignore as string[];
  }
  if (input.profile !== undefined) {
    if (typeof input.profile !== "string" || !PROFILES.includes(input.profile)) throw new Error(`config "profile" must be one of ${PROFILES.join(", ")}`);
    config.profile = input.profile as Profile;
  }
  return config;
}

/** Converts a glob (`**`, `*`, `?`) to an anchored RegExp over forward-slash paths. */
export function globToRegExp(glob: string): RegExp {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i] as string;
    if (c === "*") {
      if (glob[i + 1] === "*") {
        i++;
        if (glob[i + 1] === "/") { i++; re += "(?:.*/)?"; } else re += ".*";
      } else re += "[^/]*";
    } else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

export interface ApplyConfigOptions {
  /** Enable rules that are off by default (Tier 3). An explicit `enabled: false` in config still wins. */
  allRules?: boolean;
}

/** A rule runs when config enables it, or it is on by default (or `allRules` is set) and config does not disable it. */
function ruleEnabled(ruleId: string, config: Config, options: ApplyConfigOptions): boolean {
  const configured = config.rules?.[ruleId]?.enabled;
  if (configured !== undefined) return configured;
  return options.allRules === true || (getRuleMetadata(ruleId)?.defaultEnabled ?? true);
}

/** Applies rule switches (honouring `defaultEnabled`), severity overrides and ignore globs. Pure; works for every rule. */
export function applyConfig(findings: readonly Finding[], config: Config, options: ApplyConfigOptions = {}): Finding[] {
  const ignored = (config.ignore ?? []).map(globToRegExp);
  const out = findings
    .filter((f) => ruleEnabled(f.ruleId, config, options) && !ignored.some((re) => re.test(f.file)))
    .map((f) => {
      const severity = config.rules?.[f.ruleId]?.severity;
      return severity ? { ...f, severity } : f;
    });
  return sortFindings(out);
}
