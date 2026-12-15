create table public.guest_usage (
  ip text primary key,
  requests integer not null default 0
);
grant select, insert, update, delete on public.guest_usage to anon;
