-- DEVS Wrapped database tests (pgTAP). Run by WrappedTest.
-- Everything runs in one transaction and is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(57);

-- ---------------------------------------------------------------------
-- Fixtures: replace real events with a deterministic set.
-- (members need a student_id: the existing member_logger audit trigger uses
--  it as admin_audit_log.target_id, which is NOT NULL.)
-- ---------------------------------------------------------------------
-- Old RSVPs include guests and past events, which new ones can't.
alter table public.events disable trigger events_keep_payment_records;
alter table public.events_rsvp disable trigger trg_events_rsvp_before_insert_enforce;
delete from public.events;  -- cascades to events_rsvp (rolled back at the end)

update public.wrapped_config set is_current = false where is_current;
insert into public.wrapped_config (
  period_label, period_start, period_end,
  collaborative_events_count, exec_count, kpop_choreos_count,
  include_hidden_events, is_current
) values ('Test period', '2020-01-01', '2099-12-31', 3, 20, 4, true, true);

insert into public.members (email, created_at, first_name, last_name, gender, student_id, upi, dietary_requirements, university)
values
  ('alice@test.devs', '2020-01-15T00:00:00Z', 'Alice', 'Secretlastname', 'female', 987654321, 'zupi123', 'SecretDietVegan', 'UOA'),
  ('bob@test.devs',   '2020-02-01T00:00:00Z', 'Bob',   'Bobson',         'male',   111222333, 'bupi456', null, 'AUT'),
  ('carol@test.devs', '2020-02-01T00:00:00Z', null,    null,             null,     111222444, null,      null, null),
  ('dave@test.devs',  now() - interval '3 days', 'Dave', null,           null,     111222555, null,      null, null);

insert into public.events (id, title, tag, event_date, is_active, group_rsvp_enabled, group_rsvp_max_emails)
values
  ('00000000-0000-0000-0000-0000000000e1', 'E1', 'Tech',     '2020-03-01', true,  false, null),
  ('00000000-0000-0000-0000-0000000000e2', 'E2', 'Social',   '2020-04-01', true,  true,  5),
  ('00000000-0000-0000-0000-0000000000e3', 'E3', 'Tech',     '2020-05-01', false, false, null), -- hidden
  ('00000000-0000-0000-0000-0000000000e4', 'E4', 'Industry', '2020-06-01', true,  false, null), -- no RSVPs
  ('00000000-0000-0000-0000-0000000000e5', 'E5', null,       '2020-07-01', true,  false, null), -- untagged
  ('00000000-0000-0000-0000-0000000000e6', 'E6', 'Tech',     '2099-01-01', true,  false, null); -- future

insert into public.events_rsvp (event_id, email, group_emails, dietary_requirements, rsvp_answers)
values
  ('00000000-0000-0000-0000-0000000000e1', 'alice@test.devs', '["alice@test.devs"]', 'SecretRsvpDiet', '{"q":"SecretAnswer"}'),
  ('00000000-0000-0000-0000-0000000000e1', 'bob@test.devs',   '["bob@test.devs"]',   null, '{}'),
  ('00000000-0000-0000-0000-0000000000e1', 'carol@test.devs', '["carol@test.devs"]', null, '{}'),
  -- group RSVP: one leader row; alice is in it AND has her own RSVP → counted once
  ('00000000-0000-0000-0000-0000000000e2', 'bob@test.devs',   '["bob@test.devs","alice@test.devs","guest@outside.test"]', null, '{}'),
  ('00000000-0000-0000-0000-0000000000e2', 'alice@test.devs', '["alice@test.devs"]', null, '{}'),
  ('00000000-0000-0000-0000-0000000000e3', 'alice@test.devs', '["alice@test.devs"]', null, '{}'),
  ('00000000-0000-0000-0000-0000000000e5', 'alice@test.devs', '["alice@test.devs"]', null, '{}'),
  ('00000000-0000-0000-0000-0000000000e6', 'bob@test.devs',   '["bob@test.devs"]',   null, '{}'),
  ('00000000-0000-0000-0000-0000000000e6', 'carol@test.devs', '["carol@test.devs"]', null, '{}');

