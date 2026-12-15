create table public.user_credits (
  user_id uuid primary key references auth.users (id),
  credits_balance integer not null default 0,
  updated_at timestamptz default now()
);

create table public.wallets (
  id uuid primary key,
  owner uuid not null
);

alter table public.wallets add column balance numeric not null default 0;
