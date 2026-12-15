import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

const repo = fileURLToPath(new URL("../../../", import.meta.url));
const bin = fileURLToPath(new URL("../dist/index.mjs", import.meta.url));
const fixture = (name: string): string => `${repo}fixtures/${name}`;

describe("built binary (smoke)", () => {
  beforeAll(() => {
    if (!existsSync(bin)) execFileSync("pnpm", ["-r", "build"], { cwd: repo, stdio: "ignore" });
  }, 120_000);

  it("prints JSON and exits 1 when a vulnerable project is scanned", () => {
    const r = spawnSync("node", [bin, "scan", fixture("supa-008/vulnerable"), "--format", "json"], { encoding: "utf8" });
    expect(r.status).toBe(1);
    expect(JSON.parse(r.stdout).findings[0].ruleId).toBe("SUPA-008");
  });

  it("exits 0 for a safe project and 2 for a missing path", () => {
    expect(spawnSync("node", [bin, "scan", fixture("supa-008/safe")], { encoding: "utf8" }).status).toBe(0);
    expect(spawnSync("node", [bin, "scan", "/no/such/dir"], { encoding: "utf8" }).status).toBe(2);
  });
});
