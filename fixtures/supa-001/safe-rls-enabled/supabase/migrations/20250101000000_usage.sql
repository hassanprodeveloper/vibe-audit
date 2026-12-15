create table public.notes (id uuid primary key, owner_id uuid not null);
alter table public.notes enable row level security;
create policy "Owner reads" on public.notes for select to authenticated using (auth.uid() = owner_id);
