import { buildSchema } from "./sql/schema.js";
import { schemaRules } from "./rules/index.js";
import type { Finding } from "./types.js";

export async function scan(root: string): Promise<Finding[]> {
  const schema = await buildSchema(root);
  return schemaRules.flatMap((rule) => rule(schema));
}
