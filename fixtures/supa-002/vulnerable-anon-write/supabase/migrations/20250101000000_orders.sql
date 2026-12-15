create table public.orders (id uuid primary key default gen_random_uuid(), total integer not null);
alter table public.orders enable row level security;

create policy "Anyone can place orders" on public.orders for insert to anon with check (true);
create policy "Anyone can edit orders" on public.orders for update using (true);
