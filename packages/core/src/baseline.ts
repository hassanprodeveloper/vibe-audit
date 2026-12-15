import { createHash } from "node:crypto";
import type { Finding } from "./types.js";

export interface Baseline {
  version: 1;
  /** Sorted fingerprints; duplicates are kept (multiset). */
  fingerprints: string[];
}

const normalizeMessage = (message: string): string => message.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Stable identity of a finding: ruleId + file + normalized message. The line number is excluded on
 * purpose so unrelated edits above a finding do not make it look new.
 */
export function fingerprint(finding: Pick<Finding, "ruleId" | "file" | "message">): string {
  const key = [finding.ruleId, finding.file, normalizeMessage(finding.message)].join("\u0000");
  return createHash("sha256").update(key).digest("hex").slice(0, 32);
}

export function createBaseline(findings: readonly Finding[]): Baseline {
  return { version: 1, fingerprints: findings.map(fingerprint).sort() };
}

export function parseBaseline(input: unknown): Baseline {
  const b = input as { version?: unknown; fingerprints?: unknown } | null;
  if (!b || b.version !== 1 || !Array.isArray(b.fingerprints) || b.fingerprints.some((x) => typeof x !== "string")) {
    throw new Error('invalid baseline file: expected {"version":1,"fingerprints":[...]}');
  }
  return { version: 1, fingerprints: b.fingerprints as string[] };
}

/** Splits findings into those already in the baseline and new ones. Order is preserved. */
export function applyBaseline(findings: readonly Finding[], baseline: Baseline): { new: Finding[]; baselined: Finding[] } {
  const remaining = new Map<string, number>();
  for (const fp of baseline.fingerprints) remaining.set(fp, (remaining.get(fp) ?? 0) + 1);
  const result = { new: [] as Finding[], baselined: [] as Finding[] };
  for (const f of findings) {
    const fp = fingerprint(f);
    const left = remaining.get(fp) ?? 0;
    if (left > 0) {
      remaining.set(fp, left - 1);
      result.baselined.push(f);
    } else result.new.push(f);
  }
  return result;
}
