drop policy "Service role can manage sessions" on public.analytics_sessions;
create policy "Service role can manage sessions" on public.analytics_sessions for all to service_role using (true) with check (true);
