-- A cancelled RSVP holds no seat, so its people can RSVP again (migration 1040), but the group
-- code use it took was never given back: with a used-up code they couldn't come back. Cancelling
-- now gives the use back. Cancelling is one-way (events_rsvp_stay_cancelled), so this runs once per RSVP.
create function public.events_rsvp_give_back_code_use() returns trigger
    language plpgsql security definer
    set search_path to 'public'
    as $$
begin
  update public.event_group_codes
  set use_count = use_count - 1
  where id = new.group_code_id and use_count > 0;
  return new;
end;
$$;

revoke execute on function public.events_rsvp_give_back_code_use() from public, anon, authenticated;

create trigger events_rsvp_give_back_code_use
  after update of cancelled_at on public.events_rsvp
  for each row
  when (old.cancelled_at is null and new.cancelled_at is not null and new.group_code_id is not null)
  execute function public.events_rsvp_give_back_code_use();

-- Give back the uses of RSVPs cancelled before this migration.
update public.event_group_codes c
set use_count = greatest(c.use_count - x.cancelled, 0)
from (
  select group_code_id, count(*)::int as cancelled
  from public.events_rsvp
  where cancelled_at is not null and group_code_id is not null
  group by group_code_id
) x
where x.group_code_id = c.id;
