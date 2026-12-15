create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  email text
);
alter table public.profiles enable row level security;

create policy "Owner reads profile" on public.profiles for select to authenticated using (auth.uid() = id);
