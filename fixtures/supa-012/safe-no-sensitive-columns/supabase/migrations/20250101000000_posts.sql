create table public.posts (
  id uuid primary key references auth.users (id),
  title text,
  body text
);
alter table public.posts enable row level security;

create policy "Posts are public" on public.posts for select using (true);
