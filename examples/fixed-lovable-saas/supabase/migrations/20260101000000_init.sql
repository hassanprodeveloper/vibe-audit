-- WARNING: deliberately vulnerable example schema. Do not deploy.

create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  credits integer not null default 0,
  plan text not null default 'free',
  stripe_customer_id text
);
alter table public.profiles enable row level security;

create policy "Users read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);

-- SUPA-009: the owner can update their own row, including credits and plan.
create policy "Users update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id);

create table public.user_credits (
  user_id uuid primary key references auth.users (id),
  credits_balance integer not null default 0,
  used_credits integer not null default 0
);
alter table public.user_credits enable row level security;
create policy "Users manage own credits" on public.user_credits
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.credits (
  user_id uuid primary key references auth.users (id),
  total_credits integer not null default 0,
  used_credits integer not null default 0
);
alter table public.credits enable row level security;
create policy "Users read own credit row" on public.credits for select to authenticated using (auth.uid() = user_id);

-- RACE-003: no CHECK (balance >= 0) on this balance column.
create table public.wallets (
  id uuid primary key references auth.users (id),
  balance integer not null default 0
);
alter table public.wallets enable row level security;

-- SUPA-012: anyone, including anon, can read every wallet.
create policy "Anyone reads wallets" on public.wallets for select to anon using (true);

-- SUPA-008, SUPA-005: SECURITY DEFINER credit function, no pinned search_path, no REVOKE.
create or replace function public.add_credits(p_user_id uuid, p_amount integer)
returns void
language plpgsql
security definer
as $$
begin
  update public.profiles set credits = credits + p_amount where id = p_user_id;
end;
$$;

-- RACE-005: no p_amount > 0 guard, so a negative amount adds credits.
create or replace function public.deduct_credits(p_user_id uuid, p_amount integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare new_balance integer;
begin
  update public.user_credits set credits_balance = credits_balance - p_amount
   where user_id = p_user_id and credits_balance >= p_amount
   returning credits_balance into new_balance;
  return new_balance;
end;
$$;
revoke execute on function public.deduct_credits(uuid, integer) from public, anon, authenticated;

-- SUPA-001: no row level security, reachable through the API.
create table public.guest_usage (
  ip text primary key,
  requests integer not null default 0
);

-- SUPA-002: named for the service role, but applies to every role.
create table public.analytics_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id),
  started_at timestamptz not null default now()
);
alter table public.analytics_sessions enable row level security;
create policy "Service role can manage sessions" on public.analytics_sessions
  for all using (true) with check (true);

-- SUPA-003: only checks that the caller is signed in; any user reads every document.
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id),
  body text
);
alter table public.documents enable row level security;
create policy "Logged in users read documents" on public.documents
  for select using (auth.role() = 'authenticated');

-- PAY-008: paid content readable by any signed-in user; the paywall is in React only.
create table public.premium_reports (id uuid primary key, body text);
alter table public.premium_reports enable row level security;
create policy "Anyone signed in can read reports" on public.premium_reports
  for select to authenticated using (true);
