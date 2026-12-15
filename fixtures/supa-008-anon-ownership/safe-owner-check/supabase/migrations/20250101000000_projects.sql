create table public.projects (id uuid primary key, owner_id uuid not null, name text);

create function public.transfer_project(p_project_id uuid, p_new_owner uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is distinct from (select owner_id from public.projects where id = p_project_id) then raise exception 'forbidden'; end if;
  update public.projects set owner_id = p_new_owner where id = p_project_id;
end;
$$;
