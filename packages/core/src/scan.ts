import { analyzeProject } from "./ast/index.js";
import { buildSchema } from "./sql/schema.js";
import { codeRules, schemaRules } from "./rules/index.js";
import type { Finding } from "./types.js";

const byLocation = (a: Finding, b: Finding): number =>
  a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line || (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0);

export async function scan(root: string): Promise<Finding[]> {
  const [schema, facts] = await Promise.all([buildSchema(root), analyzeProject(root)]);
  const codeFindings = codeRules.flatMap((rule) => rule(facts)).sort(byLocation);
  return [...schemaRules.flatMap((rule) => rule(schema)), ...codeFindings];
}
