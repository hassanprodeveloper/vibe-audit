import type { Finding } from "../types.js";
import type { ProjectRule } from "./project-rule.js";

/** First patched release per major line for CVE-2025-29927 (middleware authorization bypass). */
const FIXED: Record<number, [number, number, number]> = { 12: [12, 3, 5], 13: [13, 5, 9], 14: [14, 2, 25], 15: [15, 2, 3] };

type Version = [number, number, number];

const parseVersion = (text: string): Version | undefined => {
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(text);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : undefined;
};

const compare = (a: Version, b: Version): number => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** The patched version to upgrade to, when `v` is in an affected range (11.1.4 up to the fix of its major). */
export function fixedVersionFor(v: Version): string | undefined {
  const fixed = FIXED[v[0]];
  if (fixed) return compare(v, fixed) < 0 ? fixed.join(".") : undefined;
  if (v[0] === 11 && compare(v, [11, 1, 4]) >= 0) return "12.3.5 (no 11.x fix exists)";
  return undefined;
}

/** Resolved `next` version from a lockfile, when one is present. */
function lockedVersion(files: { path: string; text: string }[]): { version: Version; file: string } | undefined {
  for (const f of files) {
    const name = f.path;
    let text: string | undefined;
    if (name === "package-lock.json" || name === "npm-shrinkwrap.json") {
      try {
        text = (JSON.parse(f.text) as { packages?: Record<string, { version?: string }> }).packages?.["node_modules/next"]?.version;
      } catch {
        text = undefined;
      }
    } else if (name === "pnpm-lock.yaml") {
      text = /^\s+next:\s*\n\s+specifier:[^\n]*\n\s+version:\s*([^\s(]+)/m.exec(f.text)?.[1] ?? /^\s+\/?next@(\d+\.\d+\.\d+)/m.exec(f.text)?.[1];
    } else if (name === "yarn.lock") {
      text = /^"?next@[^\n]*:\n\s+version "?([^"\n]+)"?/m.exec(f.text)?.[1];
    } else if (name === "bun.lock") {
      text = /"next":\s*\["next@(\d+\.\d+\.\d+)/.exec(f.text)?.[1];
    }
    const version = text ? parseVersion(text) : undefined;
    if (version) return { version, file: name };
  }
  return undefined;
}

export const next001: ProjectRule = ({ files }) => {
  const manifest = files.find((f) => f.path === "package.json");
  if (!manifest) return [];
  let spec: string | undefined;
  try {
    const pkg = JSON.parse(manifest.text) as Record<string, Record<string, string> | undefined>;
    spec = pkg.dependencies?.next ?? pkg.devDependencies?.next;
  } catch {
    return [];
  }
  if (!spec) return [];
  const line = manifest.text.split("\n").findIndex((l) => /"next"\s*:/.test(l)) + 1 || 1;
  const locked = lockedVersion(files);
  const declared = parseVersion(spec);
  const version = locked?.version ?? declared;
  if (!version) return [];
  const fix = fixedVersionFor(version);
  if (!fix) return [];
  const exact = locked !== undefined || /^\d/.test(spec.trim());
  const source = locked ? `${locked.file} resolves next to ${version.join(".")}` : `package.json declares next ${spec}`;
  const finding: Finding = {
    ruleId: "NEXT-001",
    severity: "high",
    confidence: exact ? "high" : "medium",
    file: "package.json",
    line,
    message: `${source}, which is vulnerable to CVE-2025-29927: a forged x-middleware-subrequest header skips middleware, so any authorization done only in middleware is bypassed. Upgrade to ${fix} or later in your line (fixed in 15.2.3, 14.2.25, 13.5.9, 12.3.5).${exact ? "" : " The range may resolve to a fixed release; commit a lockfile to confirm."}`,
    fix: { type: "ts", code: `npm install next@${fix.split(" ")[0]}\n# also block the header at your proxy: x-middleware-subrequest` },
  };
  return [finding];
};
