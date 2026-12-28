-- Reading and acting on reports, for the people who look after Dwell ("keepers").
-- Nobody becomes a keeper from the app: add one by hand, with
--   insert into dw_keepers (user_id) values ('<their id in Authentication → Users>');
create table if not exists public.dw_keepers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
-- people who may not create or join rooms any more
create table if not exists public.dw_suspended (
  user_id uuid primary key references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
alter table public.dw_keepers enable row level security;
alter table public.dw_suspended enable row level security;
revoke all on public.dw_keepers, public.dw_suspended from public, anon, authenticated;

create or replace function public.dw_is_keeper() returns boolean
language sql stable security definer set search_path = public as $$ select exists (select 1 from dw_keepers where user_id = auth.uid()); $$;

-- A report keeps its own copy of the words, and of the names, so removing them later doesn't lose what happened.
alter table public.dw_reports add column if not exists kind text not null default 'room' check (kind in ('room', 'person', 'message', 'prayer'));
alter table public.dw_reports add column if not exists said text;
alter table public.dw_reports add column if not exists room_name text;
alter table public.dw_reports add column if not exists target_name text;            -- null when they posted without their name
alter table public.dw_reports add column if not exists outcome text check (outcome in ('fine', 'content', 'member', 'room', 'suspended'));
alter table public.dw_reports add column if not exists done_at timestamptz;
create index if not exists dw_reports_open_idx on public.dw_reports (created_at desc) where done_at is null;
create index if not exists dw_reports_room_idx on public.dw_reports (room_id);
create index if not exists dw_reports_target_idx on public.dw_reports (target);

create or replace function public.dw_report_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare inside boolean := dw_is_member(new.room_id); r dw_rooms; begin
  select * into r from dw_rooms where id = new.room_id;
  if r.id is null or not (inside or r.is_public) then raise exception 'You can only report a room you are in.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dw_report:' || new.reporter::text, 0));
  if (select count(*) from dw_reports where reporter = new.reporter and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'You''ve sent many reports this hour. Please wait a little.' using errcode = 'P0001'; end if;
  -- everything below comes from the database, never from the phone that sent it
  new.created_at := now(); new.done_at := null; new.outcome := null; new.said := null; new.target_name := null; new.room_name := r.name;
  if new.message_id is not null then
    new.kind := 'message'; new.prayer_id := null; new.target := null;
    select m.user_id, m.body into new.target, new.said from dw_room_messages m where m.id = new.message_id and m.room_id = r.id and inside;
  elsif new.prayer_id is not null then
    new.kind := 'prayer'; new.target := null;
    select o.user_id, p.body into new.target, new.said from dw_prayers p join dw_prayer_owners o on o.prayer_id = p.id where p.id = new.prayer_id and p.room_id = r.id and inside;
  elsif new.target is not null then
    new.kind := 'person';
    if not inside or not exists (select 1 from dw_room_members where room_id = r.id and user_id = new.target) then new.target := null; end if;
  else new.kind := 'room'; end if;
  if new.kind <> 'room' and new.target is null then raise exception 'That is no longer in the room, so it can''t be reported. You can report the room instead.' using errcode = 'P0001'; end if;
  if new.kind = 'prayer' and exists (select 1 from dw_prayers where id = new.prayer_id and author is null) then null;
  else select name into new.target_name from dw_people where user_id = new.target; end if;
  delete from dw_reports where done_at < now() - interval '180 days';
  return new;
end $$;
drop trigger if exists dw_report_guard on public.dw_reports;
create trigger dw_report_guard before insert on public.dw_reports for each row execute function public.dw_report_guard();

create or replace function public.dw_report_tell() returns trigger language plpgsql security definer set search_path = public as $$
declare who uuid[]; begin
  select array_agg(user_id) into who from dw_keepers;
  if who is not null then
    perform dw_push(who, 'New report', case when new.reason = 'minor-safety' then 'A child may be at risk. Please read it now.' else 'Someone reported a ' || new.kind || '.' end, '/#reports', 'reports');
  end if;
  return null;
end $$;
drop trigger if exists dw_report_tell on public.dw_reports;
create trigger dw_report_tell after insert on public.dw_reports for each row execute function public.dw_report_tell();

-- suspended people can't create or join a room: both put a row here
create or replace function public.dw_member_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from dw_suspended where user_id = new.user_id) then raise exception 'This account can''t create or join rooms any more.' using errcode = 'P0001'; end if;
  return new;
