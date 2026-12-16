-- Wrong group codes are counted per network instead of per event: 3 wrong codes within 12 hours
-- block that network from group codes for 12 hours. A network is one IPv4 address, or one IPv6
-- /64 (a single connection gets a whole /64). The per-event lockout let one guesser lock
-- everyone out of an event's codes.
drop table public.event_group_code_lockouts;

create table public.group_code_blocks (
  id uuid primary key default gen_random_uuid(), -- the audit trigger records rows by id
  network text not null unique,
  -- Where the last code was typed, so that event's admin panel shows and can clear a block.
  event_id uuid references public.events (id) on delete set null,
  failures integer not null default 0 check (failures >= 0),
  window_start timestamptz not null default now(),
  blocked_until timestamptz
);
create index group_code_blocks_event_id_idx on public.group_code_blocks (event_id);

-- Audit an admin clearing a block. The API's own clean-up of old rows has no admin, so it isn't logged.
create trigger group_code_blocks_logger
  after delete on public.group_code_blocks
  for each row when (auth.uid() is not null) execute function public.log_admin_action();

-- Only the API touches it. No access for website visitors or logged-in users.
alter table public.group_code_blocks enable row level security;
revoke all on public.group_code_blocks from anon, authenticated;
grant select, insert, update, delete on public.group_code_blocks to api_app;
create policy "api_app access" on public.group_code_blocks for all to api_app using (true) with check (true);
