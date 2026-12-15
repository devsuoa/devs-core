-- RSVPs can be cancelled instead of deleted: a full Stripe refund cancels the RSVP behind it, and
-- an admin can cancel one. A cancelled RSVP is kept for the records but holds no seat, so its
-- people can RSVP again.
alter table public.events_rsvp
  add column cancelled_at timestamptz,
  add column cancel_reason text check (cancel_reason in ('refunded', 'cancelled')),
  -- The card payment behind the RSVP, to find it when Stripe reports a refund.
  add column stripe_payment_intent_id text,
  add constraint events_rsvp_cancelled_with_reason check ((cancelled_at is null) = (cancel_reason is null));
create index events_rsvp_payment_intent_idx on public.events_rsvp (stripe_payment_intent_id)
  where stripe_payment_intent_id is not null;

-- Seats and "already on an RSVP" only count RSVPs that aren't cancelled.
create or replace function public.events_rsvp_before_insert_enforce() returns trigger
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_event record;
  v_requested_seats integer;
  v_current_seats integer;
begin
  select
    e.id,
    e.max_attendees,
    e.group_rsvp_enabled,
    e.group_rsvp_max_emails
  into v_event
  from public.events e
  where e.id = new.event_id
  for update;

  if not found then
    raise exception 'Event % not found', new.event_id;
  end if;

  if new.group_emails is null
    or jsonb_typeof(new.group_emails) <> 'array'
    or jsonb_array_length(new.group_emails) = 0
  then
    new.group_emails := jsonb_build_array(new.email);
  end if;

  v_requested_seats := public.rsvp_seat_count(new.group_emails);

  -- Seats are counted from group_emails, so it must hold the leader and nobody twice.
  if not exists (select 1 from jsonb_array_elements_text(new.group_emails) g(e) where lower(g.e) = lower(new.email)) then
    raise exception 'RSVP group must include its leader' using errcode = '23514';
  end if;
  if (select count(*) <> count(distinct lower(g.e)) from jsonb_array_elements_text(new.group_emails) g(e)) then
    raise exception 'RSVP names someone twice' using errcode = '23505';
  end if;
  -- Nobody may be on two RSVPs for one event. The event row is locked above, so this can't race.
  if exists (
    select 1
    from public.events_rsvp r, jsonb_array_elements_text(r.group_emails || to_jsonb(r.email)) taken(e)
    where r.event_id = new.event_id
      and r.cancelled_at is null
      and lower(taken.e) in (select lower(g.e) from jsonb_array_elements_text(new.group_emails) g(e))
  ) then
    raise exception 'Someone on this RSVP is already on another RSVP for the event' using errcode = '23505';
  end if;

  if new.group_code_id is null then
    if not exists (select 1 from public.members m where m.email = new.email) then
      raise exception 'RSVP email is not a member' using errcode = '23503';
    end if;
    if exists (
      select 1 from jsonb_array_elements_text(new.group_emails) g(e)
      where not exists (select 1 from public.members m where lower(m.email) = lower(g.e))
    ) then
      raise exception 'Someone in the RSVP group is not a member' using errcode = '23503';
    end if;
  else
    update public.event_group_codes
    set use_count = use_count + 1
    where id = new.group_code_id
      and event_id = new.event_id
      and expires_at > now()
      and use_count < use_limit;
    if not found then
      raise exception 'Group code is not valid for this event' using errcode = '23514';
    end if;
  end if;

  if v_event.group_rsvp_enabled = false and v_requested_seats > 1 then
    raise exception 'Group RSVP is not enabled for this event' using errcode = '23514';
  end if;

  -- A group code lets a group past the size limit and the event's capacity.
  if new.group_code_id is null then
    if v_event.group_rsvp_enabled = true
       and v_event.group_rsvp_max_emails is not null
       and v_requested_seats > v_event.group_rsvp_max_emails then
      raise exception 'Group RSVP size exceeds configured max (%).', v_event.group_rsvp_max_emails using errcode = '23514';
    end if;

    if v_event.max_attendees is not null then
      select coalesce(sum(public.rsvp_seat_count(r.group_emails)), 0)
      into v_current_seats
      from public.events_rsvp r
      where r.event_id = new.event_id
        and r.cancelled_at is null;

      if v_current_seats + v_requested_seats > v_event.max_attendees then
        raise exception 'Event is full (capacity: %, requested seats: %, remaining: %)',
          v_event.max_attendees,
          v_requested_seats,
          greatest(v_event.max_attendees - v_current_seats, 0)
          using errcode = '23514';
      end if;
    end if;
  end if;

  return new;
end;
$$;

-- Un-cancelling (e.g. an audit undo) would bring a seat back without the checks above. RSVP again instead.
create function public.events_rsvp_stay_cancelled() returns trigger
    language plpgsql
    set search_path to 'public'
    as $$
begin
  if old.cancelled_at is not null and new.cancelled_at is null then
    raise exception 'A cancelled RSVP can''t be restored; RSVP again instead' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function public.events_rsvp_stay_cancelled() from public, anon, authenticated;
create trigger events_rsvp_stay_cancelled
  before update of cancelled_at on public.events_rsvp
  for each row execute function public.events_rsvp_stay_cancelled();
