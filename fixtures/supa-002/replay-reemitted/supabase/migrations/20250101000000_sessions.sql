create table public.analytics_sessions (id uuid primary key, user_id uuid);
alter table public.analytics_sessions enable row level security;
create policy "Service role can manage sessions" on public.analytics_sessions for all using (true) with check (true);
