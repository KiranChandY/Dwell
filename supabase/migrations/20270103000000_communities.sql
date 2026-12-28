-- Communities: a church, a small group or a family. They last, and hold the members, the prayer requests and the live rooms.
-- A community is a row in dw_rooms (is_group) with no voice or chat of its own, so everything that protects a room protects it
-- too: members only, its link, removing someone, reports, suspensions, blocking. A room can belong to one (group_id).
-- Rooms made from now on are quick: they close by themselves when everyone has left. Rooms from before stay as they are.
alter table public.dw_rooms add column if not exists is_group boolean not null default false;
alter table public.dw_rooms add column if not exists group_id uuid references public.dw_rooms (id) on delete cascade;
alter table public.dw_rooms add column if not exists quick boolean not null default false;
alter table public.dw_rooms drop constraint if exists dw_rooms_group_check;
alter table public.dw_rooms add constraint dw_rooms_group_check check (not (is_group and (group_id is not null or quick)));
create index if not exists dw_rooms_group_idx on public.dw_rooms (group_id) where group_id is not null;

-- when a quick room last had anyone in it: only to close it, never who, and nobody can read it
create table if not exists public.dw_quick (
  room_id uuid primary key references public.dw_rooms (id) on delete cascade,
  last_here timestamptz not null default now(),
  host_left boolean not null default false      -- the host tapped Leave, so someone else there may take over
);
alter table public.dw_quick enable row level security;
revoke all on public.dw_quick from public, anon, authenticated;

drop function if exists public.dw_create_room(text, text, timestamptz, text, boolean, text);
create or replace function public.dw_create_room(p_name text, p_kind text, p_starts timestamptz default null, p_style text default 'chapel', p_public boolean default false, p_about text default null,
  p_group uuid default null, p_quick boolean default false, p_is_group boolean default false)
returns public.dw_rooms language plpgsql security definer set search_path = public as $$
declare r dw_rooms; g dw_rooms; me uuid := auth.uid(); a text := nullif(btrim(p_about), ''); pub boolean := coalesce(p_public, false); grp boolean := coalesce(p_is_group, false); who text; aud uuid[]; begin
  if me is null then raise exception 'Sign in to create a room.' using errcode = 'P0001'; end if;
  select name into who from dw_people where user_id = me;
  if who is null then raise exception 'Set up your profile first.' using errcode = 'P0001'; end if;
  perform dw_screen(p_name);
  if a is not null then perform dw_screen(a); end if;
  if char_length(a) > 140 then raise exception 'Keep the line about your room under 140 letters.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dw_create_room:' || me::text, 0));   -- two taps at once can't pass the limits
  if (select count(*) from dw_rooms where host = me and not ended) >= 20 then raise exception 'You''re hosting 20 rooms already. End one to start another.' using errcode = 'P0001'; end if;
  if grp and (select count(*) from dw_rooms where host = me and not ended and is_group) >= 5 then raise exception 'You''re leading 5 communities already. Close one to start another.' using errcode = 'P0001'; end if;
  if p_group is not null then
    if grp then raise exception 'A community can''t be inside another one.' using errcode = 'P0001'; end if;
    select * into g from dw_rooms where id = p_group and is_group for update;
    if g.id is null or not dw_is_member(p_group) then raise exception 'Join the community first.' using errcode = 'P0001'; end if;
    if g.ended then raise exception 'This community has closed.' using errcode = 'P0001'; end if;
    if dw_is_muted(p_group) then raise exception 'The leader has muted you in this community.' using errcode = 'P0001'; end if;
    pub := g.is_public;   -- as open as its community, so who counts as a friend, and what people are warned about, stays right
  elsif pub and (select count(*) from dw_rooms where host = me and not ended and is_public and group_id is null) >= 3 then
    raise exception 'You''re hosting 3 public rooms already. End one to start another.' using errcode = 'P0001'; end if;
  insert into dw_rooms (code, name, kind, host, starts_at, style, is_public, about, group_id, quick, is_group)
    values (dw_new_code(), btrim(p_name), p_kind, me, p_starts, coalesce(p_style, 'chapel'), pub, a, p_group, not grp and (coalesce(p_quick, false) or p_group is not null), grp) returning * into r;
  insert into dw_room_members (room_id, user_id, role) values (r.id, me, 'host');
  if r.quick then insert into dw_quick (room_id) values (r.id); end if;
  -- tell the community, at most once in 30 minutes however many rooms are opened
  if g.id is not null and (g.last_call is null or g.last_call < now() - interval '30 minutes') then
    aud := dw_room_audience(g.id, me);
    if aud is not null then
      update dw_rooms set last_call = now() where id = g.id;
      perform dw_push(aud, g.name, who || ' opened a room: ' || r.name, '/#room/' || r.code, 'room-' || g.code);
    end if;
  end if;
  return r;
