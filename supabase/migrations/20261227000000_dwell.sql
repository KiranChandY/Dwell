-- Dwell: invite-only rooms to pray, read the Bible and talk together.
-- Everything is closed by row-level security; anything that changes a room goes through the functions below.
-- (Carried over from the rooms in Bible Atlas, with the dw_ prefix. Apply in order: this file builds on itself.)

-- Rooms: people meet to pray or study the Bible together (phase 1: text, a shared passage, a prayer list).
-- Invite-only: a room is joined with its code or link. Every table is closed by row-level security; anything
-- that changes a room goes through the functions below, which check who is asking.

-- ── profiles people show each other: a name, an illustrated avatar, a short line ──
create table if not exists public.dw_people (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  avatar text not null default 'dove' check (avatar in ('dove','olive','lamp','fish','anchor','wheat','mountain','star','boat','vine','scroll','sunrise')),
  bio text check (bio is null or char_length(bio) <= 80),
  age_ok boolean not null check (age_ok),                 -- confirmed 13 or older
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dw_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z2-9]{8}$'),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  kind text not null check (kind in ('prayer','study','quiet')),
  host uuid not null references auth.users (id) on delete cascade,
  starts_at timestamptz,                                   -- null: open now
  passage text check (passage is null or passage ~ '^[1-3]?[A-Za-z]+\.[0-9]+(\.[0-9]+)?$'),
  locked boolean not null default false,                   -- no one new may join
  ended boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists dw_rooms_host_idx on public.dw_rooms (host);

