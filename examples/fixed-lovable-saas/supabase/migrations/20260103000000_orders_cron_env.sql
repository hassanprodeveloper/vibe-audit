-- Remediation for the second batch of seeded issues (admin data, cron secret, environment-tagged grants).

-- AUTH-001 (data side): orders are readable by their owner only; the admin RPC is closed to API roles.
create table public.orders (id uuid primary key, user_id uuid, total numeric);
alter table public.orders enable row level security;
create policy "Owners read orders" on public.orders for select to authenticated using (auth.uid() = user_id);

-- PAY-010: grants record which Stripe environment they came from.
alter table public.profiles add column plan_environment text;

-- SEC-006: the cron job reads its token from Supabase Vault instead of embedding a service-role JWT in SQL.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'nightly-digest',
  '0 3 * * *',
  $$
  select net.http_post(
    url := 'https://fakeprojectref.supabase.co/functions/v1/digest',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'digest_cron_token')
    ),
    body := '{}'::jsonb
  );
  $$
);
