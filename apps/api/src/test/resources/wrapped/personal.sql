-- DEVS Wrapped personal-slide tests (pgTAP): archetype, rarity, leaderboard,
-- attended events, events by team. Run by WrappedTest.
-- Everything runs in one transaction and is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(53);

-- ---------------------------------------------------------------------
-- Fixtures: a closed world (no real members/events), so ranks and rarity
-- are deterministic. The audit trigger is disabled only so real members
-- with a null student_id can be deleted; everything is rolled back.
-- ---------------------------------------------------------------------
alter table public.members disable trigger member_logger;
-- Old RSVPs include guests and past events, which new ones can't.
alter table public.events disable trigger events_keep_payment_records;
alter table public.events_rsvp disable trigger trg_events_rsvp_before_insert_enforce;
delete from public.events;          -- cascades to events_rsvp
delete from public.student_degree;
delete from public.student_major;
delete from public.members;

update public.wrapped_config set is_current = false where is_current;
insert into public.wrapped_config (period_label, period_start, period_end, include_hidden_events, is_current)
values ('Personal test', '2020-01-01', '2099-12-31', true, true);

insert into public.members (email, created_at, first_name, last_name, student_id)
values
  ('star@p.test',   '2020-01-01', 'Sam',   'Star',    1001),
  ('spread@p.test', '2020-01-01', 'Sue',   'Spread',  1002),
  ('coder@p.test',  '2020-01-01', ' cody', ' coder ', 1003),
  ('party@p.test',  '2020-01-01', 'Pat',   '  ',      1004),
  ('comp@p.test',   '2020-01-01', 'Carl',  'Comp',    1005),
  ('net@p.test',    '2020-01-01', null,    'Net',     1006),
  ('tied@p.test',   '2020-01-01', 'Tia',   'Tied',    1007),
  ('notag@p.test',  '2020-01-01', null,    null,      1008),
  ('ghost1@p.test', '2020-01-01', 'Gus',   'Ghost',   1009),
  ('ghost0@p.test', '2020-01-01', 'Zed',   'Zero',    1010),
  ('late@p.test',   '2100-01-01', 'Lee',   'Late',    1011);  -- joined after the period

-- 14 events held: b01..b11 via RSVPs (tag spellings exercise normalisation)
-- and b12..b14 external sign-up events (passed in p_external, no RSVPs),
-- so 11 trackable events.
insert into public.events (id, title, tag, event_date, is_active, group_rsvp_enabled, group_rsvp_max_emails)
values
  ('00000000-0000-0000-0000-000000000b01', 'Event 01', 'Tech',         '2020-01-10', true, true, 5),
  ('00000000-0000-0000-0000-000000000b02', 'Event 02', ' tech ',       '2020-01-20', true, true, 5),
  ('00000000-0000-0000-0000-000000000b03', 'Event 03', 'TECH',         '2020-02-01', true, true, 5),
  ('00000000-0000-0000-0000-000000000b04', 'Event 04', 'Tech',         '2020-02-10', true, true, 5),
  ('00000000-0000-0000-0000-000000000b05', 'Event 05', 'Social',       '2020-03-01', true, true, 5),
  ('00000000-0000-0000-0000-000000000b06', 'Event 06', 'social',       '2020-03-10', true, true, 5),
  ('00000000-0000-0000-0000-000000000b07', 'Event 07', 'Industry',     '2020-04-01', true, true, 5),
  ('00000000-0000-0000-0000-000000000b08', 'Event 08', 'Competition',  '2020-05-01', true, true, 5),
  ('00000000-0000-0000-0000-000000000b09', 'Event 09', 'Competitions', '2020-06-01', true, true, 5),
  ('00000000-0000-0000-0000-000000000b10', 'Event 10', 'Workshop',     '2020-07-01', true, true, 5),
  ('00000000-0000-0000-0000-000000000b11', 'Event 11', null,           '2020-08-01', true, true, 5),
  ('00000000-0000-0000-0000-000000000b12', 'Ext 12',   'Industry',     '2020-09-01', true, false, null),
  ('00000000-0000-0000-0000-000000000b13', 'Ext 13',   'Competitions', '2020-10-01', true, false, null),
  ('00000000-0000-0000-0000-000000000b14', 'Ext 14',   'Industry',     '2020-11-01', false, false, null),
  ('00000000-0000-0000-0000-000000000b99', 'Future',   'Tech',         '2099-06-01', true, true, 5);

