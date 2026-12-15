create table public.analytics_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id),
  started_at timestamptz not null default now()
);

alter table public.analytics_sessions enable row level security;

create policy "Service role can manage sessions" on public.analytics_sessions
  for all using (true) with check (true);