end $$;

-- before joining: also whether it is a community, and which community a room is in
drop function if exists public.dw_room_preview(text);
create or replace function public.dw_room_preview(p_code text)
returns table (id uuid, name text, kind text, host_name text, members int, starts_at timestamptz, locked boolean, ended boolean, joined boolean, is_group boolean, about text, group_name text, in_group boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.kind, (select p.name from dw_people p where p.user_id = r.host),
    (select count(*)::int from dw_room_members m where m.room_id = r.id), r.starts_at, r.locked, r.ended,
    dw_is_member(r.id), r.is_group, r.about, g.name, coalesce(dw_is_member(g.id), false)
  from dw_rooms r left join dw_rooms g on g.id = r.group_id where r.code = upper(btrim(p_code)) and auth.uid() is not null;
$$;

-- joining a room that belongs to a community joins the community too, with the same checks
create or replace function public.dw_join_room(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare r dw_rooms; me uuid := auth.uid(); what text; cap int; begin
  if me is null then raise exception 'Sign in to join a room.' using errcode = 'P0001'; end if;
  if not exists (select 1 from dw_people where user_id = me) then raise exception 'Set up your profile first.' using errcode = 'P0001'; end if;
  select * into r from dw_rooms where code = upper(btrim(p_code));
  if r.id is null then raise exception 'This invite link doesn''t work any more. Ask for a new one.' using errcode = 'P0001'; end if;
  what := case when r.is_group then 'community' else 'room' end; cap := case when r.is_group then 200 else 50 end;
  if exists (select 1 from dw_room_members where room_id = r.id and user_id = me) then return r.id; end if;
  if r.ended then raise exception 'This % has ended.', what using errcode = 'P0001'; end if;
  if exists (select 1 from dw_room_bans where room_id = r.id and user_id = me) then raise exception 'You can''t join this %.', what using errcode = 'P0001'; end if;
  if r.locked then raise exception 'The host has locked this %.', what using errcode = 'P0001'; end if;
  if (select count(*) from dw_room_members where room_id = r.id) >= cap then raise exception 'This % is full (% people).', what, cap using errcode = 'P0001'; end if;
  if r.group_id is not null and not dw_is_member(r.group_id) then perform dw_join_room((select code from dw_rooms where id = r.group_id)); end if;
  insert into dw_room_members (room_id, user_id) values (r.id, me) on conflict do nothing;
  return r.id;
end $$;

-- a member of a community steps into one of its rooms: no invite needed
create or replace function public.dw_join_in_group(p_room uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare c text; begin
  select code into c from dw_rooms where id = p_room and group_id is not null and dw_is_member(group_id);
  if c is null then raise exception 'Join the community first.' using errcode = 'P0001'; end if;
  return dw_join_room(c);
end $$;

-- the open rooms of my communities, and who is in them now. Members of a community already know who else is in it.
create or replace function public.dw_group_rooms()
returns table (id uuid, name text, kind text, group_id uuid, host uuid, locked boolean, created_at timestamptz, joined boolean, here uuid[])
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.kind, r.group_id, r.host, r.locked, r.created_at, dw_is_member(r.id),
    array(select s.user_id from dw_room_seen s join dw_room_members m on m.room_id = s.room_id and m.user_id = s.user_id
      where s.room_id = r.id and s.at > now() - interval '150 seconds')
  from dw_room_members me join dw_rooms g on g.id = me.room_id and g.is_group and not g.ended
  join dw_rooms r on r.group_id = g.id and not r.ended
  where me.user_id = auth.uid() and (not r.locked or dw_is_member(r.id))
    and not exists (select 1 from dw_room_bans b where b.room_id = r.id and b.user_id = me.user_id)
  order by r.created_at desc limit 60;
$$;

-- the leader of a community can end any room in it
create or replace function public.dw_end_in_group(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g uuid; begin
  select group_id into g from dw_rooms where id = p_room;
  if g is null or not dw_is_host(g) then raise exception 'Only the leader of the community can do that.' using errcode = 'P0001'; end if;
  update dw_rooms set ended = true where id = p_room;
end $$;

-- a room from before becomes a community: its people, its prayer requests and its link stay
create or replace function public.dw_make_group(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r dw_rooms; begin
  if not dw_is_host(p_room) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dw_create_room:' || auth.uid()::text, 0));
  select * into r from dw_rooms where id = p_room for update;
  if r.is_group then return; end if;
  if r.ended then raise exception 'This room has ended.' using errcode = 'P0001'; end if;
  if r.quick or r.group_id is not null then raise exception 'This room closes when everyone leaves. Start a new community instead.' using errcode = 'P0001'; end if;
  if (select count(*) from dw_rooms where host = auth.uid() and not ended and is_group) >= 5 then raise exception 'You''re leading 5 communities already. Close one to start another.' using errcode = 'P0001'; end if;
  update dw_rooms set is_group = true, starts_at = null, passage = null where id = p_room;
end $$;

-- closing a community closes its rooms
create or replace function public.dw_group_ended() returns trigger language plpgsql security definer set search_path = public as $$
begin update dw_rooms set ended = true where group_id = new.id and not ended; return null; end $$;
drop trigger if exists dw_group_ended on public.dw_rooms;
create trigger dw_group_ended after update of ended on public.dw_rooms for each row when (new.is_group and new.ended and not old.ended) execute function public.dw_group_ended();

-- leaving a community, or being taken out of one, leaves its rooms as well
create or replace function public.dw_leave_room(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nxt uuid; c uuid; begin
  for c in select m.room_id from dw_room_members m join dw_rooms r on r.id = m.room_id where r.group_id = p_room and m.user_id = me loop perform dw_leave_room(c); end loop;
  if dw_is_host(p_room) then
    select user_id into nxt from dw_room_members where room_id = p_room and user_id <> me order by joined_at limit 1;
    if nxt is null then update dw_rooms set ended = true where id = p_room;
    else update dw_room_members set role = 'host' where room_id = p_room and user_id = nxt; update dw_rooms set host = nxt where id = p_room; end if;
  end if;
  delete from dw_room_members where room_id = p_room and user_id = me;
end $$;

create or replace function public.dw_put_out(p_room uuid, p_user uuid, p_ban boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r dw_rooms; nxt uuid; c uuid; begin
  for c in select m.room_id from dw_room_members m join dw_rooms x on x.id = m.room_id where x.group_id = p_room and m.user_id = p_user loop perform dw_put_out(c, p_user, false); end loop;
  select * into r from dw_rooms where id = p_room for update;
  if r.host = p_user and not r.ended then
    select user_id into nxt from dw_room_members where room_id = p_room and user_id <> p_user order by joined_at limit 1;
    if nxt is null or r.is_public then update dw_rooms set ended = true where id = p_room;
    else update dw_room_members set role = 'host' where room_id = p_room and user_id = nxt; update dw_rooms set host = nxt where id = p_room; end if;
  end if;
  delete from dw_room_members where room_id = p_room and user_id = p_user;
  if p_ban then insert into dw_room_bans (room_id, user_id) values (p_room, p_user) on conflict do nothing; end if;
end $$;

create or replace function public.dw_remove_member(p_room uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not dw_is_host(p_room) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  if p_user = auth.uid() then raise exception 'Use Leave to leave the room.' using errcode = 'P0001'; end if;
  perform dw_put_out(p_room, p_user, true);
end $$;

-- a quick room always has someone looking after it: when the host has left, the next person there takes over. In a public
-- room only someone who was already let up to speak can, never a stranger who just walked in.
create or replace function public.dw_pass_on(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r dw_rooms; nxt uuid; begin
  select * into r from dw_rooms where id = p_room and quick and not ended for update;
  if r.id is null or exists (select 1 from dw_room_seen where room_id = r.id and user_id = r.host and at > now() - interval '5 minutes')
    or (r.created_at > now() - interval '5 minutes' and not exists (select 1 from dw_quick q where q.room_id = r.id and q.host_left)) then return; end if;
  select m.user_id into nxt from dw_room_members m join dw_room_seen s on s.room_id = m.room_id and s.user_id = m.user_id
    where m.room_id = r.id and m.user_id <> r.host and not m.muted and s.at > now() - interval '150 seconds' and (m.speaker or not r.is_public)
    order by m.speaker desc, m.joined_at limit 1;
  if nxt is null then return; end if;
  update dw_room_members set role = 'member', speaker = true where room_id = r.id and user_id = r.host;
  update dw_room_members set role = 'host' where room_id = r.id and user_id = nxt;
  update dw_rooms set host = nxt where id = r.id;
  update dw_quick set host_left = false where room_id = r.id;
end $$;

-- as before, and keeps a quick room open while anyone is in it
create or replace function public.dw_room_here(p_room uuid, p_on boolean default true) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); begin
  if p_on is false then
    delete from dw_room_seen where room_id = p_room and user_id = me;
    if found then
      update dw_quick q set last_here = now(), host_left = q.host_left or exists (select 1 from dw_rooms where id = p_room and host = me) where room_id = p_room;
      if found then perform dw_pass_on(p_room); end if;
    end if;
    return;
  end if;
  if not dw_is_member(p_room) or not exists (select 1 from dw_rooms where id = p_room and not ended and not is_group) then return; end if;
  insert into dw_room_seen (room_id, user_id) values (p_room, me) on conflict (room_id, user_id) do update set at = now();
  update dw_quick q set last_here = now(), host_left = q.host_left and not exists (select 1 from dw_rooms where id = p_room and host = me) where room_id = p_room;
  if found then perform dw_pass_on(p_room); end if;
  -- a private room keeps no record of when people were there (public ones need the last time, to leave quiet rooms off Discover)
  delete from dw_room_seen s using dw_rooms r where s.room_id = p_room and r.id = p_room and not r.is_public and s.at < now() - interval '10 minutes';
end $$;

-- every 5 minutes: close the quick rooms that have been empty for 15
create or replace function public.dw_close_quick() returns void
language sql security definer set search_path = public as $$
  with done as (delete from dw_quick where last_here < now() - interval '15 minutes' returning room_id)
  update dw_rooms set ended = true where id in (select room_id from done) and not ended;
$$;
select cron.unschedule('dw-quick') where exists (select 1 from cron.job where jobname = 'dw-quick');
select cron.schedule('dw-quick', '*/5 * * * *', 'select public.dw_close_quick()');

-- Discover, with public communities. The rooms inside one aren't listed; the community shows how many people are in them.
-- p_kind: a kind of room, or 'group' for communities only
drop function if exists public.dw_public_rooms(text, text);
create or replace function public.dw_public_rooms(p_kind text default null, p_search text default null)
returns table (id uuid, name text, kind text, about text, host uuid, host_name text, host_avatar text, host_look jsonb, members int, here int, starts_at timestamptz, joined boolean, is_group boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.kind, r.about, r.host, p.name, p.avatar, p.look, c.members, c.here + i.here, r.starts_at, c.joined, r.is_group
  from dw_rooms r left join dw_people p on p.user_id = r.host
  cross join lateral (
    select count(*)::int as members, coalesce(bool_or(m.user_id = auth.uid()), false) as joined, max(m.joined_at) as last_join,
      count(*) filter (where s.at > now() - interval '150 seconds')::int as here, max(s.at) as last_seen
    from dw_room_members m left join dw_room_seen s on s.room_id = m.room_id and s.user_id = m.user_id where m.room_id = r.id
  ) c
  cross join lateral (
    select count(distinct s.user_id) filter (where s.at > now() - interval '150 seconds' and not k.ended)::int as here, max(k.created_at) as last_room
    from dw_rooms k left join dw_room_seen s on s.room_id = k.id where r.is_group and k.group_id = r.id
  ) i
  where auth.uid() is not null and r.is_public and not r.ended and not r.locked and r.group_id is null
    and (p_kind is null or (p_kind = 'group' and r.is_group) or (r.kind = p_kind and not r.is_group))
    and (coalesce(btrim(p_search), '') = '' or strpos(lower(concat_ws(' ', r.name, r.about, p.name)), lower(btrim(p_search))) > 0)
    and (c.members < case when r.is_group then 200 else 50 end or c.joined)
    and greatest(r.created_at, r.starts_at, c.last_join, c.last_seen, i.last_room) > now() - interval '30 days'
    and not exists (select 1 from dw_room_bans b where b.room_id = r.id and b.user_id = auth.uid())
    and (select count(distinct x.reporter) from dw_reports x where x.room_id = r.id and x.done_at is null and (x.kind = 'room' or x.target = r.host)) < 3
  order by c.here + i.here desc, (r.starts_at > now()) is true, case when r.starts_at > now() then r.starts_at end, greatest(c.last_seen, c.last_join, i.last_room, r.created_at) desc
  limit 60;
$$;

revoke all on function public.dw_create_room(text, text, timestamptz, text, boolean, text, uuid, boolean, boolean), public.dw_room_preview(text), public.dw_join_room(text), public.dw_join_in_group(uuid),
  public.dw_group_rooms(), public.dw_end_in_group(uuid), public.dw_make_group(uuid), public.dw_group_ended(), public.dw_leave_room(uuid), public.dw_put_out(uuid, uuid, boolean),
  public.dw_remove_member(uuid, uuid), public.dw_room_here(uuid, boolean), public.dw_close_quick(), public.dw_pass_on(uuid), public.dw_public_rooms(text, text) from public, anon, authenticated;
grant execute on function public.dw_create_room(text, text, timestamptz, text, boolean, text, uuid, boolean, boolean), public.dw_room_preview(text), public.dw_join_room(text), public.dw_join_in_group(uuid),
  public.dw_group_rooms(), public.dw_end_in_group(uuid), public.dw_make_group(uuid), public.dw_leave_room(uuid),
  public.dw_remove_member(uuid, uuid), public.dw_room_here(uuid, boolean), public.dw_public_rooms(text, text) to authenticated;