-- Attendance (events per member):
--   star 10 (b01..b10), spread 7, coder 3, party 3, comp 2, net 2, tied 2,
--   notag 2, ghost1 1, ghost0 0, late 0.
insert into public.events_rsvp (event_id, email, group_emails)
select ('00000000-0000-0000-0000-000000000b' || n)::uuid, 'star@p.test', '["star@p.test"]'::jsonb
from unnest(array['01','02','03','04','05','06','07','08','09','10']) as n;

insert into public.events_rsvp (event_id, email, group_emails)
values
  -- coder: inserted out of order; b02 also via a group seat (deduped);
  -- the non-member guest is never ranked.
  ('00000000-0000-0000-0000-000000000b03', 'coder@p.test',  '["coder@p.test"]'),
  ('00000000-0000-0000-0000-000000000b01', 'coder@p.test',  '["coder@p.test","guest@outside.test"]'),
  ('00000000-0000-0000-0000-000000000b02', 'coder@p.test',  '["coder@p.test","guest@outside.test"]'),
  ('00000000-0000-0000-0000-000000000b02', 'spread@p.test', '["spread@p.test","coder@p.test"]'),
  -- spread: tech 2 (b02 own, b01 via tied's group), social 1, industry 1,
  -- competitions 1, 2 non-team → 7 events, top team 2/7 ≈ 29%
  ('00000000-0000-0000-0000-000000000b07', 'spread@p.test', '["spread@p.test"]'),
  ('00000000-0000-0000-0000-000000000b08', 'spread@p.test', '["spread@p.test"]'),
  ('00000000-0000-0000-0000-000000000b10', 'spread@p.test', '["spread@p.test"]'),
  ('00000000-0000-0000-0000-000000000b11', 'spread@p.test', '["spread@p.test"]'),
  -- party: social 2, tech 1
  ('00000000-0000-0000-0000-000000000b05', 'party@p.test',  '["party@p.test"]'),
  ('00000000-0000-0000-0000-000000000b06', 'party@p.test',  '["party@p.test"]'),
  ('00000000-0000-0000-0000-000000000b04', 'party@p.test',  '["party@p.test"]'),
  -- comp: 'Competition' + 'Competitions'
  ('00000000-0000-0000-0000-000000000b08', 'comp@p.test',   '["comp@p.test"]'),
  ('00000000-0000-0000-0000-000000000b09', 'comp@p.test',   '["comp@p.test"]'),
  -- net: industry 1 + Workshop (no team)
  ('00000000-0000-0000-0000-000000000b07', 'net@p.test',    '["net@p.test"]'),
  ('00000000-0000-0000-0000-000000000b10', 'net@p.test',    '["net@p.test"]'),
  -- tied: tech 1, social 1 (group includes spread on b01 and b05)
  ('00000000-0000-0000-0000-000000000b01', 'tied@p.test',   '["tied@p.test","spread@p.test"]'),
  ('00000000-0000-0000-0000-000000000b05', 'tied@p.test',   '["tied@p.test","spread@p.test"]'),
  -- notag: no team events at all
  ('00000000-0000-0000-0000-000000000b10', 'notag@p.test',  '["notag@p.test"]'),
  ('00000000-0000-0000-0000-000000000b11', 'notag@p.test',  '["notag@p.test"]'),
  -- ghost1: one event
  ('00000000-0000-0000-0000-000000000b04', 'ghost1@p.test', '["ghost1@p.test"]'),
  -- future events never count
  ('00000000-0000-0000-0000-000000000b99', 'ghost0@p.test', '["ghost0@p.test"]');

create function pg_temp.ext() returns jsonb language sql as $$
  select '[{"event_id":"00000000-0000-0000-0000-000000000b12","tag":null,"attendees":50},
           {"event_id":"00000000-0000-0000-0000-000000000b13","tag":null,"attendees":null},
           {"event_id":"00000000-0000-0000-0000-000000000b14","tag":"Social","attendees":20}]'::jsonb
