-- Public by design: reference data that anyone can read.
create table public.countries (code text primary key, name text not null);
revoke insert, update, delete on public.countries from anon, authenticated;
