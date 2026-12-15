create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  credits integer not null default 0,
  updated_at timestamptz
);

alter table public.profiles enable row level security;

create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id);

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger touch_updated_at before update on public.profiles
  for each row execute function public.touch_updated_at();
