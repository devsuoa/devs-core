-- What the card checkout charged, so the webhook can check Stripe was paid that amount.
-- Null for checkouts started before this column existed.
alter table public.event_rsvp_pending_payments add column amount_cents bigint check (amount_cents > 0);
