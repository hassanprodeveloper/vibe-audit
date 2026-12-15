create table if not exists public.integration_settings (name text primary key, value text);
insert into public.integration_settings values ('stripe_webhook', 'whsec_XXXXXXXXXXXXXXXXXXXXXXXX');