-- Legacy row shape (pre-trigger): empty group_emails → leader is the seat.
update public.events_rsvp set group_emails = '[]'::jsonb
where event_id = '00000000-0000-0000-0000-0000000000e3';

update public.events_rsvp set present = true
where event_id = '00000000-0000-0000-0000-0000000000e2' and email = 'bob@test.devs';

create temp table w on commit drop as
select
  public.get_wrapped('alice@test.devs') as alice,
  public.get_wrapped('bob@test.devs')   as bob,
  public.get_wrapped('carol@test.devs') as carol,
  public.get_wrapped('dave@test.devs')  as dave;

-- ---------------------------------------------------------------------
-- Shape and privacy
-- ---------------------------------------------------------------------
select is((select alice->>'status' from w), 'ok', 'member lookup succeeds');

select set_eq(
  $$ select jsonb_object_keys(alice) from w $$,
  array['status', 'wrapped'],
  'top level only has status + wrapped');

select set_eq(
  $$ select jsonb_object_keys(alice->'wrapped') from w $$,
  array['period', 'global', 'member'],
  'wrapped only has period/global/member');

select set_eq(
  $$ select jsonb_object_keys(alice->'wrapped'->'member') from w $$,
  array['firstName', 'lastName', 'memberSince', 'membershipDays', 'membershipMonths',
        'eventsAttended', 'attendedEvents', 'eventsByTeam', 'favouriteTeam',
        'topPercent', 'rank', 'leaderboard', 'archetype', 'archetypeRarity'],
  'member object has exactly the slide fields');

select set_eq(
  $$ select jsonb_object_keys(alice->'wrapped'->'global') from w $$,
  array['eventsHeld', 'collaborativeEvents', 'totalAttendees', 'confirmedAttendees',
        'topEventTypes', 'execCount', 'kpopChoreos', 'trackableEvents', 'rankedMembers'],
  'global object has exactly the slide fields');

select ok((select alice::text !~* 'alice@test\.devs' from w), 'response does not contain the email');
select ok((select alice::text !~* '@' from w), 'response does not contain any email address');
select ok((select alice::text !~ '987654321' from w), 'response does not contain student id');
select ok((select alice::text !~* 'zupi123' from w), 'response does not contain UPI');
select ok((select alice::text !~* 'female' from w), 'response does not contain gender');
select ok((select alice::text !~* 'SecretDiet|SecretRsvpDiet' from w), 'response does not contain dietary requirements');
select ok((select alice::text !~* 'SecretAnswer' from w), 'response does not contain RSVP answers');
select ok((select alice::text !~* '"UOA"|university' from w), 'response does not contain university');
-- Approved by the owner: own last name + own attended events, and other
-- members only as initial + surname + event count in the leaderboard.
select is((select alice->'wrapped'->'member'->>'lastName' from w), 'Secretlastname', 'own last name is returned');
select is((select bob->'wrapped'->'member'->'leaderboard' from w),
  '[{"position":1,"name":"A.SECRETLASTNAME","events":4,"isYou":false},
    {"position":2,"name":"YOU","events":2,"isYou":true},
    {"position":3,"name":"???","events":1,"isYou":false}]'::jsonb,
  'other members appear only as initial + surname + events');
select ok((select bob::text !~* '"Alice"|"Secretlastname"' from w), 'other members'' raw names are not returned');
select ok((select bob::text !~* '"E3"|"E5"' from w), 'other members'' events are not listed');
select is((select alice->'wrapped'->'member'->'attendedEvents' from w),
  '[{"name":"E1","date":"2020-03-01","team":"tech"},
    {"name":"E2","date":"2020-04-01","team":"social"},
    {"name":"E3","date":"2020-05-01","team":"tech"},
    {"name":"E5","date":"2020-07-01","team":null}]'::jsonb,
  'own attended events, oldest first');

