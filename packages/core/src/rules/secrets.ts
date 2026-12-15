/** Shared secret recognition for SEC-001/002/004/006 and PAY-007. Fixtures use obviously fake values only. */

export type SecretKind = "stripe-secret-key" | "stripe-restricted-key" | "stripe-org-key" | "supabase-secret-key" | "stripe-webhook-secret" | "supabase-service-role-jwt";

export interface SecretHit {
  kind: SecretKind;
  label: string;
  /** Redacted form: first 4 and last 2 characters. */
  redacted: string;
  line: number;
}

/** First 4 and last 2 characters, per PRD 7.7. The middle is never printed. */
export const redact = (secret: string): string => (secret.length <= 8 ? "****" : `${secret.slice(0, 4)}...${secret.slice(-2)}`);

const PLACEHOLDER = /your|example|placeholder|changeme|dummy|replace|redacted|\.\.\./i;

const PATTERNS: { kind: SecretKind; label: string; re: RegExp }[] = [
  { kind: "stripe-secret-key", label: "Stripe live secret key", re: /\bsk_live_[0-9A-Za-z]{16,}/g },
  { kind: "stripe-restricted-key", label: "Stripe live restricted key", re: /\brk_live_[0-9A-Za-z]{16,}/g },
  { kind: "stripe-org-key", label: "Stripe organization key", re: /\bsk_org_live_[0-9A-Za-z]{16,}/g },
  { kind: "supabase-secret-key", label: "Supabase secret key", re: /\bsb_secret_[0-9A-Za-z_-]{16,}/g },
  { kind: "stripe-webhook-secret", label: "Stripe webhook signing secret", re: /\bwhsec_[0-9A-Za-z+/=]{16,}/g },
];

const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g;

/** Decodes the payload of a JWT-shaped string; undefined when it is not valid base64url JSON. */
export function decodeJwtPayload(jwt: string): Record<string, unknown> | undefined {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split(".")[1] ?? "", "base64url").toString("utf8")) as unknown;
    return typeof payload === "object" && payload !== null && !Array.isArray(payload) ? (payload as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

export const isServiceRoleJwt = (jwt: string): boolean => decodeJwtPayload(jwt)?.role === "service_role";

/** Finds known secret formats in a text, one hit per occurrence. Anon/publishable keys never match. */
export function findSecrets(text: string): SecretHit[] {
  const hits: SecretHit[] = [];
  const lineOf = (index: number): number => text.slice(0, index).split("\n").length;
  for (const { kind, label, re } of PATTERNS) {
    for (const m of text.matchAll(re)) {
      if (PLACEHOLDER.test(m[0])) continue;
      hits.push({ kind, label, redacted: redact(m[0]), line: lineOf(m.index) });
    }
  }
  for (const m of text.matchAll(JWT)) {
    if (isServiceRoleJwt(m[0])) hits.push({ kind: "supabase-service-role-jwt", label: "Supabase service_role JWT", redacted: redact(m[0]), line: lineOf(m.index) });
  }
  return hits.sort((a, b) => a.line - b.line);
}

// ---------------------------------------------------------------------------------------------
// env files

export interface EnvEntry {
  name: string;
  value: string;
  line: number;
}

/** Parses `KEY=value` lines (optional `export`, quotes and trailing comments on unquoted values). */
export function parseEnv(text: string): EnvEntry[] {
  const entries: EnvEntry[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(raw);
    if (!m) return;
    let value = (m[2] as string).trim();
    const quoted = /^(["'])(.*)\1/.exec(value);
    value = quoted ? (quoted[2] as string) : value.replace(/\s+#.*$/, "");
    entries.push({ name: m[1] as string, value, line: i + 1 });
  });
  return entries;
}

const SECRET_NAME = /SECRET|SERVICE_?ROLE|PRIVATE_?KEY|PASSWORD|PASSWD|API_?KEY|ACCESS_?KEY|AUTH_?TOKEN|ACCESS_?TOKEN|DATABASE_URL|DB_URL|POSTGRES_URL|CONNECTION_STRING/i;
const PUBLIC_NAME = /PUBLISHABLE|ANON|^(NEXT_PUBLIC|VITE|PUBLIC|EXPO_PUBLIC|NUXT_PUBLIC)_/i;
const EMPTY_OR_PLACEHOLDER = /^$|^<.*>$|^\$\{.*\}$|your|example|placeholder|changeme|dummy|replace|^x+$|^\*+$|^todo$/i;

export interface EnvSecret {
  name: string;
  line: number;
  /** High when the value matches a known secret format, medium when only the variable name says "secret". */
  confidence: "high" | "medium";
}

/**
 * Secret-bearing entries of an env file. Public values (Supabase URL, publishable key, anon JWT) never match;
 * a JWT-shaped value is decoded and counts only when its role is service_role.
 */
export function envSecrets(text: string): EnvSecret[] {
  const out: EnvSecret[] = [];
  for (const { name, value, line } of parseEnv(text)) {
    if (EMPTY_OR_PLACEHOLDER.test(value)) continue;
    if (/^eyJ[\w-]+\.eyJ[\w-]+\.[\w-]*$/.test(value)) {
      if (isServiceRoleJwt(value)) out.push({ name, line, confidence: "high" });
      continue;
    }
    if (findSecrets(value).length > 0) out.push({ name, line, confidence: "high" });
    else if (SECRET_NAME.test(name) && !PUBLIC_NAME.test(name)) out.push({ name, line, confidence: "medium" });
  }
  return out;
}
