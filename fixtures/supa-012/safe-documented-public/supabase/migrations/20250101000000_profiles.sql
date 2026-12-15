create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  email text
);
alter table public.profiles enable row level security;

-- Public by design: contact emails are shown on the directory page.
create policy "Profiles are public" on public.profiles for select using (true);
