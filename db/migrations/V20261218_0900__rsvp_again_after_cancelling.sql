-- A cancelled or refunded RSVP stays for the records, but this rule still counted it, so the same
-- person couldn't RSVP to that event again (and by card, paid for nothing). Count active RSVPs only.
-- The insert trigger already refuses the same email in different letter case.
alter table public.events_rsvp drop constraint events_rsvp_event_id_email_key;
create unique index events_rsvp_active_event_email_key on public.events_rsvp (event_id, email)
  where cancelled_at is null;
