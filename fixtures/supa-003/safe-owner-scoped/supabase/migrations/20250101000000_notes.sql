create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id),
  body text
);
alter table public.notes enable row level security;

create policy "Owner reads notes" on public.notes for select to authenticated using ((select auth.uid()) = user_id);
