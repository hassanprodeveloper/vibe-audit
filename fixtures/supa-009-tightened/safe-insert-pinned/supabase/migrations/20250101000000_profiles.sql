create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  credits integer not null default 0,
  plan text not null default 'free'
);

alter table public.profiles enable row level security;

create policy "Users create own profile" on public.profiles for insert to authenticated
  with check (auth.uid() = id and credits = 0 and plan = 'free');
