create function public.get_plan(p_user_id uuid)
returns integer
language sql
security definer
set search_path = ''
as $$ select 1 $$;
