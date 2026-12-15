// WARNING: deliberately vulnerable example. FAKE key. Do not deploy.
import Stripe from "npm:stripe@14";

// SEC-001: a live-format Stripe key hardcoded in source (fake: X padding).
export const legacyStripe = new Stripe("sk_live_XXXXXXXXXXXXXXXXXXXXXXXX");
