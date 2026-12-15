import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildSampleReport } from "./sample-report.ts";

const out = fileURLToPath(new URL("../sample-audit-report.md", import.meta.url));
writeFileSync(out, await buildSampleReport());
console.log(`wrote ${out}`);
