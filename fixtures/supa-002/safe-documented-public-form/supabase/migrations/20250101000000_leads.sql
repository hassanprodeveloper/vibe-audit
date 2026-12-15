create table public.contact_requests (id uuid primary key default gen_random_uuid(), message text);
alter table public.contact_requests enable row level security;
-- Public by design: anyone can submit the contact form.
create policy "Anyone can submit a contact request" on public.contact_requests for insert with check (true);