$$;

create temp table pw on commit drop as
select m.email, public.get_wrapped(m.email, pg_temp.ext())->'wrapped'->'member' as m,
       public.get_wrapped(m.email, pg_temp.ext())->'wrapped'->'global' as g
from public.members m;

-- Without p_external the 3 sign-up events count as trackable (14), which
-- would block devs-star for star (10 of 14 < 90%).
create temp table pw_noext on commit drop as
select public.get_wrapped('star@p.test')->'wrapped' as w;

create function pg_temp.mem(p text) returns jsonb language sql as
  $$ select m from pw where email = p || '@p.test' $$;

-- ---------------------------------------------------------------------
-- Archetypes (via get_wrapped)
-- ---------------------------------------------------------------------
select is(pg_temp.mem('star')->>'archetype', 'devs-star',
  'devs-star: 10 of 11 trackable events (>= 90%), takes precedence over code-monkey');
select is((select (g->>'eventsHeld')::int from pw where email = 'star@p.test'), 14,
  'eventsHeld includes external sign-up events (hidden included)');
select is((select (g->>'trackableEvents')::int from pw where email = 'star@p.test'), 11,
  'trackableEvents = eventsHeld minus external sign-up events');
select is((select (w->'global'->>'trackableEvents')::int from pw_noext), 14,
  'trackableEvents with no external entries = eventsHeld');
select is((select w->'member'->>'archetype' from pw_noext), 'code-monkey',
  'external events counted as trackable would block devs-star');
select is((select (w->'member'->>'eventsAttended')::int from pw_noext),
  (select (m->>'eventsAttended')::int from pw where email = 'star@p.test'),
  'external entries do not change personal events attended');
select is(pg_temp.mem('spread')->>'archetype', 'all-rounder', 'all-rounder: top team <= 35% of events');
select is(pg_temp.mem('tied')->>'archetype', 'all-rounder', 'all-rounder: top two teams tied');
select is(pg_temp.mem('notag')->>'archetype', 'all-rounder', 'all-rounder: no team events at all');
select is(pg_temp.mem('coder')->>'archetype', 'code-monkey', 'code-monkey: mostly tech');
select is(pg_temp.mem('party')->>'archetype', 'party-animal', 'party-animal: mostly social');
select is(pg_temp.mem('net')->>'archetype', 'networker', 'networker: mostly industry');
select is(pg_temp.mem('comp')->>'archetype', 'competitor', 'competitor: Competition/Competitions');
select is(pg_temp.mem('ghost1')->>'archetype', 'ghost-member', 'ghost-member: 1 event');
select is(pg_temp.mem('ghost0')->>'archetype', 'ghost-member', 'ghost-member: 0 events');

-- ---------------------------------------------------------------------
-- Archetype rule boundaries (pure function)
-- ---------------------------------------------------------------------
select is(public.wrapped_archetype(9, 10, 9, 0, 0, 0), 'devs-star', 'devs-star at exactly 90%');
select is(public.wrapped_archetype(8, 10, 8, 0, 0, 0), 'code-monkey', 'below 90% is not devs-star');
select is(public.wrapped_archetype(1, 1, 1, 0, 0, 0), 'ghost-member', 'ghost-member beats devs-star');
select is(public.wrapped_archetype(5, 0, 5, 0, 0, 0), 'code-monkey', 'trackableEvents 0 never gives devs-star');
select is(public.wrapped_archetype(20, 100, 7, 5, 4, 4), 'all-rounder', 'top team at exactly 35% is all-rounder');
select is(public.wrapped_archetype(20, 100, 8, 5, 4, 3), 'code-monkey', 'top team at 40% is the plurality team');
select is(public.wrapped_archetype(10, 100, 0, 4, 4, 2), 'all-rounder', 'tie between non-tech teams is all-rounder');
select is(public.wrapped_archetype(10, 100, 1, 1, 1, 6), 'competitor', 'clear plurality is not a tie');

