import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { scan } from "./index.js";

const FILES = 500;
let root = "";

async function put(rel: string, text: string): Promise<void> {
  await mkdir(dirname(join(root, rel)), { recursive: true });
  await writeFile(join(root, rel), text);
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "vibe-sentinel-smoke-"));
  await put("package.json", JSON.stringify({ dependencies: { next: "16.0.0" } }));
  await put("lib/auth.ts", `export async function requireUser(req: Request) { return supabase.auth.getUser(req.headers.get("authorization") ?? ""); }\n`);
  for (let i = 0; i < FILES; i++) {
    if (i % 5 === 0) {
      await put(
        `app/api/r${i}/route.ts`,
        `import { requireUser } from "@/lib/auth";
export async function POST(req: Request) {
  await requireUser(req);
  const { messages } = await req.json();
  const { data: row } = await supabase.from("user_credits").select("credits").eq("user_id", "u").single();
  await supabase.from("user_credits").update({ credits: row.credits - ${i} }).eq("user_id", "u");
  const res = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", body: JSON.stringify({ messages }) });
  return Response.json(await res.json());
}
`,
      );
    } else if (i % 5 === 1) {
      await put(
        `supabase/functions/f${i}/index.ts`,
        `Deno.serve(async (req) => {
  const event = JSON.parse(await req.text());
  if (req.headers.get("stripe-signature") && event.type === "invoice.paid") await admin.rpc("add_credits", { p_amount: 5 });
  return new Response("ok");
});
`,
      );
    } else {
      await put(`src/components/C${i}.tsx`, `export const C${i} = () => <div>{${i}}</div>;\nexport const helper${i} = (x: number) => x + ${i};\n`);
    }
  }
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("scan performance", () => {
  it("scans a ~500-file synthetic project well under 30 seconds and still reports findings", async () => {
    const started = Date.now();
    const findings = await scan(root);
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(30_000);
    expect(findings.some((f) => f.ruleId === "PAY-001")).toBe(true);
    expect(findings.some((f) => f.ruleId === "RACE-001")).toBe(true);
    // deterministic ordering
    expect(findings.map((f) => `${f.file}:${f.line}:${f.ruleId}`)).toEqual((await scan(root)).map((f) => `${f.file}:${f.line}:${f.ruleId}`));
  }, 60_000);
});
