create table public.waitlist (id uuid primary key default gen_random_uuid(), email text);
alter table public.waitlist enable row level security;
create policy "Anyone can join" on public.waitlist for insert with check (true);
