-- Remediation migration for the issues seeded in examples/vulnerable-lovable-saas.
-- Each block is the fix the scanner proposes (or the pattern its safe fixtures use).

-- SUPA-009: owners may edit only harmless columns. credits and plan change through service_role code only.
-- Defense in depth: table-level REVOKE plus a column-level GRANT (a column REVOKE alone does nothing when the
-- privilege was granted on the whole table), and a guard trigger that rejects changes by anyone but service_role.
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

create function public.guard_profile_entitlements() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.role()) is distinct from 'service_role'
     and (new.credits is distinct from old.credits or new.plan is distinct from old.plan) then
    raise exception 'credits and plan are read-only';
  end if;
  return new;
end;
$$;

create trigger guard_profile_entitlements before update on public.profiles
  for each row execute function public.guard_profile_entitlements();

-- SUPA-009 (user_credits): read-only for users. Replaces the FOR ALL owner policy.
drop policy "Users manage own credits" on public.user_credits;
create policy "Users read own credits" on public.user_credits
  for select to authenticated using (auth.uid() = user_id);
revoke insert, update, delete on public.user_credits from authenticated;

-- RACE-003: balances cannot go negative, even if application code races.
alter table public.profiles add constraint profiles_credits_nonneg check (credits >= 0);
alter table public.user_credits add constraint user_credits_credits_balance_nonneg check (credits_balance >= 0);
alter table public.wallets add constraint wallets_balance_nonneg check (balance >= 0);
alter table public.credits add constraint credits_used_within_total check (used_credits >= 0 and used_credits <= total_credits);

-- SUPA-008, SUPA-005, RACE-005: atomic credit RPC, pinned search_path, positive amounts only, service_role only.
create or replace function public.add_credits(p_user_id uuid, p_amount integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'p_amount must be positive';
  end if;
  update public.profiles set credits = credits + p_amount where id = p_user_id;
end;
$$;
revoke execute on function public.add_credits(uuid, integer) from public, anon, authenticated;
grant execute on function public.add_credits(uuid, integer) to service_role;

create or replace function public.deduct_credits(p_user_id uuid, p_amount integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare new_balance integer;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'p_amount must be positive';
  end if;
  update public.user_credits set credits_balance = credits_balance - p_amount
   where user_id = p_user_id and credits_balance >= p_amount
   returning credits_balance into new_balance;
  return new_balance;
end;
$$;
revoke execute on function public.deduct_credits(uuid, integer) from public, anon, authenticated;
grant execute on function public.deduct_credits(uuid, integer) to service_role;

-- LLM-003: reserve credits atomically before a paid call. Returns false when the balance is too low.
create or replace function public.reserve_credits(p_user_id uuid, p_amount integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'p_amount must be positive';
  end if;
  update public.user_credits set credits_balance = credits_balance - p_amount
   where user_id = p_user_id and credits_balance >= p_amount;
  return found;
end;
$$;
revoke execute on function public.reserve_credits(uuid, integer) from public, anon, authenticated;
grant execute on function public.reserve_credits(uuid, integer) to service_role;

-- LLM-002: shared-store rate limit (in-memory counters reset on serverless cold starts).
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key, window_start)
);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

create or replace function public.check_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
declare n integer;
begin
  insert into public.rate_limits (key, window_start) values (p_key, w)
    on conflict (key, window_start) do update set hits = public.rate_limits.hits + 1
    returning hits into n;
  return n <= p_max;
end;
$$;
revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

-- PAY-003: processed Stripe events, keyed by event id.
create table public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security;
revoke all on public.stripe_events from anon, authenticated;

-- PAY-008: paid content is gated by an RLS policy that reads a server-written subscriptions table.
create table public.subscriptions (
  user_id uuid primary key references auth.users (id),
  status text not null default 'inactive'
);
alter table public.subscriptions enable row level security;
create policy "Users read own subscription" on public.subscriptions
  for select to authenticated using (auth.uid() = user_id);
revoke insert, update, delete on public.subscriptions from authenticated;

drop policy "Anyone signed in can read reports" on public.premium_reports;
create policy "Subscribers can read reports" on public.premium_reports for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.user_id = auth.uid() and s.status = 'active'));

-- SUPA-001: RLS on, server-only table closed to API roles.
alter table public.guest_usage enable row level security;
revoke all on public.guest_usage from anon, authenticated;

-- SUPA-002: service_role bypasses RLS, so the permissive policy is not needed.
drop policy "Service role can manage sessions" on public.analytics_sessions;

-- SUPA-003: owners read their own documents.
drop policy "Logged in users read documents" on public.documents;
create policy "Owners read documents" on public.documents for select to authenticated using (auth.uid() = owner_id);

-- SUPA-012: wallets are readable only by their owner.
drop policy "Anyone reads wallets" on public.wallets;
create policy "Owners read wallets" on public.wallets for select to authenticated using (auth.uid() = id);

-- SUPA-011: the RPC the browser calls is now defined in a committed migration, invoker rights, own row only.
create or replace function public.get_balance_summary()
returns table (credits integer, plan text)
language sql
security invoker
set search_path = ''
as $$ select p.credits, p.plan from public.profiles p where p.id = auth.uid() $$;

-- AUTH-001: admin access is enforced in the database, not in React.
create table public.user_roles (
  user_id uuid not null references auth.users (id),
  role text not null,
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;
revoke all on public.user_roles from anon, authenticated;

create or replace function public.admin_summary()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin') then
    raise exception 'forbidden';
  end if;
  return (select count(*) from public.profiles);
end;
$$;
revoke execute on function public.admin_summary() from public, anon;
grant execute on function public.admin_summary() to authenticated;
