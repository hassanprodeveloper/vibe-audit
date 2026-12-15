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
