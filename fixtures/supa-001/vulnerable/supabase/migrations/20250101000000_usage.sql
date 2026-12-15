create table public.guest_usage (
  ip text primary key,
  requests integer not null default 0
);
