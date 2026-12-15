import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildSampleReport, redact } from "./sample-report.js";

const path = fileURLToPath(new URL("../sample-audit-report.md", import.meta.url));

describe("sample-audit-report.md", () => {
  it("is up to date (regenerate with UPDATE_SAMPLE_REPORT=1 or pnpm sample-report)", async () => {
    const expected = await buildSampleReport();
    if (process.env.UPDATE_SAMPLE_REPORT === "1") writeFileSync(path, expected);
    expect(existsSync(path), "sample-audit-report.md exists").toBe(true);
    expect(readFileSync(path, "utf8")).toBe(expected);
  }, 60_000);

  it("labels the hand-written reproduction as not executed and includes limitations", async () => {
    const md = await buildSampleReport();
    expect(md).toContain("## 6. Reproduction (template)");
    expect(md).toMatch(/NOT EXECUTED/);
    expect(md).toContain("supabase start");
    expect(md).toContain("stripe-signature");
    expect(md).toContain("## 7. Limitations");
  }, 60_000);

  it("reports the real scores of both apps", async () => {
    const md = await buildSampleReport();
    expect(md).toMatch(/\| Vulnerable \(before\) \| \d+ \| \d+ \| \d+ \| \d+ \| \d+ \| \d+ \|/);
    expect(md).toMatch(/\| Fixed \(after\) \| 0 \| 0 \| 0 \| \d+ \| \d+ \| \d+ \|/);
  }, 60_000);

  it("redacts secret-looking tokens to their first 4 characters", () => {
    expect(redact("key=sk_test_FAKE_EXAMPLE_NOT_A_REAL_KEY")).toBe("key=sk_t[redacted]");
    expect(redact("whsec_FAKE_EXAMPLE_NOT_A_REAL_SECRET")).toBe("whse[redacted]");
  });
});
