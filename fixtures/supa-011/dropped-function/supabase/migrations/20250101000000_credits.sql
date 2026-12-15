create table public.profiles (id uuid primary key, credits integer not null default 0);
alter table public.profiles enable row level security;

create function public.add_credits(p_user_id uuid, p_amount integer)
returns void language sql security definer set search_path = ''
as $$ update public.profiles set credits = credits + p_amount where id = p_user_id $$;

