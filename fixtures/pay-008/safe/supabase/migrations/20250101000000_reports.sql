create table public.premium_reports (id uuid primary key, body text);
alter table public.premium_reports enable row level security;
create policy "Subscribers can read reports" on public.premium_reports for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.user_id = auth.uid() and s.status = 'active'));
