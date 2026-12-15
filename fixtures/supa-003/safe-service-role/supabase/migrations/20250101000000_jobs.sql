create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id),
  body text
);
alter table public.jobs enable row level security;

create policy "Service role manages jobs" on public.jobs for all to service_role using (true);
