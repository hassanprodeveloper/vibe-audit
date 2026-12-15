create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  stripe_customer_id text
);

alter table public.profiles enable row level security;

create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id);