-- ---------------------------------------------------------------------
-- Global stats
-- ---------------------------------------------------------------------
select is((select (alice->'wrapped'->'global'->>'eventsHeld')::int from w), 5,
  'events held: in period, not in the future, hidden included');
select is((select (alice->'wrapped'->'global'->>'trackableEvents')::int from w), 5,
  'trackable events: all held events when there are no external entries');
select is((select (alice->'wrapped'->'global'->>'totalAttendees')::int from w), 8,
  'total attendees: group seats expanded, duplicates counted once, future excluded');
select is((select alice->'wrapped'->'global'->'confirmedAttendees' from w), 'null'::jsonb,
  'confirmed attendees null when attendance is sparse');
select is((select alice->'wrapped'->'global'->'topEventTypes' from w),
  '[{"tag":"Tech","attendees":4,"events":2},{"tag":"Social","attendees":3,"events":1}]'::jsonb,
  'top event types ranked, null tag and 0-attendee tags excluded');
select is((select (alice->'wrapped'->'global'->>'collaborativeEvents')::int from w), 3, 'collaborative events from config');
select is((select (alice->'wrapped'->'global'->>'execCount')::int from w), 20, 'exec count from config');
select is((select (alice->'wrapped'->'global'->>'kpopChoreos')::int from w), 4, 'kpop choreos from config');
select is((select alice->'wrapped'->'period'->>'label' from w), 'Test period', 'period label');

-- ---------------------------------------------------------------------
-- Member stats
-- ---------------------------------------------------------------------
select is((select alice->'wrapped'->'member'->>'firstName' from w), 'Alice', 'first name');
select is((select (alice->'wrapped'->'member'->>'eventsAttended')::int from w), 4,
  'alice: own RSVPs + group seat, legacy row, untagged event; deduped');
select is((select (bob->'wrapped'->'member'->>'eventsAttended')::int from w), 2, 'bob: future event excluded');
select is((select alice->'wrapped'->'member'->>'favouriteTeam' from w), 'Tech', 'favourite team = most attended tag');
select is((select (alice->'wrapped'->'member'->>'topPercent')::int from w), 34, 'alice top percent (rank 1 of 3)');
select is((select (bob->'wrapped'->'member'->>'topPercent')::int from w), 67, 'bob top percent (rank 2 of 3)');
select is((select (carol->'wrapped'->'member'->>'topPercent')::int from w), 100, 'carol top percent (rank 3 of 3)');
select is((select carol->'wrapped'->'member'->'firstName' from w), 'null'::jsonb, 'missing first name is null');
select is((select dave->'wrapped'->'member'->>'eventsAttended' from w), '0', 'new member: 0 events');
select is((select dave->'wrapped'->'member'->'topPercent' from w), 'null'::jsonb, 'new member: top percent null');
select is((select dave->'wrapped'->'member'->'favouriteTeam' from w), 'null'::jsonb, 'new member: favourite team null');
select is((select (dave->'wrapped'->'member'->>'membershipDays')::int from w), 3, 'membership days');
select is((select alice->'wrapped'->'member'->>'archetype' from w), 'code-monkey', 'alice archetype: mostly tech');
select is((select bob->'wrapped'->'member'->>'archetype' from w), 'all-rounder', 'bob archetype: tech/social tie');
select is((select dave->'wrapped'->'member'->>'archetype' from w), 'ghost-member', 'dave archetype: 0 events');
select is((select (alice->'wrapped'->'member'->>'rank')::int from w), 1, 'alice rank');
select is((select (alice->'wrapped'->'global'->>'rankedMembers')::int from w), 3, 'ranked members (guest excluded)');

-- ---------------------------------------------------------------------
-- Normalisation and not-found
-- ---------------------------------------------------------------------
select is(public.get_wrapped('  ALICE@Test.DEVS  '), (select alice from w), 'email is trimmed and lower-cased');