-- ---------------------------------------------------------------------
-- Rarity: population = 10 members created on/before period end (late excluded)
-- ---------------------------------------------------------------------
select is((pg_temp.mem('star')->>'archetypeRarity')::int, 10, 'rarity: 1 of 10 devs-star');
select is((pg_temp.mem('tied')->>'archetypeRarity')::int, 30, 'rarity: 3 of 10 all-rounders');
select is((pg_temp.mem('ghost0')->>'archetypeRarity')::int, 20,
  'rarity: ghost members with 0 events are in the population');
select is((pg_temp.mem('late')->>'archetypeRarity')::int, 20,
  'rarity: members created after the period end are not in the population');

-- ---------------------------------------------------------------------
-- Rank, rankedMembers, leaderboard
-- ---------------------------------------------------------------------
select is((select (g->>'rankedMembers')::int from pw where email = 'star@p.test'), 9,
  'rankedMembers: members with >= 1 event; non-member group emails excluded');
select is(
  (select jsonb_object_agg(split_part(email, '@', 1), m->'rank') from pw where email <> 'late@p.test'),
  '{"star":1,"spread":2,"coder":3,"party":3,"comp":5,"net":5,"tied":5,"notag":5,"ghost1":9,"ghost0":null}'::jsonb,
  'rank: ties share the better rank; null with 0 events');
select ok(
  (select bool_and(
      ceil(100.0 * (m->>'rank')::int / (g->>'rankedMembers')::int)::int = (m->>'topPercent')::int)
   from pw where (m->>'eventsAttended')::int > 0),
  'rank is consistent with topPercent');
select ok(
  (select bool_and(
      (select (r->>'position')::int from jsonb_array_elements(m->'leaderboard') r where (r->>'isYou')::boolean)
      = (m->>'rank')::int)
   from pw where (m->>'eventsAttended')::int > 0),
  'viewer position == rank for every ranked member');

select is(pg_temp.mem('star')->'leaderboard',
  '[{"position":1,"name":"YOU","events":10,"isYou":true},
    {"position":2,"name":"S.SPREAD","events":7,"isYou":false},
    {"position":3,"name":"C.CODER","events":3,"isYou":false}]'::jsonb,
  'leaderboard for #1: top 3 only (no position 0)');
select is(pg_temp.mem('party')->'leaderboard',
  '[{"position":1,"name":"S.STAR","events":10,"isYou":false},
    {"position":2,"name":"S.SPREAD","events":7,"isYou":false},
    {"position":3,"name":"YOU","events":3,"isYou":true},
    {"position":4,"name":"C.CODER","events":3,"isYou":false}]'::jsonb,
  'leaderboard: viewer first among ties; top 3 and neighbours deduped');
select is(pg_temp.mem('comp')->'leaderboard',
  '[{"position":1,"name":"S.STAR","events":10,"isYou":false},
    {"position":2,"name":"S.SPREAD","events":7,"isYou":false},
    {"position":3,"name":"C.CODER","events":3,"isYou":false},
    {"position":4,"name":"P.","events":3,"isYou":false},
    {"position":5,"name":"YOU","events":2,"isYou":true},
    {"position":6,"name":"NET","events":2,"isYou":false}]'::jsonb,
  'leaderboard: ties ordered by last name (nulls last); first-only and last-only names');
