create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  email text,
  phone text
);
alter table public.profiles enable row level security;

create policy "Profiles are public" on public.profiles for select using (true);