end $$;
drop trigger if exists dw_member_guard on public.dw_room_members;
create trigger dw_member_guard before insert on public.dw_room_members for each row execute function public.dw_member_guard();

-- how many reports are waiting; null for everyone but a keeper
create or replace function public.dw_open_reports() returns int
language sql stable security definer set search_path = public as $$
  select case when dw_is_keeper() then (select count(*)::int from dw_reports where done_at is null) end;
$$;

create or replace function public.dw_reports_list(p_done boolean default false)
returns table (id bigint, created_at timestamptz, kind text, reason text, note text, said text, reporter_name text, room_name text, room_public boolean, room_ended boolean,
  target_name text, target_avatar text, target_look jsonb, target_is_me boolean, anonymous boolean, in_room boolean, is_host boolean, suspended boolean, content_up boolean, others int, outcome text, done_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not dw_is_keeper() then raise exception 'Sign in as the person who looks after Dwell to read reports.' using errcode = 'P0001'; end if;
  return query
  select x.id, x.created_at, x.kind, x.reason, x.note, x.said, (select p.name from dw_people p where p.user_id = x.reporter), coalesce(r.name, x.room_name), coalesce(r.is_public, false), coalesce(r.ended, true),
    x.target_name, case when x.target_name is not null then t.avatar end, case when x.target_name is not null then t.look end, coalesce(x.target = auth.uid(), false),
    x.target is not null and x.target_name is null and x.kind = 'prayer',
    exists (select 1 from dw_room_members m where m.room_id = x.room_id and m.user_id = x.target), coalesce(x.target is not null and r.host = x.target and x.target_name is not null, false),
    exists (select 1 from dw_suspended s where s.user_id = x.target),
    case x.kind when 'message' then exists (select 1 from dw_room_messages m where m.id = x.message_id and not m.removed) when 'prayer' then exists (select 1 from dw_prayers p where p.id = x.prayer_id and not p.removed) else false end,
    (select count(distinct y.reporter)::int from dw_reports y where y.id <> x.id and y.reporter <> x.reporter and case when x.kind = 'room' then y.kind = 'room' and y.room_id = x.room_id else y.target = x.target end),
    x.outcome, x.done_at
  from dw_reports x left join dw_rooms r on r.id = x.room_id left join dw_people t on t.user_id = x.target
  where (x.done_at is not null) = coalesce(p_done, false)
  order by case when x.done_at is null and x.reason = 'minor-safety' then 0 else 1 end, coalesce(x.done_at, x.created_at) desc limit 100;
end $$;

-- takes someone out of a room. If they host it, a private room passes to the longest-standing member; a public one, or an empty one, ends.
create or replace function public.dw_put_out(p_room uuid, p_user uuid, p_ban boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r dw_rooms; nxt uuid; begin
  select * into r from dw_rooms where id = p_room for update;
  if r.host = p_user and not r.ended then
    select user_id into nxt from dw_room_members where room_id = p_room and user_id <> p_user order by joined_at limit 1;
    if nxt is null or r.is_public then update dw_rooms set ended = true where id = p_room;
    else update dw_room_members set role = 'host' where room_id = p_room and user_id = nxt; update dw_rooms set host = nxt where id = p_room; end if;
  end if;
  delete from dw_room_members where room_id = p_room and user_id = p_user;
  if p_ban then insert into dw_room_bans (room_id, user_id) values (p_room, p_user) on conflict do nothing; end if;
end $$;

-- what a keeper decides: fine (nothing wrong), content (remove the message or request), member (out of that room),
-- room (end it), suspended (out of every room, and can't join or create one), restore (undo a suspension)
create or replace function public.dw_report_act(p_id bigint, p_do text) returns void
language plpgsql security definer set search_path = public as $$
declare x dw_reports; m record; begin
  if not dw_is_keeper() then raise exception 'Sign in as the person who looks after Dwell to read reports.' using errcode = 'P0001'; end if;
  select * into x from dw_reports where id = p_id for update;
  if x.id is null then raise exception 'That report is no longer here.' using errcode = 'P0001'; end if;
  -- a report about a room: suspending is about its host, who is then kept on the report
  if x.kind = 'room' and p_do = 'suspended' then
    select r.host, p.name into x.target, x.target_name from dw_rooms r left join dw_people p on p.user_id = r.host where r.id = x.room_id;
    update dw_reports set target = x.target, target_name = x.target_name where id = x.id;
  end if;
  if p_do in ('member', 'suspended', 'restore') and x.target is null then raise exception 'That account no longer exists.' using errcode = 'P0001'; end if;
  if p_do in ('member', 'suspended') and exists (select 1 from dw_keepers where user_id = x.target) then raise exception 'You can''t do that to someone who looks after Dwell.' using errcode = 'P0001'; end if;
  if p_do = 'content' then
    update dw_room_messages set removed = true, body = '·' where id = x.message_id and x.kind = 'message';
    update dw_prayers set removed = true, body = '···' where id = x.prayer_id and x.kind = 'prayer';
  elsif p_do = 'member' then perform dw_put_out(x.room_id, x.target, true);
  elsif p_do = 'room' then update dw_rooms set ended = true where id = x.room_id;
  elsif p_do = 'suspended' then
    insert into dw_suspended (user_id) values (x.target) on conflict do nothing;
    for m in select room_id from dw_room_members where user_id = x.target loop perform dw_put_out(m.room_id, x.target, false); end loop;
  elsif p_do = 'restore' then delete from dw_suspended where user_id = x.target; return;
  elsif p_do is distinct from 'fine' then raise exception 'Choose what to do.' using errcode = 'P0001'; end if;
  update dw_reports set done_at = now(), outcome = p_do
    where id = x.id or (done_at is null and ((p_do = 'suspended' and target = x.target) or (p_do = 'room' and kind = 'room' and room_id = x.room_id)));
end $$;

-- Discover: what anyone signed in can see of a public room before joining. Never its code, its members or what is said in it.
-- Left out: locked, ended and full rooms, ones you were removed from, ones quiet for 30 days, and ones with open reports from three people.
create or replace function public.dw_public_rooms(p_kind text default null, p_search text default null)
returns table (id uuid, name text, kind text, about text, host uuid, host_name text, host_avatar text, host_look jsonb, members int, here int, starts_at timestamptz, joined boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.kind, r.about, r.host, p.name, p.avatar, p.look, c.members, c.here, r.starts_at, c.joined
  from dw_rooms r left join dw_people p on p.user_id = r.host
  cross join lateral (
    select count(*)::int as members, coalesce(bool_or(m.user_id = auth.uid()), false) as joined, max(m.joined_at) as last_join,
      count(*) filter (where s.at > now() - interval '150 seconds')::int as here, max(s.at) as last_seen
    from dw_room_members m left join dw_room_seen s on s.room_id = m.room_id and s.user_id = m.user_id where m.room_id = r.id
  ) c
  where auth.uid() is not null and r.is_public and not r.ended and not r.locked
    and (p_kind is null or r.kind = p_kind)
    and (coalesce(btrim(p_search), '') = '' or strpos(lower(concat_ws(' ', r.name, r.about, p.name)), lower(btrim(p_search))) > 0)
    and (c.members < 50 or c.joined)
    and greatest(r.created_at, r.starts_at, c.last_join, c.last_seen) > now() - interval '30 days'
    and not exists (select 1 from dw_room_bans b where b.room_id = r.id and b.user_id = auth.uid())
    and (select count(distinct x.reporter) from dw_reports x where x.room_id = r.id and x.done_at is null and (x.kind = 'room' or x.target = r.host)) < 3
  order by c.here desc, (r.starts_at > now()) is true, case when r.starts_at > now() then r.starts_at end, greatest(c.last_seen, c.last_join, r.created_at) desc
  limit 60;
$$;

revoke all on function public.dw_is_keeper(), public.dw_report_guard(), public.dw_report_tell(), public.dw_member_guard(), public.dw_open_reports(),
  public.dw_reports_list(boolean), public.dw_put_out(uuid, uuid, boolean), public.dw_report_act(bigint, text) from public, anon, authenticated;
grant execute on function public.dw_open_reports(), public.dw_reports_list(boolean), public.dw_report_act(bigint, text) to authenticated;
