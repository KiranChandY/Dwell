-- Public rooms: a host can open a new room to anyone on Dwell, who find it under Discover.
-- Private stays the default. It is chosen when a room is made and can't be changed afterwards, so nothing shared
-- among people who were invited is ever opened to strangers. Locking a room takes it off Discover.
alter table public.dw_rooms add column if not exists is_public boolean not null default false;
alter table public.dw_rooms add column if not exists about text;
alter table public.dw_rooms drop constraint if exists dw_rooms_about_check;
alter table public.dw_rooms add constraint dw_rooms_about_check check (about is null or char_length(about) between 1 and 140);
create index if not exists dw_rooms_public_idx on public.dw_rooms (created_at desc) where is_public and not ended and not locked;

-- who is in a public room right now, only to count them on Discover; nobody can read it directly
create table if not exists public.dw_room_seen (
  room_id uuid not null references public.dw_rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index if not exists dw_room_seen_user_idx on public.dw_room_seen (user_id);
alter table public.dw_room_seen enable row level security;
revoke all on public.dw_room_seen from public, anon, authenticated;

create or replace function public.dw_room_here(p_room uuid, p_on boolean default true) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_on is false then delete from dw_room_seen where room_id = p_room and user_id = auth.uid(); return; end if;
  if not dw_is_member(p_room) or not exists (select 1 from dw_rooms where id = p_room and is_public and not ended) then return; end if;
  insert into dw_room_seen (room_id, user_id) values (p_room, auth.uid()) on conflict (room_id, user_id) do update set at = now();
end $$;

-- the one before, with who may join and a line about the room
drop function if exists public.dw_create_room(text, text, timestamptz, text);
create or replace function public.dw_create_room(p_name text, p_kind text, p_starts timestamptz default null, p_style text default 'chapel', p_public boolean default false, p_about text default null)
returns public.dw_rooms language plpgsql security definer set search_path = public as $$
declare r dw_rooms; me uuid := auth.uid(); a text := nullif(btrim(p_about), ''); begin
  if me is null then raise exception 'Sign in to create a room.' using errcode = 'P0001'; end if;
  if not exists (select 1 from dw_people where user_id = me) then raise exception 'Set up your profile first.' using errcode = 'P0001'; end if;
  perform dw_screen(p_name);
  if a is not null then perform dw_screen(a); end if;
  if char_length(a) > 140 then raise exception 'Keep the line about your room under 140 letters.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dw_create_room:' || me::text, 0));   -- two taps at once can't pass the limits
  if (select count(*) from dw_rooms where host = me and not ended) >= 20 then raise exception 'You''re hosting 20 rooms already. End one to start another.' using errcode = 'P0001'; end if;
  if p_public and (select count(*) from dw_rooms where host = me and not ended and is_public) >= 3 then raise exception 'You''re hosting 3 public rooms already. End one to start another.' using errcode = 'P0001'; end if;
  insert into dw_rooms (code, name, kind, host, starts_at, style, is_public, about)
    values (dw_new_code(), btrim(p_name), p_kind, me, p_starts, coalesce(p_style, 'chapel'), coalesce(p_public, false), a) returning * into r;
  insert into dw_room_members (room_id, user_id, role) values (r.id, me, 'host');
  return r;
end $$;

-- Discover: what anyone signed in can see of a public room before joining. Never its code, its members or what is said in it.
-- Left out: locked, ended and full rooms, ones you were removed from, ones quiet for 30 days, and ones three people have reported.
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
    and (select count(distinct x.reporter) from dw_reports x where x.room_id = r.id and (x.target is null or x.target = r.host)) < 3
  order by c.here desc, (r.starts_at > now()) is true, case when r.starts_at > now() then r.starts_at end, greatest(c.last_seen, c.last_join, r.created_at) desc
  limit 60;
$$;

create or replace function public.dw_join_public(p_room uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare c text; begin
  select code into c from dw_rooms where id = p_room and is_public;
  if c is null then raise exception 'That room isn''t open to everyone.' using errcode = 'P0001'; end if;
  return dw_join_room(c);   -- the same checks as joining with a code
end $$;

-- people who share a private room. Sharing only a public one doesn't let anyone send you reminders.
create or replace function public.dw_knows(p_other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from dw_room_members a join dw_room_members b on a.room_id = b.room_id join dw_rooms r on r.id = a.room_id
    where a.user_id = auth.uid() and b.user_id = p_other and not r.is_public);
$$;
-- Sends to people I share a private room with, each at most once every 3 hours from me, and 50 a day in all.
-- Gives back who it went to. Anyone left out had one lately or turned them off; which of the two isn't said.
create or replace function public.dw_remind(p_to uuid[], p_kind text, p_passage text default null) returns uuid[]
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); who text; sent uuid[]; begin
  if me is null then raise exception 'Sign in first.' using errcode = 'P0001'; end if;
  select name into who from dw_people where user_id = me;
  if who is null then raise exception 'Make your character first.' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_to), 0) not between 1 and 50 then raise exception 'Choose who to remind.' using errcode = 'P0001'; end if;
  if p_kind is null or p_kind not in ('pray', 'read') or (p_kind = 'read' and (p_passage is null or p_passage !~ '^[1-3]?[A-Za-z]{2,12}\.[0-9]{1,3}$')) then
    raise exception 'Choose a chapter, like Psalm 23.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dw_remind:' || me::text, 0));   -- two taps at once can't both send
  delete from dw_reminders where from_user = me and created_at < now() - interval '30 days';
  if (select count(*) from dw_reminders where from_user = me and created_at > now() - interval '1 day') + cardinality(p_to) > 50 then
    raise exception 'That''s a lot of reminders for one day. Please try again tomorrow.' using errcode = 'P0001'; end if;
  with ok as (
    select distinct t.id from unnest(p_to) as t (id)
    where t.id <> me and dw_knows(t.id)
      and not exists (select 1 from dw_reminders_off o where o.user_id = t.id and o.from_user in (me, t.id))
      and not exists (select 1 from dw_reminders r where r.from_user = me and r.to_user = t.id and r.created_at > now() - interval '3 hours')
  ), put as (
    insert into dw_reminders (from_user, to_user, kind, passage)
    select me, id, p_kind, case when p_kind = 'read' then p_passage end from ok returning to_user
  ) select coalesce(array_agg(to_user), '{}') into sent from put;
  if cardinality(sent) > 0 then
    perform dw_push(sent, who, case p_kind when 'pray' then 'Reminded you to pray 🙏' else 'Reminded you to read the Bible 📖' end, '/#reminder', 'reminder-' || me);
  end if;
  return sent;
end $$;

revoke all on function public.dw_create_room(text, text, timestamptz, text, boolean, text), public.dw_public_rooms(text, text), public.dw_join_public(uuid),
  public.dw_room_here(uuid, boolean), public.dw_knows(uuid) from public, anon, authenticated;
grant execute on function public.dw_create_room(text, text, timestamptz, text, boolean, text), public.dw_public_rooms(text, text), public.dw_join_public(uuid),
  public.dw_room_here(uuid, boolean) to authenticated;
