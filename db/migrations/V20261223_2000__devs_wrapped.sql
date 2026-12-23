-- DEVS Wrapped: each member's year in review (DV-154). Moved from the old site's four migrations, with
-- two changes: only the API can call it (it was a Supabase edge function), and cancelled RSVPs don't
-- count. kb/wrapped.md explains the feature.
--
-- DEFINITIONS
-- Events in period: event_date from period_start to the earlier of period_end and today (NZ).
--   is_active = false means hidden, not cancelled; include_hidden_events decides whether they count.
-- Attendee: a distinct (event, email) seat on an RSVP that isn't cancelled. Unfinished card payments
--   have no RSVP yet, so they don't count.
-- External events (p_external): events with an outside sign-up link have no RSVPs, so the API passes in
--   their headcount and tag. They change the society totals, never anyone's personal stats.
-- confirmedAttendees: null unless over half of the events with RSVPs have attendance marks.
-- topPercent: ceil(100 * rank / rankedMembers), at least 1. null with 0 events.
-- Team: lower(trim(tag)) in ('tech', 'industry', 'social', 'competitions'),
--   with 'competition' mapped to 'competitions'. Any other tag (or none) → no
--   team (null). Tags come from wrapped_period_events, so the external tag
--   overrides passed in p_external apply (same source as favourite team and
--   top event types).
--
-- Attended: exactly the per-member attendance already used for
--   eventsAttended and Top X% (distinct RSVP seats from wrapped_attendance).
--   So eventsAttended = length(attendedEvents) and
--   sum(eventsByTeam) <= eventsAttended. External sign-up headcounts are
--   anonymous and never count for personal stats.
--
-- attendedEvents: the viewer's attended in-period events, oldest first
--   (event_date, then title): { name: events.title, date: YYYY-MM-DD, team }.
-- eventsByTeam: { tech, industry, social, competitions } counts of the
--   viewer's attended events, always all four keys.
--
-- trackableEvents (global): in-period events (same period and hidden-event
--   rules as eventsHeld) that are NOT in p_external, i.e. eventsHeld minus
--   external sign-up events, whose attendance is never tracked per member.
--   The "Y" in personal "X of Y events" stats and the base of devs-star.
--
-- Members: one row per distinct lower(trim(members.email)) (the earliest
--   created row wins, same as the viewer lookup). Group emails that are not
--   members are never ranked.
-- rankedMembers (global): members with >= 1 attended event (the N in Top X%).
-- rank: 1 + number of ranked members with strictly more events (ties share
--   the better rank; consistent with topPercent). null with 0 events.
--
-- Leaderboard: ranked members ordered by events desc, the viewer first among
--   ties, then lower(trim(last_name)), lower(trim(first_name)) (nulls last),
--   then email; position = row_number(), so the viewer's position = rank.
--   Rows returned: positions 1, 2, 3 and the viewer's position - 1, itself
--   and + 1 — deduplicated, sorted by position. [] with 0 events.
--   name = upper(first initial) || '.' || upper(trimmed last name), e.g.
--   "R.PATEL". Only a first name → "R."; only a last name → "PATEL";
--   neither → "???". The viewer's row is name "YOU", isYou true.
--
-- Archetype (public.wrapped_archetype, used for the viewer AND the rarity
--   population so they cannot drift), in precedence order:
--   1. eventsAttended < 2                                   → 'ghost-member'
--   2. trackableEvents > 0 and eventsAttended >= 0.9 * trackableEvents
--                                                         → 'devs-star'
--      (trackableEvents = global.trackableEvents; external sign-up events are
--      excluded because nobody can attend them for personal stats)
--   3. balanced                                             → 'all-rounder'
--      no team counts at all, OR the largest team count / eventsAttended
--      <= 0.35, OR the top two team counts are tied (and > 0)
--   4. the plurality team: tech → 'code-monkey', social → 'party-animal',
--      industry → 'networker', competitions → 'competitor'
--
-- Archetype rarity: population = every member (distinct email as above)
--   whose created_at (NZ date) is on or before period_end, INCLUDING members
--   with 0 events (they are ghost members). rarity =
--   round(100 * members with the viewer's archetype / population), clamped to
--   1..100. null only if the population is empty. Computed set-based in one
--   query over all members (no per-member get_wrapped calls).

create table public.wrapped_config (
  period_label text primary key,
  period_start date not null,
  period_end date not null check (period_end >= period_start),
  collaborative_events_count integer not null default 0 check (collaborative_events_count >= 0),
  exec_count integer not null default 0 check (exec_count >= 0),
  kpop_choreos_count integer not null default 0 check (kpop_choreos_count >= 0),
  include_hidden_events boolean not null default true,
  is_current boolean not null default false
);
comment on table public.wrapped_config is 'DEVS Wrapped: one row per year, with the counts the database can''t work out. Change it with a migration.';
create unique index wrapped_config_single_current_idx on public.wrapped_config (is_current) where is_current;

-- The API only reads it. No access for website visitors or logged-in users.
alter table public.wrapped_config enable row level security;
revoke all on public.wrapped_config from anon, authenticated;
grant select on public.wrapped_config to api_app;
create policy "api_app access" on public.wrapped_config for select to api_app using (true);

insert into public.wrapped_config
  (period_label, period_start, period_end, collaborative_events_count, exec_count, kpop_choreos_count, is_current)
values ('2026', '2026-01-01', '2026-12-31', 21, 35, 2, true);


-- Parsed, validated external entries (bad rows are ignored, never raise).
create function public.wrapped_external_entries(p_external jsonb)
returns table (event_id uuid, tag text, attendees integer)
language sql
immutable
set search_path = ''
as $$
  select distinct on ((x->>'event_id')::uuid)
    (x->>'event_id')::uuid,
    nullif(trim(x->>'tag'), ''),
    case
      when jsonb_typeof(x->'attendees') = 'number' and (x->>'attendees')::numeric >= 0
      then floor((x->>'attendees')::numeric)::int
    end
  from jsonb_array_elements(
    case when jsonb_typeof(p_external) = 'array' then p_external else '[]'::jsonb end
  ) as x
  where jsonb_typeof(x) = 'object'
    and x->>'event_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
$$;


-- Events that count as held in the period.
create function public.wrapped_period_events(
  p_start date,
  p_end date,
  p_include_hidden boolean,
  p_external jsonb default '[]'::jsonb
)
returns table (event_id uuid, tag text, event_date date)
language sql
stable
set search_path = ''
as $$
  select e.id, coalesce(x.tag, nullif(trim(e.tag), '')), e.event_date
  from public.events e
  left join public.wrapped_external_entries(p_external) x on x.event_id = e.id
  where e.event_date >= p_start
    and e.event_date <= least(p_end, (now() at time zone 'Pacific/Auckland')::date)
    and (e.is_active is true or p_include_hidden);
$$;


-- One row per distinct (event, person) seat: everyone on an RSVP that isn't cancelled. RSVPs made before
-- group emails were filled in have none, so there the person who made it is the only seat.
create function public.wrapped_attendance(
  p_start date,
  p_end date,
  p_include_hidden boolean,
  p_external jsonb default '[]'::jsonb
)
returns table (event_id uuid, tag text, event_date date, email text, present boolean)
language sql
stable
set search_path = ''
as $$
  with period_events as (
    select * from public.wrapped_period_events(p_start, p_end, p_include_hidden, p_external)
  ),
  seats as (
    select r.event_id, lower(trim(seat.email)) as email, r.present
    from public.events_rsvp r
    join period_events pe on pe.event_id = r.event_id
    cross join lateral (
      select g.value as email
      from jsonb_array_elements_text(r.group_emails) as g(value)
      union all
      select r.email
      where jsonb_array_length(r.group_emails) = 0
    ) as seat
    where r.cancelled_at is null
  )
  select s.event_id, pe.tag, pe.event_date, s.email, bool_or(s.present)
  from seats s
  join period_events pe on pe.event_id = s.event_id
  where s.email <> ''
  group by s.event_id, pe.tag, pe.event_date, s.email;
$$;


-- Most attended tag. Ties: the most recent event, then alphabetical.
create function public.wrapped_favourite_team(
  p_email text,
  p_start date,
  p_end date,
  p_include_hidden boolean,
  p_external jsonb default '[]'::jsonb
)
returns text
language sql
stable
set search_path = ''
as $$
  select a.tag
  from public.wrapped_attendance(p_start, p_end, p_include_hidden, p_external) a
  where a.email = p_email
    and a.tag is not null
  group by a.tag
  order by count(*) desc, max(a.event_date) desc, a.tag asc
  limit 1;
$$;


-- Events whose attendance is tracked through RSVPs: in-period events that are
-- not external sign-up events (p_external). Used for global.trackableEvents
-- and the devs-star rule, so they cannot drift.
create function public.wrapped_trackable_events(
  p_start date,
  p_end date,
  p_include_hidden boolean,
  p_external jsonb default '[]'::jsonb
)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::int
  from public.wrapped_period_events(p_start, p_end, p_include_hidden, p_external) pe
  where not exists (
    select 1 from public.wrapped_external_entries(p_external) x where x.event_id = pe.event_id
  );
$$;


-- Tag → team ('tech' | 'industry' | 'social' | 'competitions'), else null.
create function public.wrapped_team(p_tag text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case lower(trim(p_tag))
    when 'tech' then 'tech'
    when 'industry' then 'industry'
    when 'social' then 'social'
    when 'competitions' then 'competitions'
    when 'competition' then 'competitions'
  end;
$$;


-- THE archetype rule. Pure function of the counts so it can be applied to the
-- viewer and to every member for rarity. Change the definition only here.
create function public.wrapped_archetype(
  p_events_attended integer,
  p_trackable_events integer,
  p_tech integer,
  p_industry integer,
  p_social integer,
  p_competitions integer
)
returns text
language sql
immutable
set search_path = ''
as $$
  -- Plain expression over the counts (cheap to evaluate once per member).
  select case
    when coalesce(p_events_attended, 0) < 2 then 'ghost-member'
    when coalesce(p_trackable_events, 0) > 0
         and p_events_attended * 10 >= p_trackable_events * 9 then 'devs-star'
    when x.top = 0
         or x.top * 100 <= p_events_attended * 35
         or (x.tech = x.top)::int + (x.industry = x.top)::int
            + (x.social = x.top)::int + (x.competitions = x.top)::int >= 2
      then 'all-rounder'
    when x.tech = x.top then 'code-monkey'
    when x.social = x.top then 'party-animal'
    when x.industry = x.top then 'networker'
    else 'competitor'
  end
  from (
    select
      coalesce(p_tech, 0) as tech,
      coalesce(p_industry, 0) as industry,
      coalesce(p_social, 0) as social,
      coalesce(p_competitions, 0) as competitions,
      greatest(coalesce(p_tech, 0), coalesce(p_industry, 0),
               coalesce(p_social, 0), coalesce(p_competitions, 0)) as top
  ) as x;
$$;


-- One row per member (distinct normalised email, earliest created row) with
-- their attended-event counts and archetype for the period.
create function public.wrapped_member_stats(
  p_start date,
  p_end date,
  p_include_hidden boolean,
  p_external jsonb default '[]'::jsonb
)
returns table (
  email text,
  first_name text,
  last_name text,
  created_at timestamptz,
  events integer,
  tech integer,
  industry integer,
  social integer,
  competitions integer,
  archetype text
)
language sql
stable
set search_path = ''
as $$
  -- materialized: evaluate the count once, not once per member row.
  with trackable as materialized (
    select public.wrapped_trackable_events(p_start, p_end, p_include_hidden, p_external) as n
  ),
  mem as (
    select distinct on (lower(trim(m.email)))
      lower(trim(m.email)) as email,
      nullif(trim(m.first_name), '') as first_name,
      nullif(trim(m.last_name), '') as last_name,
      m.created_at
    from public.members m
    order by lower(trim(m.email)), m.created_at
  ),
  att as (
    select a.email, public.wrapped_team(a.tag) as team
    from public.wrapped_attendance(p_start, p_end, p_include_hidden, p_external) a
  ),
  counts as (
    select
      a.email,
      count(*)::int as events,
      (count(*) filter (where a.team = 'tech'))::int as tech,
      (count(*) filter (where a.team = 'industry'))::int as industry,
      (count(*) filter (where a.team = 'social'))::int as social,
      (count(*) filter (where a.team = 'competitions'))::int as competitions
    from att a
    group by a.email
  )
  select
    m.email,
    m.first_name,
    m.last_name,
    m.created_at,
    coalesce(c.events, 0),
    coalesce(c.tech, 0),
    coalesce(c.industry, 0),
    coalesce(c.social, 0),
    coalesce(c.competitions, 0),
    public.wrapped_archetype(
      coalesce(c.events, 0), t.n,
      coalesce(c.tech, 0), coalesce(c.industry, 0),
      coalesce(c.social, 0), coalesce(c.competitions, 0))
  from mem m
  cross join trackable t
  left join counts c on c.email = m.email;
$$;


-- What POST /api/wrapped returns. The camelCase keys are WrappedData in apps/web/src/lib/wrappedTypes.ts.
-- About other members it only ever returns first initial, surname and event count (the leaderboard).
create function public.get_wrapped(
  p_email text,
  p_external jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_not_found constant jsonb := jsonb_build_object('status', 'not_found');
  v_email text := lower(trim(coalesce(p_email, '')));
  v_member record;
  v_config public.wrapped_config%rowtype;
  v_global jsonb;
  v_member_json jsonb;
  v_stats jsonb;
  v_attended jsonb;
  v_my_events integer;
  v_ranked integer;
  v_better integer;
begin
  -- Malformed input gets the same answer as an unknown email.
  if length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    return v_not_found;
  end if;

  select m.email, m.first_name, m.last_name, m.created_at
  into v_member
  from public.members m
  where lower(trim(m.email)) = v_email
  order by m.created_at
  limit 1;

  if not found then
    return v_not_found;
  end if;

  select c.* into v_config
  from public.wrapped_config c
  where c.is_current
  limit 1;

  if not found then
    raise exception 'wrapped_config has no current period';
  end if;

  -- ---------- global ----------
  with attendance as (
    select * from public.wrapped_attendance(
      v_config.period_start, v_config.period_end, v_config.include_hidden_events, p_external)
  ),
  period_events as (
    select * from public.wrapped_period_events(
      v_config.period_start, v_config.period_end, v_config.include_hidden_events, p_external)
  ),
  per_event as (
    select a.event_id, bool_or(a.present) as any_present
    from attendance a
    group by a.event_id
  ),
  -- Headcount per event: external number if given, else RSVP seats.
  event_headcount as (
    select
      pe.event_id,
      pe.tag,
      coalesce(
        x.attendees,
        (select count(*) from attendance a where a.event_id = pe.event_id)
      )::int as attendees
    from period_events pe
    left join public.wrapped_external_entries(p_external) x on x.event_id = pe.event_id
  ),
  tag_stats as (
    select eh.tag, sum(eh.attendees)::int as attendees, count(*)::int as events
    from event_headcount eh
    where eh.tag is not null
    group by eh.tag
  ),
  top_tags as (
    select t.tag, t.attendees, t.events
    from tag_stats t
    where t.attendees > 0
    order by t.attendees desc, t.events desc, t.tag asc
    limit 3
  )
  select jsonb_build_object(
    'eventsHeld', (select count(*) from period_events),
    'trackableEvents', public.wrapped_trackable_events(
      v_config.period_start, v_config.period_end, v_config.include_hidden_events, p_external),
    'collaborativeEvents', v_config.collaborative_events_count,
    'totalAttendees', (select coalesce(sum(eh.attendees), 0)::int from event_headcount eh),
    'confirmedAttendees', case
      when (select count(*) from per_event) > 0
       and (select count(*) filter (where any_present) from per_event) * 2
           > (select count(*) from per_event)
      then (select count(*) filter (where present) from attendance)
      else null
    end,
    'topEventTypes', coalesce(
      (select jsonb_agg(jsonb_build_object(
          'tag', t.tag, 'attendees', t.attendees, 'events', t.events)
        order by t.attendees desc, t.events desc, t.tag asc)
       from top_tags t),
      '[]'::jsonb),
    'execCount', v_config.exec_count,
    'kpopChoreos', v_config.kpop_choreos_count
  )
  into v_global;

  -- ---------- member stats, rank, leaderboard, rarity (RSVP-based only) ----------
  with stats as (
    select * from public.wrapped_member_stats(
      v_config.period_start, v_config.period_end, v_config.include_hidden_events, p_external)
  ),
  me as (
    select s.* from stats s where s.email = v_email
  ),
  ranked as (
    select
      s.email,
      s.first_name,
      s.last_name,
      s.events,
      row_number() over (
        order by s.events desc,
                 (s.email = v_email) desc,
                 lower(s.last_name) asc nulls last,
                 lower(s.first_name) asc nulls last,
                 s.email asc
      )::int as position
    from stats s
    where s.events > 0
  ),
  my_pos as (
    select r.position from ranked r where r.email = v_email
  ),
  board as (
    select r.*
    from ranked r, my_pos p
    where r.position <= 3
       or r.position between p.position - 1 and p.position + 1
  ),
  population as (
    select s.archetype
    from stats s
    where (s.created_at at time zone 'Pacific/Auckland')::date <= v_config.period_end
  )
  select
    me.events,
    (select count(*)::int from ranked),
    (select count(*)::int from ranked r where r.events > me.events),
    jsonb_build_object(
      'eventsByTeam', jsonb_build_object(
        'tech', me.tech,
        'industry', me.industry,
        'social', me.social,
        'competitions', me.competitions),
      'leaderboard', coalesce(
        (select jsonb_agg(jsonb_build_object(
            'position', b.position,
            'name', case
              when b.email = v_email then 'YOU'
              when b.first_name is not null and b.last_name is not null
                then upper(left(b.first_name, 1)) || '.' || upper(b.last_name)
              when b.first_name is not null then upper(left(b.first_name, 1)) || '.'
              when b.last_name is not null then upper(b.last_name)
              else '???'
            end,
            'events', b.events,
            'isYou', b.email = v_email)
          order by b.position)
         from board b),
        '[]'::jsonb),
      'archetype', me.archetype,
      'archetypeRarity', (
        select case
          when count(*) = 0 then null
          else least(100, greatest(1, round(
            100.0 * count(*) filter (where p.archetype = me.archetype) / count(*))))::int
        end
        from population p)
    )
  into v_my_events, v_ranked, v_better, v_stats
  from me;

  select coalesce(
    jsonb_agg(jsonb_build_object(
        'name', e.title,
        'date', to_char(a.event_date, 'YYYY-MM-DD'),
        'team', public.wrapped_team(a.tag))
      order by a.event_date, e.title, a.event_id),
    '[]'::jsonb)
  into v_attended
  from public.wrapped_attendance(
    v_config.period_start, v_config.period_end, v_config.include_hidden_events, p_external) a
  join public.events e on e.id = a.event_id
  where a.email = v_email;

  v_global := v_global || jsonb_build_object('rankedMembers', v_ranked);

  v_member_json := jsonb_build_object(
    'firstName', nullif(trim(v_member.first_name), ''),
    'lastName', nullif(trim(v_member.last_name), ''),
    'memberSince', v_member.created_at,
    'membershipDays', greatest(0, floor(extract(epoch from (now() - v_member.created_at)) / 86400))::int,
    'membershipMonths', greatest(0, (
      extract(year from age(now(), v_member.created_at)) * 12
      + extract(month from age(now(), v_member.created_at))
    ))::int,
    'eventsAttended', v_my_events,
    'attendedEvents', v_attended,
    'favouriteTeam', public.wrapped_favourite_team(
      v_email, v_config.period_start, v_config.period_end, v_config.include_hidden_events, p_external),
    'topPercent', case
      when v_my_events = 0 or v_ranked = 0 then null
      else least(100, greatest(1, ceil(100.0 * (v_better + 1) / v_ranked)))::int
    end,
    'rank', case when v_my_events = 0 then null else v_better + 1 end
  ) || v_stats;  -- eventsByTeam, leaderboard ([] with 0 events), archetype, archetypeRarity

  return jsonb_build_object(
    'status', 'ok',
    'wrapped', jsonb_build_object(
      'period', jsonb_build_object(
        'label', v_config.period_label,
        'start', v_config.period_start,
        'end', v_config.period_end
      ),
      'global', v_global,
      'member', v_member_json
    )
  );
end;
$$;


-- Runs with the caller's own access, so only the API, which can read these tables, gets anything from it.
revoke execute on function
  public.get_wrapped(text, jsonb),
  public.wrapped_external_entries(jsonb),
  public.wrapped_period_events(date, date, boolean, jsonb),
  public.wrapped_attendance(date, date, boolean, jsonb),
  public.wrapped_favourite_team(text, date, date, boolean, jsonb),
  public.wrapped_trackable_events(date, date, boolean, jsonb),
  public.wrapped_team(text),
  public.wrapped_archetype(integer, integer, integer, integer, integer, integer),
  public.wrapped_member_stats(date, date, boolean, jsonb)
  from public, anon, authenticated;
grant execute on function
  public.get_wrapped(text, jsonb),
  public.wrapped_external_entries(jsonb),
  public.wrapped_period_events(date, date, boolean, jsonb),
  public.wrapped_attendance(date, date, boolean, jsonb),
  public.wrapped_favourite_team(text, date, date, boolean, jsonb),
  public.wrapped_trackable_events(date, date, boolean, jsonb),
  public.wrapped_team(text),
  public.wrapped_archetype(integer, integer, integer, integer, integer, integer),
  public.wrapped_member_stats(date, date, boolean, jsonb)
  to api_app;
