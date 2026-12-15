create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id),
  body text
);
alter table public.invoices enable row level security;

create policy "Any user reads invoices" on public.invoices for select to authenticated using (true);