select is(pg_temp.mem('ghost1')->'leaderboard',
  '[{"position":1,"name":"S.STAR","events":10,"isYou":false},
    {"position":2,"name":"S.SPREAD","events":7,"isYou":false},
    {"position":3,"name":"C.CODER","events":3,"isYou":false},
    {"position":8,"name":"???","events":2,"isYou":false},
    {"position":9,"name":"YOU","events":1,"isYou":true}]'::jsonb,
  'leaderboard: last place has no +1 neighbour; nameless member is ???');
select is(pg_temp.mem('ghost0')->'leaderboard', '[]'::jsonb, 'leaderboard empty with 0 events');
select is(pg_temp.mem('ghost0')->'rank', 'null'::jsonb, 'rank null with 0 events');
select set_eq(
  $$ select distinct jsonb_object_keys(r) from pw, jsonb_array_elements(m->'leaderboard') r $$,
  array['position', 'name', 'events', 'isYou'],
  'leaderboard rows only have position/name/events/isYou');

-- ---------------------------------------------------------------------
-- attendedEvents, eventsByTeam, lastName
-- ---------------------------------------------------------------------
select is(pg_temp.mem('coder')->'attendedEvents',
  '[{"name":"Event 01","date":"2020-01-10","team":"tech"},
    {"name":"Event 02","date":"2020-01-20","team":"tech"},
    {"name":"Event 03","date":"2020-02-01","team":"tech"}]'::jsonb,
  'attendedEvents: oldest first, deduped, tag case/whitespace normalised');
select is(pg_temp.mem('net')->'attendedEvents',
  '[{"name":"Event 07","date":"2020-04-01","team":"industry"},
    {"name":"Event 10","date":"2020-07-01","team":null}]'::jsonb,
  'attendedEvents: non-team tag → team null');
select is(pg_temp.mem('comp')->'attendedEvents'->0->>'team', 'competitions', '''Competition'' maps to competitions');
select is(pg_temp.mem('ghost0')->'attendedEvents', '[]'::jsonb, 'attendedEvents empty with 0 events (future excluded)');
select ok(
  (select bool_and((m->>'eventsAttended')::int = jsonb_array_length(m->'attendedEvents')) from pw),
  'eventsAttended == length(attendedEvents) for every member');
select is(pg_temp.mem('spread')->'eventsByTeam',
  '{"tech":2,"industry":1,"social":1,"competitions":1}'::jsonb,
  'eventsByTeam counts per team (non-team events not counted)');
select is(pg_temp.mem('notag')->'eventsByTeam',
  '{"tech":0,"industry":0,"social":0,"competitions":0}'::jsonb,
  'eventsByTeam always has all four keys');
select ok(
  (select bool_and(
      (m->'eventsByTeam'->>'tech')::int + (m->'eventsByTeam'->>'industry')::int
      + (m->'eventsByTeam'->>'social')::int + (m->'eventsByTeam'->>'competitions')::int
      <= (m->>'eventsAttended')::int) from pw),
  'sum(eventsByTeam) <= eventsAttended for every member');
select is(pg_temp.mem('coder')->>'lastName', 'coder', 'lastName is trimmed');
select is(pg_temp.mem('party')->'lastName', 'null'::jsonb, 'blank lastName is null');
select is(pg_temp.mem('star')->>'lastName', 'Star', 'lastName returned');

-- ---------------------------------------------------------------------
-- External tag overrides apply to personal team stats
-- ---------------------------------------------------------------------
create temp table pext on commit drop as
select public.get_wrapped('net@p.test',
  '[{"event_id":"00000000-0000-0000-0000-000000000b10","tag":"Social","attendees":40}]'::jsonb
)->'wrapped'->'member' as m;

select is((select m->'attendedEvents'->1->>'team' from pext), 'social', 'external tag override sets the team');
select is((select m->'eventsByTeam' from pext),
  '{"tech":0,"industry":1,"social":1,"competitions":0}'::jsonb, 'external tag override counted in eventsByTeam');
select is((select m->>'archetype' from pext), 'all-rounder', 'external tag override feeds the archetype');
select is((select (m->>'eventsAttended')::int from pext), 2, 'external headcount does not add personal events');

select * from finish();
rollback;
