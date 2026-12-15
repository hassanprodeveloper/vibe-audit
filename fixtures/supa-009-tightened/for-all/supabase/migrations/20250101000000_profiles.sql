create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  credits integer not null default 0
);

alter table public.profiles enable row level security;

create policy "Users manage own profile" on public.profiles for all to authenticated using (auth.uid() = id);
