-- Nudges: reminders with more life in them. Still never free text.
-- hi = thinking of you, pray = let's pray, read = read with me, room = got 5 minutes? (opens a quick room for the two)
-- The answers go back the same way: back = nudged back, prayed = prayed after your nudge, did_read = read what you sent.
alter table public.dw_reminders add column if not exists room_id uuid references public.dw_rooms (id) on delete cascade;
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.dw_reminders'::regclass and contype = 'c' and (pg_get_constraintdef(oid) ~ '\mkind\M') loop
    execute format('alter table public.dw_reminders drop constraint %I', c);
  end loop;
end $$;
alter table public.dw_reminders add constraint dw_reminders_kind_check check (kind in ('hi', 'pray', 'read', 'room', 'back', 'prayed', 'did_read'));
alter table public.dw_reminders add constraint dw_reminders_parts_check check ((kind in ('read', 'did_read')) = (passage is not null) and (kind = 'room') = (room_id is not null));

-- To people I share a private room or community with, each at most once every 3 hours from me, and 50 a day in all.
-- Gives back who it was sent to. Someone who turned them off never sees it (it is kept as already put away),
-- and the sender isn't told, so that turning a person's nudges off can't cause hurt.
create or replace function public.dw_nudge(p_to uuid[], p_kind text, p_passage text default null, p_room uuid default null) returns uuid[]
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); who text; sent uuid[]; heard uuid[]; begin
  if me is null then raise exception 'Sign in first.' using errcode = 'P0001'; end if;
  select name into who from dw_people where user_id = me;
  if who is null then raise exception 'Make your character first.' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_to), 0) not between 1 and 50 then raise exception 'Choose who to nudge.' using errcode = 'P0001'; end if;
  if p_kind is null or p_kind not in ('hi', 'pray', 'read', 'room') then raise exception 'Choose a nudge.' using errcode = 'P0001'; end if;
  if p_kind = 'read' and (p_passage is null or p_passage !~ '^[1-3]?[A-Za-z]{2,12}\.[0-9]{1,3}$') then raise exception 'Choose a chapter, like Psalm 23.' using errcode = 'P0001'; end if;
  if p_kind = 'room' and not exists (select 1 from dw_rooms where id = p_room and host = me and quick and not ended and not is_public and group_id is null) then
    raise exception 'Start a room of your own first.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dw_remind:' || me::text, 0));   -- two taps at once can't both send
  delete from dw_reminders where from_user = me and created_at < now() - interval '30 days';
  if (select count(*) from dw_reminders where from_user = me and created_at > now() - interval '1 day') + cardinality(p_to) > 50 then
    raise exception 'That''s a lot of nudges for one day. Please try again tomorrow.' using errcode = 'P0001'; end if;
  with ok as (
    select distinct t.id, exists (select 1 from dw_reminders_off o where o.user_id = t.id and o.from_user in (me, t.id)) as off from unnest(p_to) as t (id)
    where t.id <> me and dw_knows(t.id)
      and not exists (select 1 from dw_reminders r where r.from_user = me and r.to_user = t.id and r.kind in ('hi', 'pray', 'read', 'room') and r.created_at > now() - interval '3 hours')
  ), put as (
    insert into dw_reminders (from_user, to_user, kind, passage, room_id, done)
    select me, id, p_kind, case when p_kind = 'read' then p_passage end, case when p_kind = 'room' then p_room end, off from ok returning to_user, done
  ) select coalesce(array_agg(to_user), '{}'), coalesce(array_agg(to_user) filter (where not done), '{}') into sent, heard from put;
  if cardinality(heard) > 0 then
    perform dw_push(heard, who, case p_kind when 'hi' then 'Nudged you 👋 Thinking of you' when 'pray' then 'Nudged you 🙏 Let’s pray' when 'read' then 'Nudged you 📖 Read with me' else 'Nudged you ☕ Got 5 minutes?' end, '/#reminder', 'reminder-' || me);
  end if;
  return sent;
end $$;

-- the app from before nudges
create or replace function public.dw_remind(p_to uuid[], p_kind text, p_passage text default null) returns uuid[]
language sql security definer set search_path = public as $$ select dw_nudge(p_to, case when p_kind in ('pray', 'read') then p_kind end, p_passage) $$;

-- who I nudged in the last 3 hours, and when each can be nudged again
create or replace function public.dw_resting() returns table (to_user uuid, until timestamptz)
language sql stable security definer set search_path = public as $$
  select r.to_user, max(r.created_at) + interval '3 hours' from dw_reminders r
  where r.from_user = auth.uid() and r.kind in ('hi', 'pray', 'read', 'room') and r.created_at > now() - interval '3 hours' group by r.to_user;
$$;

-- One answer to each nudge, only when the person taps one: back, prayed, did_read, or join (into the room; gives back its id).
-- Putting a nudge away without answering tells the sender nothing.
create or replace function public.dw_answer(p_ids bigint[], p_how text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); who text; n dw_reminders; room uuid; begin
  select name into who from dw_people where user_id = me;
  if who is null then raise exception 'Make your character first.' using errcode = 'P0001'; end if;
  if p_how is null or p_how not in ('back', 'prayed', 'did_read', 'join') or coalesce(cardinality(p_ids), 0) not between 1 and 50 then raise exception 'Choose an answer.' using errcode = 'P0001'; end if;
  for n in select * from dw_reminders where id = any (p_ids) and to_user = me and not done order by id for update loop
    if (p_how = 'prayed' and n.kind <> 'pray') or (p_how = 'did_read' and n.kind <> 'read') or (p_how = 'join' and n.kind <> 'room') then continue; end if;
    if p_how = 'join' then room := dw_join_room((select code from dw_rooms where id = n.room_id)); end if;
    update dw_reminders set done = true where id = n.id;
    if p_how <> 'join' and dw_knows(n.from_user)
      and not exists (select 1 from dw_reminders_off o where o.user_id = n.from_user and o.from_user in (me, n.from_user))
      and (select count(*) from dw_reminders where from_user = me and created_at > now() - interval '1 day') < 100 then
      insert into dw_reminders (from_user, to_user, kind, passage) values (me, n.from_user, p_how, case when p_how = 'did_read' then n.passage end);
      perform dw_push(array[n.from_user], who, case p_how when 'back' then 'Nudged you back 👋' when 'prayed' then 'Prayed after your nudge 🙏' else 'Read the chapter you sent 📖' end, '/#reminder', 'reminder-' || me);
    end if;
  end loop;
  return room;
end $$;

revoke all on function public.dw_nudge(uuid[], text, text, uuid), public.dw_remind(uuid[], text, text), public.dw_resting(), public.dw_answer(bigint[], text) from public, anon, authenticated;
grant execute on function public.dw_nudge(uuid[], text, text, uuid), public.dw_remind(uuid[], text, text), public.dw_resting(), public.dw_answer(bigint[], text) to authenticated;
