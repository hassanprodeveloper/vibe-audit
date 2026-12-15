create table public.projects (id uuid primary key, owner_id uuid not null, name text);

create function public.transfer_project(p_project_id uuid, p_new_owner uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin

  update public.projects set owner_id = p_new_owner where id = p_project_id;
end;
$$;

revoke execute on function public.transfer_project(uuid, uuid) from public, anon;
