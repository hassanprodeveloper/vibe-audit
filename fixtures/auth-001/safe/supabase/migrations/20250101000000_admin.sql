create table public.user_roles (user_id uuid, role text);
create table public.orders (id uuid primary key, user_id uuid, total numeric);
alter table public.orders enable row level security;
create function public.has_role(uid uuid, r text) returns boolean language sql security definer set search_path = public as $$ select exists (select 1 from public.user_roles where user_id = uid and role = r) $$;
create policy "Admins read orders" on public.orders for select to authenticated using (public.has_role(auth.uid(), 'admin'));

create function public.admin_list_users() returns setof auth.users language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'forbidden'; end if;
  return query select * from auth.users;
end $$;
revoke execute on function public.admin_list_users() from public, anon;
