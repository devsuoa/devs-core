-- Deleting an event cascaded to its card checkouts (event_rsvp_pending_payments) and its RSVPs,
-- wiping the record of anyone who paid, was mid-checkout or is owed a refund. An event with any
-- payment can no longer be deleted; hide it (is_active = false) instead. Free events delete as before.
create function public.events_keep_payment_records() returns trigger
    language plpgsql security definer
    set search_path to 'public'
    as $$
begin
  if exists (select 1 from public.event_rsvp_pending_payments p where p.event_id = old.id)
     or exists (select 1 from public.events_rsvp r where r.event_id = old.id and r.payment_method is not null) then
    raise exception 'Event % has payments', old.id using errcode = '23503';
  end if;
  return old;
end;
$$;

revoke execute on function public.events_keep_payment_records() from public, anon, authenticated;

-- Runs before the foreign keys' cascades, so nothing is deleted when it refuses.
create trigger events_keep_payment_records
  before delete on public.events
  for each row execute function public.events_keep_payment_records();
