create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  avatar_url text,
  credits integer not null default 0,
  plan text not null default 'free'
);

alter table public.profiles enable row level security;

create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- the fix SUPA-009 itself proposes: no table-wide UPDATE, only the harmless columns
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;
