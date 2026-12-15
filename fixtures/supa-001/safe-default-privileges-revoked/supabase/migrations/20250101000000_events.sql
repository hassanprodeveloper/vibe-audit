alter default privileges in schema public revoke all on tables from anon, authenticated;
create table public.stripe_events (id text primary key, payload jsonb not null);
