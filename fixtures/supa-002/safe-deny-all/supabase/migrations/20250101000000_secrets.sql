create table public.secrets (id uuid primary key, value text);
alter table public.secrets enable row level security;
create policy "No client access" on public.secrets for all using (false);
