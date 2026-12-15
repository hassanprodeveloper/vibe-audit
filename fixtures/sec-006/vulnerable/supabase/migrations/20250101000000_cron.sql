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
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicmVmIjoiZmFrZXByb2plY3RyZWYiLCJyb2xlIjoic2VydmljZV9yb2xlIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjIwMDAwMDAwMDB9.FAKESIGNATUREFAKESIGNATUREFAKESIGNATURE'
    ),
    body := '{}'::jsonb
  );
  $$
);
