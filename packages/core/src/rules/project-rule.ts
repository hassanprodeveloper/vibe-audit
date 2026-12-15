import type { CodeFacts } from "../ast/facts.js";
import type { Schema } from "../sql/schema.js";
import type { ProjectFile } from "../project-files.js";
import type { Finding } from "../types.js";

/** Everything a project-wide rule may read: all text files, the code facts and the root `.gitignore`. */
export interface ProjectContext {
  root: string;
  files: ProjectFile[];
  facts: CodeFacts;
  /** Final-state database schema replayed from migrations. */
  schema: Schema;
  /** True when the root `.gitignore` ignores the path. */
  isGitIgnored: (path: string) => boolean;
}

/** A rule that works on files of any kind (secrets, env files, package.json, lockfiles). */
export type ProjectRule = (ctx: ProjectContext) => Finding[];

export const BACKUP_ENV = /(^|\/)\.env[^/]*\.(backup|bak|old|orig|save)$/i;
export const isEnvFile = (path: string): boolean => /(^|\/)\.env(\.[^/]*)?$/.test(path.replace(/\.(backup|bak|old|orig|save)$/i, ""));
