create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  is_admin boolean not null default false,
  is_premium boolean not null default false,
  subscription_tier text,
  subscription_status text
);

alter table public.profiles enable row level security;

create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id);
