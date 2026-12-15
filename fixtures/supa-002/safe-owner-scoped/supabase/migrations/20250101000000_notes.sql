create table public.notes (id uuid primary key, user_id uuid not null);
alter table public.notes enable row level security;
create policy "Owner manages notes" on public.notes for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
