-- WARNING: deliberately vulnerable example schema. Do not deploy.
create table public.orders (id uuid primary key, user_id uuid, total numeric);
alter table public.orders enable row level security;
-- AUTH-001 (data side): any signed-in user can read every order; the "admin" gate is only in React.
create policy "Signed in users read orders" on public.orders for select to authenticated using (auth.role() = 'authenticated');

create function public.admin_list_users() returns setof auth.users language sql security definer set search_path = '' as $$ select * from auth.users $$;
revoke execute on function public.admin_list_users() from public, anon;
