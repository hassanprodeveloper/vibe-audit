create table public.profiles (
  id uuid primary key references auth.users (id),
  credits integer not null default 0
);

create or replace function public.add_credits(p_user_id uuid, p_amount integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin

  update public.profiles set credits = credits + p_amount where id = p_user_id;
end;
$$;
create or replace function public.add_credits(p_user_id uuid, p_amount bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin

  update public.profiles set credits = credits + p_amount where id = p_user_id;
end;
$$;

revoke execute on function public.add_credits(uuid, integer) from public, anon, authenticated;
