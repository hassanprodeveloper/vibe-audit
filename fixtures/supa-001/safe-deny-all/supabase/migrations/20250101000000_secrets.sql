create table public.internal_jobs (id uuid primary key, payload jsonb);
-- RLS on and no policies: deny-all for anon and authenticated, service_role bypasses.
alter table public.internal_jobs enable row level security;
