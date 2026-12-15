create table public.orders (id uuid primary key, user_id uuid, total numeric);
alter table public.orders enable row level security;
create policy "Owners read own orders" on public.orders for select to authenticated using (auth.uid() = user_id);
create function public.admin_list_users() returns setof auth.users language sql security definer as $$ select * from auth.users $$;
revoke execute on function public.admin_list_users() from public, anon, authenticated;
