create table public.premium_reports (id uuid primary key, body text);
alter table public.premium_reports enable row level security;
create policy "Anyone signed in can read reports" on public.premium_reports for select to authenticated using (true);
