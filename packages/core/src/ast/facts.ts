/**
 * Plain-data facts about a project's code. Rules depend only on these types, never on ts-morph
 * (ADR 0001), so the parser can be swapped without touching rules.
 */

export type Profile = "lovable" | "lovable-tanstack" | "bolt" | "next" | "unknown";

export type HandlerKind =
  | "next-route"
  | "pages-api"
  | "server-action"
  | "edge-function"
  | "tanstack-server"
  | "middleware";

export interface PropFact {
  /** Property key (last segment), for example `unit_amount`. */
  key: string;
  /** Dotted path from the call argument, for example `line_items[].price_data.unit_amount`. */
  path: string;
  text: string;
  /** True when the value is derived from the request body, query or (for server fns) input data. */
  fromBody: boolean;
}

export interface CallFact {
  /** Callee with call arguments collapsed, for example `supabase.from().update().eq`. */
  callee: string;
  /** Last segment of the callee, for example `eq`. */
  name: string;
  line: number;
  file: string;
  /** Position in source order within the handler, helper calls included right after their call site. */
  order: number;
  args: string[];
  argsFromBody: boolean[];
  props: PropFact[];
  /** Module specifier when the callee's root identifier is an import. */
  importedFrom?: string;
  /** Name of the one-hop helper whose body contains this call. */
  via?: string;
  /** True when the call (or its promise chain) is neither awaited nor returned. */
  floating: boolean;
  /** Names bound by the declaration this call initialises (`const { data: row, error } = await ...`). */
  boundNames: string[];
}

export type DbOperation = "select" | "insert" | "update" | "upsert" | "delete";

export interface DbOpFact {
  table: string;
  op: DbOperation;
  line: number;
  file: string;
  order: number;
  via?: string;
  /** Text of the arguments to the operation call. */
  opArgs: string[];
  props: PropFact[];
  /** Filters and modifiers chained after the operation, for example `{ name: "eq", args: ["'id'", "id"] }`. */
  chain: { name: string; args: string[] }[];
  /** Names bound by the declaration (destructured data/error or the awaited result). */
  boundNames: string[];
  /** Bound names plus variables derived from them. */
  resultNames: string[];
}

export interface ResponseFact {
  line: number;
  order: number;
  status: number;
}

export interface TryCatchFact {
  line: number;
  /** Order range (inclusive) of calls inside the try block. */
  tryOrderStart: number;
  tryOrderEnd: number;
  catchRethrows: boolean;
  /** Status of a response returned from the catch block, if any. */
  catchStatus?: number;
}

export interface ErrorBranchFact {
  line: number;
  condition: string;
  /** True when the then-branch returns or throws. */
  exits: boolean;
}

export interface HandlerFacts {
  kind: HandlerKind;
  /** Path relative to the scanned root, forward slashes. */
  file: string;
  line: number;
  /** HTTP method, function name, or Edge Function directory name. */
  name: string;
  /** Edge Function directory name when `kind === "edge-function"`. */
  functionName?: string;
  calls: CallFact[];
  dbOps: DbOpFact[];
  /** Amount, price and cost-like object properties anywhere in the handler body (not one-hop helpers). */
  moneyProps: (PropFact & { line: number })[];
  envReads: { name: string; line: number }[];
  headerReads: { name: string; line: number }[];
  strings: string[];
  /** Module specifiers imported by the handler file and resolved helper files. */
  imports: string[];
  bodyFields: { name: string; line: number }[];
  responses: ResponseFact[];
  tryCatches: TryCatchFact[];
  errorBranches: ErrorBranchFact[];
  /** Source text of the handler and the helper bodies resolved one hop away. */
  text: string;
  /** Relative or aliased imports that could not be resolved (confidence downgrade). */
  unresolved: string[];
}

export interface ClientFileFacts {
  file: string;
  dbOps: DbOpFact[];
  rpcCalls: { name: string; args: string[]; line: number }[];
  /** Conditions that read entitlement-looking identifiers (plan, isPro, subscribed...). */
  gates: { line: number; text: string }[];
}

export interface SqlFile {
  file: string;
  text: string;
}

export interface CodeFacts {
  root: string;
  profile: Profile;
  /** True when the project uses Supabase (client, `supabase/` directory or an `@supabase/*` dependency). */
  hasSupabase: boolean;
  handlers: HandlerFacts[];
  clientFiles: ClientFileFacts[];
  /** `verify_jwt` per Edge Function from supabase/config.toml (only functions with an explicit value). */
  verifyJwt: Record<string, boolean>;
  /** Migration files in filename order. */
  sqlFiles: SqlFile[];
}
