-- Starting a card checkout replaced any open one for the same leader email, so anyone who knew
-- someone's email could cancel their checkout mid-payment. Each checkout now keeps a hash of a
-- random code from the browser that started it, and only a checkout from that browser replaces
-- it. Rows from before this, with no code, are never replaced: they just expire.
alter table public.event_rsvp_pending_payments add column browser_code_sha256 text;
