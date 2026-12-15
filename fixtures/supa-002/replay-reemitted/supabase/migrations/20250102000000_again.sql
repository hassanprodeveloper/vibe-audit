drop policy if exists "Service role can manage sessions" on public.analytics_sessions;
create policy "Service role can manage sessions" on public.analytics_sessions for all using (true) with check (true);
