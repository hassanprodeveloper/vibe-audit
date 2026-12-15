import type { ClientFileFacts, CodeFacts } from "./facts.js";
import { DEFAULT_VERIFY_JWT, detectProfile, loadProject, parseVerifyJwt, usesSupabase } from "./discover.js";
import { Workspace, extractHandlers } from "./extract.js";
import { extractClient } from "./client.js";

export type * from "./facts.js";
export { DEFAULT_VERIFY_JWT };

const CLIENT_PREFILTER = /\.from\(|\.rpc\(|supabase/;
const SERVER_ONLY = /(^|\/)(supabase\/|api\/|pages\/api\/)|\.server\.[jt]sx?$|(^|\/)route\.[jt]sx?$|(^|\/)(middleware|proxy)\.[jt]s$/;

function isClientCandidate(file: string, text: string, handlerFiles: Set<string>, profile: string): boolean {
  if (handlerFiles.has(file) || SERVER_ONLY.test(file)) return false;
  if (!CLIENT_PREFILTER.test(text)) return false;
  if (/^\s*["']use client["']/.test(text)) return true;
  if (profile === "next") return /(^|\/)(components|hooks|contexts?)\//.test(file);
  return /^src\//.test(file) || /(^|\/)(components|hooks|contexts?)\//.test(file);
}

/** Builds plain-data facts for a project. This is the only entry point rules' inputs come from. */
export async function analyzeProject(root: string): Promise<CodeFacts> {
  const files = await loadProject(root);
  const profile = detectProfile(files);
  const ws = new Workspace(files.code);
  const handlers = extractHandlers(ws);
  const handlerFiles = new Set(handlers.map((h) => h.file));

  const clientFiles: ClientFileFacts[] = [];
  for (const [file, text] of [...files.code].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!isClientCandidate(file, text, handlerFiles, profile)) continue;
    const sf = ws.source(file);
    if (sf) clientFiles.push(extractClient(sf));
  }

  return { root, profile, hasSupabase: usesSupabase(files), handlers, clientFiles, verifyJwt: parseVerifyJwt(files.configToml), sqlFiles: files.sqlFiles };
}
