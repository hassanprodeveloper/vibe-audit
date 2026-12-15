create table public.stripe_events (
  id text primary key,
  payload jsonb not null
);
-- stripe_events is service-role only; no policies, RLS off.
