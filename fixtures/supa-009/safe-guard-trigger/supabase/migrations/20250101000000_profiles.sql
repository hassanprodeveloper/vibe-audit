create table public.profiles (
  id uuid primary key references auth.users (id),
  display_name text,
  credits integer not null default 0,
  plan text not null default 'free'
);

alter table public.profiles enable row level security;

create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id);

create function public.guard_profile_entitlements() returns trigger language plpgsql as $$
begin
  if new.credits is distinct from old.credits or new.plan is distinct from old.plan then
    raise exception 'credits and plan are read-only';
  end if;
  return new;
end;
$$;

create trigger guard_profile_entitlements before update on public.profiles
  for each row execute function public.guard_profile_entitlements();
