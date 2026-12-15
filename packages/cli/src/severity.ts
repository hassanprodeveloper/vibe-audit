import type { Severity } from "@hassanprodeveloper/core";

/** Lower is worse. */
export const SEVERITY_RANK: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };
