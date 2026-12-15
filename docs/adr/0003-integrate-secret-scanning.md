# Integrate secret scanning instead of rebuilding it

gitleaks, trufflehog and GitHub secret scanning already cover Stripe and Supabase key formats, and our sample of 26 public repos had no Stripe or LLM key literals. We consume gitleaks output (or a minimal Stripe/Supabase rule set) and spend our effort on entitlement and billing Rules that no open-source tool covers. The one novel secret check, tracing a secret into client code, stays in-house.
