create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  author_label_id uuid references auth.users (id),
  body text
);
alter table public.announcements enable row level security;

create policy "Logged in users read announcements" on public.announcements for select using (auth.role() = 'authenticated');
