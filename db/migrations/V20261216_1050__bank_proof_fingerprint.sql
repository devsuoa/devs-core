-- One bank transfer screenshot could "pay" for many RSVPs. Keep each screenshot's SHA-256, and
-- allow it on one RSVP that isn't cancelled. (A re-taken or cropped screenshot gets past this;
-- it stops the copy, not the determined.) Null for RSVPs from before this column existed.
alter table public.events_rsvp add column bank_payment_proof_sha256 text;
create unique index events_rsvp_proof_sha256_key on public.events_rsvp (bank_payment_proof_sha256)
  where bank_payment_proof_sha256 is not null and cancelled_at is null;
