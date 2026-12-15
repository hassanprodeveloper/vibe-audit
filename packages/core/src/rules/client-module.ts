import type { ProjectFile } from "../project-files.js";

export const CODE = /\.(tsx?|jsx?|mjs|cjs|mts|cts)$/;
export const USE_CLIENT = /^\s*(\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*["']use client["']/;
const SERVER_ONLY = /(^|\/)(supabase\/functions|api|scripts)\/|\.server\.[jt]sx?$|\.functions\.[jt]sx?$|(^|\/)(route|server|middleware|proxy)\.[jt]sx?$|\.(test|spec)\.[jt]sx?$|(^|\/)[\w.-]*\.config\.[jt]s$/;
const SERVER_CODE = /createServerFn|server:\s*\{\s*(handlers|middleware)|["']use server["']/;

export function isClientModule(file: ProjectFile, isNext: boolean): boolean {
  if (!CODE.test(file.path) || SERVER_ONLY.test(file.path) || SERVER_CODE.test(file.text)) return false;
  if (USE_CLIENT.test(file.text)) return true;
  if (isNext) return /(^|\/)pages\/(?!api\/)/.test(file.path) && !/(^|\/)pages\/_/.test(file.path);
  return /^src\//.test(file.path);
}
