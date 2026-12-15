create function public.get_plan(p_user_id uuid)
returns integer
language sql
security invoker

as $$ select 1 $$;
