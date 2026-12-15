import { buildSchema } from "./sql/schema.js";
import { supa008 } from "./rules/supa008.js";
import { supa009 } from "./rules/supa009.js";
import type { Finding } from "./types.js";

export async function scan(root: string): Promise<Finding[]> {
  const schema = await buildSchema(root);
  return [...supa008(schema), ...supa009(schema)];
}
