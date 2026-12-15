create table public.stripe_events (id text primary key, payload jsonb not null);
revoke all on public.stripe_events from anon, authenticated;
