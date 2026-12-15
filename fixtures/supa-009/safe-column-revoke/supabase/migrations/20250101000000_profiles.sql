create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  credits integer not null default 0,
  plan text not null default 'free'
);

alter table public.profiles enable row level security;

create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id);

revoke update (credits, plan) on public.profiles from authenticated;
