create function public.get_plan(p_user_id uuid)
returns integer
language sql
security definer

as $$ select 1 $$;
