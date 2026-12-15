create table public.jobs (id uuid primary key, owner_id uuid, payload jsonb);
alter table public.jobs enable row level security;

create policy "Service role full access" on public.jobs for all to authenticated using (auth.uid() is not null);
