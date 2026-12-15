create table public.orders (id uuid primary key, user_id uuid, total numeric);
alter table public.orders enable row level security;
create policy "Signed in users read orders" on public.orders for select to authenticated using (auth.role() = 'authenticated');

create function public.admin_list_users() returns setof auth.users language sql security definer as $$ select * from auth.users $$;
