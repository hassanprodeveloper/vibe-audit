#!/usr/bin/env node
import { Command } from "commander";
import { resolve } from "node:path";
import { scan, type Finding } from "@vibe-audit/core";

const program = new Command();
program.name("vibe-audit").description("Billing and entitlement integrity scanner for AI-built SaaS");

program
  .command("scan")
  .argument("[path]", "project root", ".")
  .action(async (path: string) => {
    let findings: Finding[];
    try {
      findings = await scan(resolve(path));
    } catch (error) {
      console.error(`vibe-audit: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 2;
      return;
    }
    if (findings.length === 0) {
      console.log("No findings.");
      return;
    }
    for (const f of findings) {
      console.log(`${f.severity.toUpperCase().padEnd(8)} ${f.ruleId}  ${f.message}`);
      console.log(`         ${f.file}:${f.line}`);
      if (f.fix) console.log(`         Fix:\n           ${f.fix.code}`);
      console.log();
    }
    console.log(`${findings.length} finding${findings.length === 1 ? "" : "s"}.`);
    process.exitCode = 1;
  });

await program.parseAsync();
