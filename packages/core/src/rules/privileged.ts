/**
 * Column names that store an Entitlement (see GLOSSARY: Privileged column).
 * Deliberately excludes identifiers such as stripe_customer_id.
 */
const PRIVILEGED_COLUMN =
  /^(credits?|credits?_.+|.+_credits?|balance|.+_balance|tokens?|.+_tokens|plan|plan_.+|.+_plan|tier|role|roles|user_role|is_admin|is_premium|is_pro|is_superuser|is_super_admin|subscription_tier|subscription_status|subscription_plan|used_credits|credits_left|credits_remaining)$/i;

export const isPrivilegedColumn = (column: string): boolean => PRIVILEGED_COLUMN.test(column);
