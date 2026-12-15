import { scan } from "./scan.js";
import type { Finding } from "./types.js";

/** Scan a fixture and keep only one rule's findings, so rule tests stay independent of each other. */
export async function scanFor(dir: string, ruleId: string): Promise<Finding[]> {
  return (await scan(dir)).filter((f) => f.ruleId === ruleId);
}
