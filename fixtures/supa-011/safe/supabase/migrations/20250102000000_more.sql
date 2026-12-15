create or replace function public.use_credits(p_amount integer)
returns void language sql security definer set search_path = ''
as $$ select 1 $$;
