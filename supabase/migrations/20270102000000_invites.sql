-- Inviting friends on Dwell into a room. Friends are people I already share a private room with (dw_knows).
-- An invite is never free text: it says who, and which room. It gives the same way in that the room's link does.
create table if not exists public.dw_invites (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.dw_rooms (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
create index if not exists dw_invites_to_idx on public.dw_invites (to_user, created_at desc);
create index if not exists dw_invites_from_idx on public.dw_invites (from_user, created_at desc);
create index if not exists dw_invites_room_idx on public.dw_invites (room_id);
alter table public.dw_invites enable row level security;
revoke all on public.dw_invites from public, anon, authenticated;

-- Gives back who it went to. Left out, without saying why: people already in the room or removed from it, people who
-- turned my reminders off, and anyone I invited to this room in the last 3 hours.
create or replace function public.dw_invite(p_room uuid, p_to uuid[]) returns uuid[]
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); who text; r dw_rooms; sent uuid[]; begin
  if me is null then raise exception 'Sign in first.' using errcode = 'P0001'; end if;
  select * into r from dw_rooms where id = p_room;
  if r.id is null or not dw_is_member(p_room) then raise exception 'You can only invite people to a room you are in.' using errcode = 'P0001'; end if;
  if r.ended then raise exception 'This room has ended.' using errcode = 'P0001'; end if;
  if r.locked then raise exception 'The room is locked. Unlock it to invite people.' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_to), 0) not between 1 and 50 then raise exception 'Choose who to invite.' using errcode = 'P0001'; end if;
  select name into who from dw_people where user_id = me;
  perform pg_advisory_xact_lock(hashtextextended('dw_invite:' || me::text, 0));   -- two taps at once can't both send
  delete from dw_invites where from_user = me and created_at < now() - interval '7 days';
  if (select count(*) from dw_invites where from_user = me and created_at > now() - interval '1 day') + cardinality(p_to) > 50 then
    raise exception 'That''s a lot of invites for one day. Please wait until tomorrow.' using errcode = 'P0001'; end if;
  with ok as (
    select distinct t.id from unnest(p_to) as t (id)
    where t.id <> me and dw_knows(t.id)
      and not exists (select 1 from dw_room_members m where m.room_id = r.id and m.user_id = t.id)
      and not exists (select 1 from dw_room_bans b where b.room_id = r.id and b.user_id = t.id)
      and not exists (select 1 from dw_reminders_off o where o.user_id = t.id and o.from_user in (me, t.id))
      and not exists (select 1 from dw_invites i where i.room_id = r.id and i.from_user = me and i.to_user = t.id and i.created_at > now() - interval '3 hours')
  ), put as (
    insert into dw_invites (room_id, from_user, to_user) select r.id, me, id from ok returning to_user
  ) select coalesce(array_agg(to_user), '{}') into sent from put;
  if cardinality(sent) > 0 then perform dw_push(sent, coalesce(who, 'A friend'), 'Invited you to ' || r.name, '/#room/' || r.code, 'invite-' || r.id); end if;
  return sent;
end $$;

-- invites waiting for me: one for each room I could still join
create or replace function public.dw_my_invites() returns table (id bigint, from_user uuid, room_id uuid, room_name text, kind text, code text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select distinct on (i.room_id) i.id, i.from_user, i.room_id, r.name, r.kind, r.code, i.created_at
  from dw_invites i join dw_rooms r on r.id = i.room_id and not r.ended and not r.locked
  where i.to_user = auth.uid() and not i.done and i.created_at > now() - interval '7 days'
    and exists (select 1 from dw_room_members m where m.room_id = i.room_id and m.user_id = i.from_user)
    and not exists (select 1 from dw_room_members m where m.room_id = i.room_id and m.user_id = auth.uid())
    and not exists (select 1 from dw_room_bans b where b.room_id = i.room_id and b.user_id = auth.uid())
    and not exists (select 1 from dw_reminders_off o where o.user_id = auth.uid() and o.from_user in (i.from_user, auth.uid()))
  order by i.room_id, i.created_at desc;
$$;

-- "Not now": puts away every invite I have to that room
create or replace function public.dw_invite_done(p_room uuid) returns void
language sql security definer set search_path = public as $$ update dw_invites set done = true where room_id = p_room and to_user = auth.uid(); $$;

revoke all on function public.dw_invite(uuid, uuid[]), public.dw_my_invites(), public.dw_invite_done(uuid) from public, anon, authenticated;
grant execute on function public.dw_invite(uuid, uuid[]), public.dw_my_invites(), public.dw_invite_done(uuid) to authenticated;
