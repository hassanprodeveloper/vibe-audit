create table public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id),
  body text
);
alter table public.documents enable row level security;

create policy "Logged in users read documents" on public.documents for select using (auth.role() = 'authenticated');
