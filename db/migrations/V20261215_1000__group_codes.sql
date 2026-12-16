-- Group codes. An admin creates a 6-character code for an event and gives it to a group. An RSVP
-- with a valid code skips the membership check (leader and group), the group size limit and the
-- event's capacity. Group RSVP still has to be turned on for the event to bring a group.
--
-- The database enforces this itself, so a bug in the API can't let anyone past:
--   * everyone on an RSVP without a code (leader and group) must be a member; this replaces the
--     leader-only foreign key to members.email
--   * an RSVP with a code must name a code of the same event, unexpired and under its use limit,
--     and saving it uses one use, atomically
--   * every RSVP lists its leader, names nobody twice, and names nobody already on another RSVP
--     for the event, so nobody can hold two seats

create table public.event_group_codes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  -- No 0/O, 1/I/L: easy to read out and type. 31^6 is about 887 million codes.
  code text not null check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'),
  use_limit integer not null check (use_limit between 1 and 500),
  use_count integer not null default 0 check (use_count >= 0 and use_count <= use_limit),
  created_by uuid references auth.users (id) on delete set null,
  author_name text not null check (length(author_name) between 1 and 320),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  unique (event_id, code),
  unique (id, event_id) -- lets RSVPs reference (code, event) together, so a code can't cross events
);

-- Wrong codes per event, to stop guessing. The API locks code entry for an event after 10 wrong
-- codes within an hour; an admin can clear it (deleting the row) from the Group Codes panel.
create table public.event_group_code_lockouts (
  id uuid primary key default gen_random_uuid(), -- the audit trigger records rows by id
  event_id uuid not null unique references public.events (id) on delete cascade,
  window_start timestamptz not null default now(),
  failures integer not null default 0 check (failures >= 0)
);

-- Which code an RSVP (or a card payment waiting on Stripe) used. Traces abuse back to a code.
alter table public.events_rsvp add column group_code_id uuid;
alter table public.events_rsvp
  add constraint events_rsvp_group_code_fkey
  foreign key (group_code_id, event_id) references public.event_group_codes (id, event_id);
create index events_rsvp_group_code_id_idx on public.events_rsvp (group_code_id) where group_code_id is not null;

alter table public.event_rsvp_pending_payments add column group_code_id uuid;
alter table public.event_rsvp_pending_payments
  add constraint event_rsvp_pending_payments_group_code_fkey
  foreign key (group_code_id, event_id) references public.event_group_codes (id, event_id);

-- Leaders with a group code may not be members, so the foreign key goes. The trigger below
-- keeps "members only" for every RSVP without a code.
alter table public.events_rsvp drop constraint events_rsvp_email_fkey;

-- What that foreign key did, kept and widened to group members: a member on an RSVP (as leader or
-- in a group) can't be deleted (it was ON DELETE RESTRICT), and changing a member's email changes it
-- on their RSVPs (it was ON UPDATE CASCADE).
create function public.members_keep_rsvps() returns trigger
    language plpgsql
    set search_path to 'public'
    as $$
begin
  if tg_op = 'DELETE' then
    if exists (
      select 1 from public.events_rsvp r, jsonb_array_elements_text(r.group_emails || to_jsonb(r.email)) e(email)
      where lower(e.email) = lower(old.email)
    ) then
      raise exception 'Member % is on an RSVP', old.email using errcode = '23503';
    end if;
    return old;
  end if;
  if new.email is distinct from old.email then
    update public.events_rsvp r
    set email = case when r.email = old.email then new.email else r.email end,
        group_emails = (
          select coalesce(jsonb_agg(case when lower(g.e) = lower(old.email) then to_jsonb(new.email) else to_jsonb(g.e) end
                                    order by g.i), '[]'::jsonb)
          from jsonb_array_elements_text(r.group_emails) with ordinality g(e, i))
    where r.email = old.email
       or exists (select 1 from jsonb_array_elements_text(r.group_emails) x(e) where lower(x.e) = lower(old.email));
  end if;
  return new;
end;
$$;
create trigger members_keep_rsvps
  before delete or update of email on public.members
  for each row execute function public.members_keep_rsvps();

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
      where r.event_id = new.event_id;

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

-- Membership is checked by lower(email) (older rows have capitals), here and in the API.
create index if not exists members_email_lower_idx on public.members (lower(email));

-- Audit: creating, expiring and every use of a code; and an admin clearing a lockout.
create trigger event_group_codes_logger
  after insert or update or delete on public.event_group_codes
  for each row execute function public.log_admin_action();
create trigger event_group_code_lockouts_logger
  after delete on public.event_group_code_lockouts
  for each row execute function public.log_admin_action();

-- Only the API touches these. No access for website visitors or logged-in users.
alter table public.event_group_codes enable row level security;
alter table public.event_group_code_lockouts enable row level security;
revoke all on public.event_group_codes, public.event_group_code_lockouts from anon, authenticated;
-- Codes are never deleted on their own (only with their event), so the API can't delete them.
grant select, insert, update on public.event_group_codes to api_app;
grant select, insert, update, delete on public.event_group_code_lockouts to api_app;
create policy "api_app access" on public.event_group_codes for all to api_app using (true) with check (true);
create policy "api_app access" on public.event_group_code_lockouts for all to api_app using (true) with check (true);
