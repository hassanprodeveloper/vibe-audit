create table public.guest_usage (
  ip text primary key,
  requests integer not null default 0
);
revoke insert, update, delete on public.guest_usage from anon, authenticated;