select is(public.get_wrapped('nobody@test.devs'), '{"status":"not_found"}'::jsonb, 'non-member → not_found');
select ok(
  public.get_wrapped('not-an-email') = '{"status":"not_found"}'::jsonb
  and public.get_wrapped('') = '{"status":"not_found"}'::jsonb
  and public.get_wrapped(null) = '{"status":"not_found"}'::jsonb
  and public.get_wrapped('alice@test') = '{"status":"not_found"}'::jsonb
  and public.get_wrapped(repeat('a', 250) || '@test.devs') = '{"status":"not_found"}'::jsonb,
  'malformed emails → the same not_found');

-- ---------------------------------------------------------------------
-- Config toggles
-- ---------------------------------------------------------------------
update public.wrapped_config set include_hidden_events = false where is_current;
select is((public.get_wrapped('alice@test.devs')->'wrapped'->'member'->>'eventsAttended')::int, 3,
  'hidden events excluded when include_hidden_events = false');
update public.wrapped_config set include_hidden_events = true where is_current;

update public.events_rsvp set present = true
where event_id in ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e3');
select is((public.get_wrapped('alice@test.devs')->'wrapped'->'global'->>'confirmedAttendees')::int, 7,
  'confirmed attendees returned once most events have attendance');

-- ---------------------------------------------------------------------
-- External sign-up headcounts (p_external, not stored in the DB)
-- ---------------------------------------------------------------------
create temp table ext on commit drop as
select public.get_wrapped('alice@test.devs', '[
  {"event_id":"00000000-0000-0000-0000-0000000000e4","tag":null,"attendees":30},
  {"event_id":"00000000-0000-0000-0000-0000000000e2","tag":"Industry","attendees":null},
  {"event_id":"00000000-0000-0000-0000-0000000000e6","tag":"Social","attendees":500},
  {"event_id":"not-a-uuid","attendees":999},
  "garbage"
]'::jsonb) as r;

select is((select (r->'wrapped'->'global'->>'totalAttendees')::int from ext), 38,
  'external headcount added to total; future-event and invalid entries ignored');
select is((select r->'wrapped'->'global'->'topEventTypes' from ext),
  '[{"tag":"Industry","attendees":33,"events":2},{"tag":"Tech","attendees":4,"events":2}]'::jsonb,
  'tag override moves an event (and its RSVP seats) to another type; external count included');
select is((select (r->'wrapped'->'global'->>'eventsHeld')::int from ext), 5, 'external entries do not add events');
select is((select (r->'wrapped'->'global'->>'trackableEvents')::int from ext), 3,
  'trackable events exclude in-period external entries (future/invalid ignored)');
select is(
  (select (r->'wrapped'->'global'->>'trackableEvents')::int from ext)
  + (select count(*)::int from public.wrapped_external_entries('[{"event_id":"00000000-0000-0000-0000-0000000000e4"},{"event_id":"00000000-0000-0000-0000-0000000000e2"}]'::jsonb)),
  (select (r->'wrapped'->'global'->>'eventsHeld')::int from ext),
  'trackable + in-period external = eventsHeld');
select is((select (r->'wrapped'->'member'->>'eventsAttended')::int from ext), 4, 'member stats unaffected by external counts');
select is((select r->'wrapped'->'member'->>'favouriteTeam' from ext), 'Tech', 'favourite team uses overridden tags');

-- ---------------------------------------------------------------------
-- Cancelled RSVPs
-- ---------------------------------------------------------------------
update public.events_rsvp set cancelled_at = now(), cancel_reason = 'cancelled'
where event_id = '00000000-0000-0000-0000-0000000000e1' and email = 'alice@test.devs';
select is((select jsonb_build_array(r->'member'->'eventsAttended', r->'global'->'totalAttendees')
    from (select public.get_wrapped('alice@test.devs')->'wrapped' as r) x), '[3, 7]'::jsonb,
  'a cancelled RSVP counts for neither the member nor the totals');

select * from finish();
rollback;
