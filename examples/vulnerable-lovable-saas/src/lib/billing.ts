// WARNING: deliberately vulnerable example. FAKE value. Do not deploy.

// PAY-007: webhook signing secrets hardcoded and read from a VITE_ variable (both end up in the browser bundle).
export const endpointSecret = "whsec_XXXXXXXXXXXXXXXXXXXXXXXX";
export const webhookSecretFromEnv = import.meta.env.VITE_STRIPE_WEBHOOK_SECRET;