create table if not exists public.dw_room_members (
  room_id uuid not null references public.dw_rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('host','member')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index if not exists dw_room_members_user_idx on public.dw_room_members (user_id);

create table if not exists public.dw_room_bans (
  room_id uuid not null references public.dw_rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (room_id, user_id)
);

create table if not exists public.dw_room_messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.dw_rooms (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  removed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists dw_room_messages_room_idx on public.dw_room_messages (room_id, id);

-- a prayer request; `author` is null when it was posted anonymously (the owner is kept apart, unreadable)
create table if not exists public.dw_prayers (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.dw_rooms (id) on delete cascade,
  author uuid references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 3 and 500),
  removed boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index if not exists dw_prayers_room_idx on public.dw_prayers (room_id, id);
create table if not exists public.dw_prayer_owners (
  prayer_id bigint primary key references public.dw_prayers (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade
);
create table if not exists public.dw_prayed (
  prayer_id bigint not null references public.dw_prayers (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  room_id uuid not null references public.dw_rooms (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (prayer_id, user_id)
);

create table if not exists public.dw_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  reporter uuid not null default auth.uid() references auth.users (id) on delete cascade,
  room_id uuid references public.dw_rooms (id) on delete set null,
  target uuid references auth.users (id) on delete set null,
  message_id bigint, prayer_id bigint,
  reason text not null check (reason in ('harassment','scam','inappropriate','false-teaching','minor-safety','other')),
  note text check (note is null or char_length(note) <= 500)
);

-- ── helpers (security definer, so policies can ask without recursing) ──
create or replace function public.dw_is_member(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from dw_room_members where room_id = p_room and user_id = auth.uid());
$$;
create or replace function public.dw_is_host(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from dw_room_members where room_id = p_room and user_id = auth.uid() and role = 'host');
$$;
create or replace function public.dw_shares_room(p_other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from dw_room_members a join dw_room_members b on a.room_id = b.room_id
    where a.user_id = auth.uid() and b.user_id = p_other);
$$;

-- No contact details, links or money requests in rooms: the common routes for scams and grooming.
create or replace function public.dw_screen(p text) returns void language plpgsql immutable set search_path = public as $$
begin
  if p ~* '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}' then raise exception 'For everyone''s safety, email addresses can''t be shared in rooms.' using errcode = 'P0001'; end if;
  if p ~* '(https?://|www\.|\m[a-z0-9-]+\.(com|net|org|io|me|ly|app|link|xyz|info)\M)' then raise exception 'For everyone''s safety, links can''t be shared in rooms.' using errcode = 'P0001'; end if;
  if regexp_replace(p, '[\s().+-]', '', 'g') ~ '[0-9]{8,}' then raise exception 'For everyone''s safety, phone numbers can''t be shared in rooms.' using errcode = 'P0001'; end if;
  if p ~* '\m(whatsapp|telegram|snapchat|signal app|wechat|kik|cash ?app|venmo|paypal|zelle|western union|moneygram|gift ?cards?|bitcoin|crypto|bank account|wire transfer|send (me )?money)\M' then
    raise exception 'For everyone''s safety, rooms can''t be used to move to other apps or to ask for money.' using errcode = 'P0001'; end if;
end $$;

create or replace function public.dw_message_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform dw_screen(new.body);
  if (select count(*) from dw_room_messages where user_id = new.user_id and created_at > now() - interval '1 minute') >= 15 then
    raise exception 'You''re sending messages very quickly. Please wait a moment.' using errcode = 'P0001';
  end if;
  if exists (select 1 from dw_rooms where id = new.room_id and ended) then raise exception 'This room has ended.' using errcode = 'P0001'; end if;
  new.removed := false; new.created_at := now();
  return new;
end $$;
drop trigger if exists dw_message_guard on public.dw_room_messages;
create trigger dw_message_guard before insert on public.dw_room_messages for each row execute function public.dw_message_guard();

create or replace function public.dw_people_touch() returns trigger language plpgsql set search_path = public as $$
begin
  perform dw_screen(new.name); if new.bio is not null then perform dw_screen(new.bio); end if;
  new.updated_at := now(); return new;
end $$;
drop trigger if exists dw_people_touch on public.dw_people;
create trigger dw_people_touch before insert or update on public.dw_people for each row execute function public.dw_people_touch();

-- ── row-level security ──
alter table public.dw_people enable row level security;
alter table public.dw_rooms enable row level security;
alter table public.dw_room_members enable row level security;
alter table public.dw_room_bans enable row level security;
alter table public.dw_room_messages enable row level security;
alter table public.dw_prayers enable row level security;
alter table public.dw_prayer_owners enable row level security;
alter table public.dw_prayed enable row level security;
alter table public.dw_reports enable row level security;

drop policy if exists "own or roommates" on public.dw_people;
create policy "own or roommates" on public.dw_people for select to authenticated using (user_id = (select auth.uid()) or dw_shares_room(user_id));
drop policy if exists "write own" on public.dw_people;
create policy "write own" on public.dw_people for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "update own" on public.dw_people;
create policy "update own" on public.dw_people for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "delete own" on public.dw_people;
create policy "delete own" on public.dw_people for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "members read" on public.dw_rooms;
create policy "members read" on public.dw_rooms for select to authenticated using (dw_is_member(id));
drop policy if exists "members read" on public.dw_room_members;
create policy "members read" on public.dw_room_members for select to authenticated using (dw_is_member(room_id));

drop policy if exists "members read" on public.dw_room_messages;
create policy "members read" on public.dw_room_messages for select to authenticated using (dw_is_member(room_id));
drop policy if exists "members write" on public.dw_room_messages;
create policy "members write" on public.dw_room_messages for insert to authenticated with check (user_id = (select auth.uid()) and dw_is_member(room_id));

drop policy if exists "members read" on public.dw_prayers;
create policy "members read" on public.dw_prayers for select to authenticated using (dw_is_member(room_id) and not removed and expires_at > now());

drop policy if exists "members read" on public.dw_prayed;
create policy "members read" on public.dw_prayed for select to authenticated using (dw_is_member(room_id));
drop policy if exists "pray" on public.dw_prayed;
create policy "pray" on public.dw_prayed for insert to authenticated
  with check (user_id = (select auth.uid()) and dw_is_member(room_id) and exists (select 1 from dw_prayers p where p.id = prayer_id and p.room_id = dw_prayed.room_id));
drop policy if exists "unpray" on public.dw_prayed;
create policy "unpray" on public.dw_prayed for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "send" on public.dw_reports;
create policy "send" on public.dw_reports for insert to authenticated with check (reporter = (select auth.uid()));

revoke all on public.dw_rooms, public.dw_room_members, public.dw_room_bans, public.dw_prayers, public.dw_prayer_owners from anon;
revoke insert, update, delete on public.dw_rooms, public.dw_room_members, public.dw_room_bans, public.dw_prayers, public.dw_prayer_owners from authenticated;
revoke update, delete on public.dw_room_messages from authenticated;
revoke all on public.dw_people, public.dw_room_messages, public.dw_prayed, public.dw_reports from anon;

-- ── what people do in rooms ──
create or replace function public.dw_new_code() returns text language plpgsql volatile set search_path = public as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text; begin
  loop
    c := ''; for i in 1..8 loop c := c || substr(a, 1 + floor(random() * length(a))::int, 1); end loop;
    exit when not exists (select 1 from dw_rooms where code = c);
  end loop; return c;
end $$;

create or replace function public.dw_create_room(p_name text, p_kind text, p_starts timestamptz default null)
returns public.dw_rooms language plpgsql security definer set search_path = public as $$
declare r dw_rooms; me uuid := auth.uid(); begin
  if me is null then raise exception 'Sign in to create a room.' using errcode = 'P0001'; end if;
  if not exists (select 1 from dw_people where user_id = me) then raise exception 'Set up your profile first.' using errcode = 'P0001'; end if;
  perform dw_screen(p_name);
  if (select count(*) from dw_rooms where host = me and not ended) >= 20 then raise exception 'You''re hosting 20 rooms already. End one to start another.' using errcode = 'P0001'; end if;
  insert into dw_rooms (code, name, kind, host, starts_at) values (dw_new_code(), btrim(p_name), p_kind, me, p_starts) returning * into r;
  insert into dw_room_members (room_id, user_id, role) values (r.id, me, 'host');
  return r;
end $$;

-- what someone sees before joining: the room's name, kind, host and size (never its members)
create or replace function public.dw_room_preview(p_code text)
returns table (id uuid, name text, kind text, host_name text, members int, starts_at timestamptz, locked boolean, ended boolean, joined boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.kind, (select p.name from dw_people p where p.user_id = r.host),
    (select count(*)::int from dw_room_members m where m.room_id = r.id), r.starts_at, r.locked, r.ended,
    exists (select 1 from dw_room_members m where m.room_id = r.id and m.user_id = auth.uid())
  from dw_rooms r where r.code = upper(btrim(p_code)) and auth.uid() is not null;
$$;

create or replace function public.dw_join_room(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare r dw_rooms; me uuid := auth.uid(); begin
  if me is null then raise exception 'Sign in to join a room.' using errcode = 'P0001'; end if;
  if not exists (select 1 from dw_people where user_id = me) then raise exception 'Set up your profile first.' using errcode = 'P0001'; end if;
  select * into r from dw_rooms where code = upper(btrim(p_code));
  if r.id is null then raise exception 'No room has that code. Check it and try again.' using errcode = 'P0001'; end if;
  if exists (select 1 from dw_room_members where room_id = r.id and user_id = me) then return r.id; end if;
  if r.ended then raise exception 'This room has ended.' using errcode = 'P0001'; end if;
  if exists (select 1 from dw_room_bans where room_id = r.id and user_id = me) then raise exception 'You can''t join this room.' using errcode = 'P0001'; end if;
  if r.locked then raise exception 'The host has locked this room.' using errcode = 'P0001'; end if;
  if (select count(*) from dw_room_members where room_id = r.id) >= 50 then raise exception 'This room is full (50 people).' using errcode = 'P0001'; end if;
  insert into dw_room_members (room_id, user_id) values (r.id, me);
  return r.id;
end $$;

-- leaving: a host who leaves hands the room to the longest-standing member, or ends it if no one is left
create or replace function public.dw_leave_room(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nxt uuid; begin
  if dw_is_host(p_room) then
    select user_id into nxt from dw_room_members where room_id = p_room and user_id <> me order by joined_at limit 1;
    if nxt is null then update dw_rooms set ended = true where id = p_room;
    else update dw_room_members set role = 'host' where room_id = p_room and user_id = nxt; update dw_rooms set host = nxt where id = p_room; end if;
  end if;
  delete from dw_room_members where room_id = p_room and user_id = me;
end $$;

create or replace function public.dw_remove_member(p_room uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not dw_is_host(p_room) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  if p_user = auth.uid() then raise exception 'Use Leave to leave the room.' using errcode = 'P0001'; end if;
  delete from dw_room_members where room_id = p_room and user_id = p_user;
  insert into dw_room_bans (room_id, user_id) values (p_room, p_user) on conflict do nothing;
end $$;

create or replace function public.dw_set_room(p_room uuid, p_passage text default null, p_locked boolean default null, p_ended boolean default null, p_name text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not dw_is_host(p_room) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  if p_name is not null then perform dw_screen(p_name); end if;
  update dw_rooms set passage = coalesce(p_passage, passage), locked = coalesce(p_locked, locked),
    ended = coalesce(p_ended, ended), name = coalesce(btrim(p_name), name) where id = p_room;
end $$;

create or replace function public.dw_remove_message(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare m dw_room_messages; begin
  select * into m from dw_room_messages where id = p_id;
  if m.id is null then return; end if;
  if m.user_id <> auth.uid() and not dw_is_host(m.room_id) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  update dw_room_messages set removed = true, body = '·' where id = p_id;
end $$;

create or replace function public.dw_add_prayer(p_room uuid, p_body text, p_anon boolean default false) returns bigint
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pid bigint; begin
  if not dw_is_member(p_room) then raise exception 'Join the room first.' using errcode = 'P0001'; end if;
  if exists (select 1 from dw_rooms where id = p_room and ended) then raise exception 'This room has ended.' using errcode = 'P0001'; end if;
  perform dw_screen(p_body);
  if (select count(*) from dw_prayer_owners o join dw_prayers p on p.id = o.prayer_id where o.user_id = me and p.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'You''ve shared many requests this hour. Please wait a little.' using errcode = 'P0001'; end if;
  insert into dw_prayers (room_id, author, body) values (p_room, case when p_anon then null else me end, btrim(p_body)) returning id into pid;
  insert into dw_prayer_owners (prayer_id, user_id) values (pid, me);
  return pid;
end $$;

create or replace function public.dw_remove_prayer(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare p dw_prayers; begin
  select * into p from dw_prayers where id = p_id;
  if p.id is null then return; end if;
  if not exists (select 1 from dw_prayer_owners where prayer_id = p_id and user_id = auth.uid()) and not dw_is_host(p.room_id) then
    raise exception 'Only the host or the person who shared it can remove it.' using errcode = 'P0001'; end if;
  update dw_prayers set removed = true, body = '···' where id = p_id;
end $$;

-- which of the prayer requests in a room are mine (anonymous ones included), so I can remove them
create or replace function public.dw_my_prayers(p_room uuid) returns setof bigint
language sql stable security definer set search_path = public as $$
  select o.prayer_id from dw_prayer_owners o join dw_prayers p on p.id = o.prayer_id where o.user_id = auth.uid() and p.room_id = p_room;
$$;

revoke all on function public.dw_create_room(text, text, timestamptz), public.dw_room_preview(text), public.dw_join_room(text), public.dw_leave_room(uuid),
  public.dw_remove_member(uuid, uuid), public.dw_set_room(uuid, text, boolean, boolean, text), public.dw_remove_message(bigint),
  public.dw_add_prayer(uuid, text, boolean), public.dw_remove_prayer(bigint), public.dw_my_prayers(uuid) from public, anon;
grant execute on function public.dw_create_room(text, text, timestamptz), public.dw_room_preview(text), public.dw_join_room(text), public.dw_leave_room(uuid),
  public.dw_remove_member(uuid, uuid), public.dw_set_room(uuid, text, boolean, boolean, text), public.dw_remove_message(bigint),
  public.dw_add_prayer(uuid, text, boolean), public.dw_remove_prayer(bigint), public.dw_my_prayers(uuid) to authenticated;
revoke all on function public.dw_new_code(), public.dw_message_guard(), public.dw_is_member(uuid), public.dw_is_host(uuid), public.dw_shares_room(uuid) from public, anon;
grant execute on function public.dw_is_member(uuid), public.dw_is_host(uuid), public.dw_shares_room(uuid) to authenticated;

-- live updates for the room screens
do $$ begin
  begin alter publication supabase_realtime add table public.dw_rooms; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.dw_room_members; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.dw_room_messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.dw_prayers; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.dw_prayed; exception when duplicate_object then null; end;
end $$;

-- Rooms: the host can mute a member (they can still read and pray, but not post or share requests).
alter table public.dw_room_members add column if not exists muted boolean not null default false;

create or replace function public.dw_is_muted(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select muted from dw_room_members where room_id = p_room and user_id = auth.uid()), false)
$$;
revoke all on function public.dw_is_muted(uuid) from public, anon;
grant execute on function public.dw_is_muted(uuid) to authenticated;

create or replace function public.dw_mute_member(p_room uuid, p_user uuid, p_muted boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not dw_is_host(p_room) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  if p_user = auth.uid() then raise exception 'You can''t mute yourself.' using errcode = 'P0001'; end if;
  update dw_room_members set muted = p_muted where room_id = p_room and user_id = p_user;
end $$;
revoke all on function public.dw_mute_member(uuid, uuid, boolean) from public, anon;
grant execute on function public.dw_mute_member(uuid, uuid, boolean) to authenticated;

create or replace function public.dw_message_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform dw_screen(new.body);
  if exists (select 1 from dw_room_members where room_id = new.room_id and user_id = new.user_id and muted) then
    raise exception 'The host has muted you in this room.' using errcode = 'P0001';
  end if;
  if (select count(*) from dw_room_messages where user_id = new.user_id and created_at > now() - interval '1 minute') >= 15 then
    raise exception 'You''re sending messages very quickly. Please wait a moment.' using errcode = 'P0001';
  end if;
  if exists (select 1 from dw_rooms where id = new.room_id and ended) then raise exception 'This room has ended.' using errcode = 'P0001'; end if;
  new.removed := false; new.created_at := now();
  return new;
end $$;

create or replace function public.dw_add_prayer(p_room uuid, p_body text, p_anon boolean default false) returns bigint
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pid bigint; begin
  if not dw_is_member(p_room) then raise exception 'Join the room first.' using errcode = 'P0001'; end if;
  if dw_is_muted(p_room) then raise exception 'The host has muted you in this room.' using errcode = 'P0001'; end if;
  if exists (select 1 from dw_rooms where id = p_room and ended) then raise exception 'This room has ended.' using errcode = 'P0001'; end if;
  perform dw_screen(p_body);
  if (select count(*) from dw_prayer_owners o join dw_prayers p on p.id = o.prayer_id where o.user_id = me and p.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'You''ve shared many requests this hour. Please wait a little.' using errcode = 'P0001'; end if;
  insert into dw_prayers (room_id, author, body) values (p_room, case when p_anon then null else me end, btrim(p_body)) returning id into pid;
  insert into dw_prayer_owners (prayer_id, user_id) values (pid, me);
  return pid;
end $$;
revoke execute on function public.dw_message_guard() from authenticated;

-- Rooms as places to walk around in: a character for each person, a style for each room,
-- and private live channels (positions, who is here) that only members can join.
alter table public.dw_people add column if not exists look jsonb
  check (look is null or (jsonb_typeof(look) = 'object' and length(look::text) < 400));
alter table public.dw_rooms add column if not exists style text not null default 'chapel'
  check (style in ('chapel', 'garden', 'house'));

drop function if exists public.dw_create_room(text, text, timestamptz);
create or replace function public.dw_create_room(p_name text, p_kind text, p_starts timestamptz default null, p_style text default 'chapel')
returns public.dw_rooms language plpgsql security definer set search_path = public as $$
declare r dw_rooms; me uuid := auth.uid(); begin
  if me is null then raise exception 'Sign in to create a room.' using errcode = 'P0001'; end if;
  if not exists (select 1 from dw_people where user_id = me) then raise exception 'Set up your profile first.' using errcode = 'P0001'; end if;
  perform dw_screen(p_name);
  if (select count(*) from dw_rooms where host = me and not ended) >= 20 then raise exception 'You''re hosting 20 rooms already. End one to start another.' using errcode = 'P0001'; end if;
  insert into dw_rooms (code, name, kind, host, starts_at, style) values (dw_new_code(), btrim(p_name), p_kind, me, p_starts, coalesce(p_style, 'chapel')) returning * into r;
  insert into dw_room_members (room_id, user_id, role) values (r.id, me, 'host');
  return r;
end $$;

drop function if exists public.dw_set_room(uuid, text, boolean, boolean, text);
create or replace function public.dw_set_room(p_room uuid, p_passage text default null, p_locked boolean default null, p_ended boolean default null, p_name text default null, p_style text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not dw_is_host(p_room) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  if p_name is not null then perform dw_screen(p_name); end if;
  update dw_rooms set passage = coalesce(p_passage, passage), locked = coalesce(p_locked, locked),
    ended = coalesce(p_ended, ended), name = coalesce(btrim(p_name), name), style = coalesce(p_style, style) where id = p_room;
end $$;

revoke all on function public.dw_create_room(text, text, timestamptz, text), public.dw_set_room(uuid, text, boolean, boolean, text, text) from public, anon;
grant execute on function public.dw_create_room(text, text, timestamptz, text), public.dw_set_room(uuid, text, boolean, boolean, text, text) to authenticated;

-- private live channels "room:<id>" and "world:<id>": members only
create or replace function public.dw_topic_member(p_topic text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare rid uuid; begin
  if p_topic !~ '^(room|world):[0-9a-f-]{36}$' then return false; end if;
  rid := split_part(p_topic, ':', 2)::uuid;
  return dw_is_member(rid);
end $$;
revoke all on function public.dw_topic_member(text) from public, anon;
grant execute on function public.dw_topic_member(text) to authenticated;

drop policy if exists "room members listen" on realtime.messages;
create policy "room members listen" on realtime.messages for select to authenticated
  using (public.dw_topic_member((select realtime.topic())));
drop policy if exists "room members send" on realtime.messages;
create policy "room members send" on realtime.messages for insert to authenticated
  with check (public.dw_topic_member((select realtime.topic())));

-- Voice in rooms: people talk to each other directly (peer to peer). The private live channel "voice:<room id>"
-- carries only who is in voice (mic on or off, hand raised) and the connection setup; members only, like the others.
create or replace function public.dw_topic_member(p_topic text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare rid uuid; begin
  if p_topic !~ '^(room|world|voice):[0-9a-f-]{36}$' then return false; end if;
  rid := split_part(p_topic, ':', 2)::uuid;
  return dw_is_member(rid);
end $$;
revoke all on function public.dw_topic_member(text) from public, anon;
grant execute on function public.dw_topic_member(text) to authenticated;

-- ── Phone notifications: rooms tell their members when they are about to start, or when the host starts them ──
-- The database decides who gets what and when; the app's /api/push route sends it (web push, VAPID).
-- The route's address and a shared secret are kept in Supabase Vault (dw_push_url, dw_push_secret), never here.
create extension if not exists pg_net schema extensions;
create extension if not exists pg_cron;

create table if not exists public.dw_push_subs (
  endpoint text primary key check (endpoint ~ '^https://' and char_length(endpoint) < 1000),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) < 200),
  auth text not null check (char_length(auth) < 100),
  created_at timestamptz not null default now()
);
create index if not exists dw_push_subs_user_idx on public.dw_push_subs (user_id);
alter table public.dw_push_subs enable row level security;

-- when someone last sent themselves a test notification (at most once a minute)
create table if not exists public.dw_push_tests (
  user_id uuid primary key references auth.users (id) on delete cascade,
  last_test timestamptz not null default now()
);
alter table public.dw_push_tests enable row level security;

create or replace function public.dw_save_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); begin
  if me is null then raise exception 'Sign in to turn on notifications.' using errcode = 'P0001'; end if;
  insert into dw_push_subs (endpoint, user_id, p256dh, auth) values (p_endpoint, me, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = me, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from dw_push_subs where user_id = me and endpoint not in (select endpoint from dw_push_subs where user_id = me order by created_at desc limit 10);
end $$;

create or replace function public.dw_drop_push(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from dw_push_subs where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- hands a notification to the app's push route, for every device of these people (not callable by anyone)
create or replace function public.dw_push(p_users uuid[], p_title text, p_body text, p_url text, p_tag text) returns void
language plpgsql security definer set search_path = public as $$
declare subs jsonb; u text; s text; begin
  select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)) into subs from dw_push_subs where user_id = any (p_users);
  if subs is null then return; end if;
  select decrypted_secret into u from vault.decrypted_secrets where name = 'dw_push_url';
  select decrypted_secret into s from vault.decrypted_secrets where name = 'dw_push_secret';
  if u is null or s is null then return; end if;
  perform net.http_post(url := u,
    body := jsonb_build_object('subs', subs, 'title', p_title, 'body', p_body, 'url', p_url, 'tag', p_tag),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', s),
    timeout_milliseconds := 10000);
end $$;

-- the push route reports phones that have gone (uninstalled, notifications off); it proves itself with the secret
create or replace function public.dw_push_gone(p_secret text, p_endpoints text[]) returns void
language plpgsql security definer set search_path = public as $$
declare s text; begin
  select decrypted_secret into s from vault.decrypted_secrets where name = 'dw_push_secret';
  if s is null or p_secret is distinct from s then raise exception 'Not allowed.' using errcode = 'P0001'; end if;
  delete from dw_push_subs where endpoint = any (p_endpoints);
end $$;

-- The keys, made and kept without anyone seeing them: the shared secret is made below; the push route proves it
-- has it, and on its first run stores the VAPID key pair it made. Only the public key is readable.
create or replace function public.dw_push_secret_ok(p_secret text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_secret is not null and p_secret = (select decrypted_secret from vault.decrypted_secrets where name = 'dw_push_secret');
$$;
create or replace function public.dw_push_keys(p_secret text, p_pub text default null, p_priv text default null)
returns table (pub text, priv text) language plpgsql security definer set search_path = public as $$
begin
  if not dw_push_secret_ok(p_secret) then raise exception 'Not allowed.' using errcode = 'P0001'; end if;
  if p_pub is not null and p_priv is not null and not exists (select 1 from vault.secrets where name = 'dw_vapid_private') then
    perform vault.create_secret(p_pub, 'dw_vapid_public', 'Web push public key (VAPID)');
    perform vault.create_secret(p_priv, 'dw_vapid_private', 'Web push private key (VAPID)');
  end if;
  return query select (select decrypted_secret from vault.decrypted_secrets where name = 'dw_vapid_public'),
                      (select decrypted_secret from vault.decrypted_secrets where name = 'dw_vapid_private');
end $$;
create or replace function public.dw_push_public_key() returns text
language sql stable security definer set search_path = public as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'dw_vapid_public';
$$;

-- "Send me a test": to my own phones only, at most once a minute
create or replace function public.dw_push_test() returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int; begin
  if me is null then raise exception 'Sign in first.' using errcode = 'P0001'; end if;
  if (select last_test from dw_push_tests where user_id = me) > now() - interval '1 minute' then
    raise exception 'Please wait a minute before sending another test.' using errcode = 'P0001'; end if;
  insert into dw_push_tests (user_id, last_test) values (me, now()) on conflict (user_id) do update set last_test = now();
  select count(*) into n from dw_push_subs where user_id = me;
  perform dw_push(array[me], 'Notifications are on', 'This is how Dwell will let you know when a room starts.', '/', 'test');
  return n;
end $$;

-- ── rooms tell their members when they start ──
alter table public.dw_rooms add column if not exists start_sent timestamptz;   -- the "starts soon" notice went out
alter table public.dw_rooms add column if not exists last_call timestamptz;    -- the host last said "we're starting"

-- members who turned this room's notifications off (kept apart so other members never see it)
create table if not exists public.dw_room_quiet (
  room_id uuid not null references public.dw_rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (room_id, user_id)
);
alter table public.dw_room_quiet enable row level security;

create or replace function public.dw_room_notify(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from dw_room_quiet where room_id = p_room and user_id = auth.uid());
$$;

create or replace function public.dw_set_room_notify(p_room uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not dw_is_member(p_room) then raise exception 'You are not in this room.' using errcode = 'P0001'; end if;
  if p_on then delete from dw_room_quiet where room_id = p_room and user_id = auth.uid();
  else insert into dw_room_quiet (room_id, user_id) values (p_room, auth.uid()) on conflict do nothing; end if;
end $$;

create or replace function public.dw_set_room_start(p_room uuid, p_starts timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not dw_is_host(p_room) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  if p_starts is not null and p_starts < now() then raise exception 'Choose a time in the future.' using errcode = 'P0001'; end if;
  if p_starts is not null and p_starts > now() + interval '1 year' then raise exception 'Choose a time within the next year.' using errcode = 'P0001'; end if;
  update dw_rooms set starts_at = p_starts, start_sent = null where id = p_room and not ended;
end $$;

create or replace function public.dw_room_audience(p_room uuid, p_except uuid) returns uuid[]
language sql stable security definer set search_path = public as $$
  select array_agg(m.user_id) from dw_room_members m
  where m.room_id = p_room and m.user_id is distinct from p_except
    and not exists (select 1 from dw_room_quiet q where q.room_id = m.room_id and q.user_id = m.user_id);
$$;

create or replace function public.dw_room_call(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r dw_rooms; who text; aud uuid[]; begin
  if not dw_is_host(p_room) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  select * into r from dw_rooms where id = p_room;
  if r.ended then raise exception 'This room has ended.' using errcode = 'P0001'; end if;
  if r.last_call is not null and r.last_call > now() - interval '30 minutes' then
    raise exception 'You let everyone know a little while ago. You can do it again in 30 minutes.' using errcode = 'P0001';
  end if;
  update dw_rooms set last_call = now() where id = p_room;
  select name into who from dw_people where user_id = auth.uid();
  aud := dw_room_audience(p_room, auth.uid());
  if aud is not null then
    perform dw_push(aud, r.name, coalesce(who, 'The host') || ' is starting. ' ||
      case r.kind when 'prayer' then 'Join to pray together.' when 'study' then 'Join to read together.' else 'Join when you can.' end,
      '/#room/' || r.code, 'room-' || r.code);
  end if;
end $$;

-- every 5 minutes: rooms starting in the next 10 minutes
create or replace function public.dw_due_rooms() returns void
language plpgsql security definer set search_path = public as $$
declare who uuid[]; u text; s text; r record; mins int; begin
  -- until the push route has made its keys, ask it to
  if not exists (select 1 from vault.secrets where name = 'dw_vapid_private') then
    select decrypted_secret into u from vault.decrypted_secrets where name = 'dw_push_url';
    select decrypted_secret into s from vault.decrypted_secrets where name = 'dw_push_secret';
    if u is not null and s is not null then
      perform net.http_post(url := u, body := '{"init":true}'::jsonb,
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', s), timeout_milliseconds := 10000);
    end if;
  end if;
  for r in
    update dw_rooms set start_sent = now()
    where not ended and start_sent is null and starts_at > now() and starts_at <= now() + interval '10 minutes'
    returning id, code, name, starts_at
  loop
    mins := greatest(1, ceil(extract(epoch from (r.starts_at - now())) / 60)::int);
    who := dw_room_audience(r.id, null);
    if who is not null then
      perform dw_push(who, r.name, 'Starts in ' || mins || case when mins = 1 then ' minute.' else ' minutes.' end || ' Tap to join.',
        '/#room/' || r.code, 'room-' || r.code);
    end if;
  end loop;
end $$;

-- ── deleting your account: your profile, rooms you host (ended), messages and requests go with it ──
create or replace function public.dw_delete_me() returns void
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); r record; begin
  if me is null then raise exception 'Sign in first.' using errcode = 'P0001'; end if;
  -- hand each room I host to the longest-standing member, or end it
  for r in select id from dw_rooms where host = me loop
    perform dw_leave_room(r.id);
  end loop;
  delete from auth.users where id = me;
end $$;

revoke all on function public.dw_save_push(text, text, text), public.dw_drop_push(text), public.dw_push(uuid[], text, text, text, text),
  public.dw_push_gone(text, text[]), public.dw_push_secret_ok(text), public.dw_push_keys(text, text, text), public.dw_push_public_key(), public.dw_push_test(),
  public.dw_room_notify(uuid), public.dw_set_room_notify(uuid, boolean), public.dw_set_room_start(uuid, timestamptz),
  public.dw_room_audience(uuid, uuid), public.dw_room_call(uuid), public.dw_due_rooms(), public.dw_delete_me() from public, anon, authenticated;
grant execute on function public.dw_save_push(text, text, text), public.dw_drop_push(text), public.dw_push_test(),
  public.dw_room_notify(uuid), public.dw_set_room_notify(uuid, boolean), public.dw_set_room_start(uuid, timestamptz),
  public.dw_room_call(uuid), public.dw_delete_me() to authenticated;
grant execute on function public.dw_push_gone(text, text[]), public.dw_push_keys(text, text, text), public.dw_push_public_key() to anon, authenticated;

select cron.unschedule('dw-rooms') where exists (select 1 from cron.job where jobname = 'dw-rooms');
select cron.schedule('dw-rooms', '*/5 * * * *', 'select public.dw_due_rooms()');

-- the shared secret (made here, never seen); the route's address is set once the site is live:
--   select vault.create_secret('https://<your-domain>/api/push', 'dw_push_url', 'Where notifications are sent from');
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'dw_push_secret', 'Shared secret between the database and /api/push')
  where not exists (select 1 from vault.secrets where name = 'dw_push_secret');
