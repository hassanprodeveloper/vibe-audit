create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id),
  body text
);
alter table public.posts enable row level security;

create policy "Authenticated users edit posts" on public.posts for update to authenticated using (auth.uid() is not null);
