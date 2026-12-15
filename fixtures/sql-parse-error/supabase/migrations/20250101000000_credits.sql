create table public.profiles (
  id uuid primary key references auth.users (id),
  credits integer not null default 0
);

this is not valid sql;

create or replace function public.add_credits(p_user_id uuid, p_amount integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set credits = credits + p_amount where id = p_user_id;
end;
$$;

alter table public.profiles enable row level security;
