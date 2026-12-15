create table public.templates (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references auth.users (id),
  body text
);
alter table public.templates enable row level security;

-- Public by design: shared templates for every signed-in user.
create policy "Logged in users read templates" on public.templates for select to authenticated using (auth.uid() is not null);
