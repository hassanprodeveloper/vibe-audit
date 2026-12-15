create table public.products (
  id uuid primary key references auth.users (id),
  name text,
  price integer
);
alter table public.products enable row level security;

create policy "Catalog is public" on public.products for select using (true);
