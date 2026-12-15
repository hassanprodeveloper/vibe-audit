create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id),
  body text
);
alter table public.profiles enable row level security;

create policy "Members read profiles" on public.profiles for select to authenticated using (true);
