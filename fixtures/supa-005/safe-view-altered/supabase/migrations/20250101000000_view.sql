create table public.orders (id uuid primary key, user_id uuid, total integer);
alter table public.orders enable row level security;

create view public.order_totals as select user_id, sum(total) as total from public.orders group by user_id;
alter view public.order_totals set (security_invoker = on);
