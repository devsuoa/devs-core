-- How many contact and sponsor form emails were sent each day (UTC), so the API can cap them. In the
-- database because the API runs as several instances that restart often.
create table public.contact_form_days (
  day date primary key,
  sent integer not null default 1 check (sent >= 0)
);

-- Only the API touches it. No access for website visitors or logged-in users.
alter table public.contact_form_days enable row level security;
revoke all on public.contact_form_days from anon, authenticated;
grant select, insert, update on public.contact_form_days to api_app;
create policy "api_app access" on public.contact_form_days for all to api_app using (true) with check (true);
