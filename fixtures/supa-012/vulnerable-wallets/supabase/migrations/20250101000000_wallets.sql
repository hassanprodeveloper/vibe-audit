create table public.wallets (
  id uuid primary key references auth.users (id),
  balance integer not null default 0
);
alter table public.wallets enable row level security;

create policy "Anyone reads wallets" on public.wallets for select to anon using (true);
