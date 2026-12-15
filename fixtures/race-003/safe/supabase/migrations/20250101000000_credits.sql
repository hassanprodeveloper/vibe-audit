create table public.user_credits (
  user_id uuid primary key references auth.users (id),
  credits_balance integer not null default 0 check (credits_balance >= 0)
);

create table public.wallets (
  id uuid primary key,
  owner uuid not null,
  balance numeric not null default 0,
  constraint wallets_balance_nonneg check (balance >= 0)
);

create table public.profiles (
  id uuid primary key,
  credits integer not null default 0
);
alter table public.profiles add constraint profiles_credits_nonneg check (credits >= 0);

-- ledgers record signed deltas and snapshots; they need no CHECK
create table public.credit_ledger (
  id bigserial primary key,
  user_id uuid not null,
  delta integer not null,
  balance_after integer not null
);

create table public.api_keys (
  id uuid primary key,
  tokens text not null
);
