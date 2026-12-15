import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

interface Step { name?: string; uses?: string; run?: string; shell?: string; if?: string; env?: Record<string, string>; with?: Record<string, string>; id?: string }
interface Action {
  name: string;
  description: string;
  inputs: Record<string, { description: string; required?: boolean; default?: string }>;
  outputs?: Record<string, { description: string; value: string }>;
  runs: { using: string; steps: Step[] };
}

const action = parse(readFileSync(fileURLToPath(new URL("./action.yml", import.meta.url)), "utf8")) as Action;

describe("action.yml", () => {
  it("is a composite action with a name and description", () => {
    expect(action.name).toBeTruthy();
    expect(action.description).toBeTruthy();
    expect(action.runs.using).toBe("composite");
  });

  it("declares the documented inputs with descriptions and safe defaults", () => {
    for (const name of ["path", "fail-on", "baseline", "config", "version", "upload-sarif", "pr-comment", "category", "github-token"]) {
      expect(action.inputs[name], name).toBeDefined();
      expect(action.inputs[name]?.description, name).toBeTruthy();
    }
    expect(action.inputs["fail-on"]?.default).toBe("high");
    expect(action.inputs["upload-sarif"]?.default).toBe("true");
    expect(action.inputs["pr-comment"]?.default).toBe("false");
    expect(action.inputs.version?.default).toMatch(/^\d+\.\d+\.\d+/);
  });

  it("gives every run step a shell and never interpolates inputs into scripts", () => {
    const runSteps = action.runs.steps.filter((s) => s.run);
    expect(runSteps.length).toBeGreaterThan(0);
    for (const s of runSteps) {
      expect(s.shell, s.name).toBe("bash");
      expect(s.run, s.name).not.toMatch(/\$\{\{\s*inputs\./);
    }
  });

  it("runs the CLI through a version-pinned npx and writes SARIF", () => {
    const scan = action.runs.steps.find((s) => s.run?.includes("--format sarif"));
    expect(scan?.run).toMatch(/npx -y @hassanprodeveloper\/cli@"?\$\{?VERSION/);
    expect(scan?.env?.VERSION).toBe("${{ inputs.version }}");
  });

  it("uploads SARIF with the CodeQL upload action, gated by the input", () => {
    const upload = action.runs.steps.find((s) => s.uses?.startsWith("github/codeql-action/upload-sarif@"));
    expect(upload).toBeDefined();
    expect(upload?.if).toContain("inputs.upload-sarif");
    expect(upload?.with?.sarif_file).toBeTruthy();
    expect(upload?.with?.category).toBe("${{ inputs.category }}");
  });

  it("posts a PR summary comment only when asked, and writes the job summary", () => {
    const comment = action.runs.steps.find((s) => s.run?.includes("gh pr comment"));
    expect(comment?.if).toContain("inputs.pr-comment");
    expect(comment?.if).toContain("pull_request");
    expect(action.runs.steps.some((s) => s.run?.includes("GITHUB_STEP_SUMMARY"))).toBe(true);
  });

  it("applies fail-on and baseline in the gating step, which runs last", () => {
    const last = action.runs.steps.at(-1);
    expect(last?.run).toContain("--fail-on");
    expect(last?.run).toContain("--baseline");
    expect(last?.env?.FAIL_ON).toBe("${{ inputs.fail-on }}");
  });

  it("sets up Node 22 or newer", () => {
    const node = action.runs.steps.find((s) => s.uses?.startsWith("actions/setup-node@"));
    expect(Number(node?.with?.["node-version"])).toBeGreaterThanOrEqual(22);
  });
});
