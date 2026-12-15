-- No RLS on this table, so the view has no row security to bypass.
create table public.countries (code text primary key, name text);
create view public.country_names as select name from public.countries;
