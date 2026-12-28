-- Who is in each of my rooms right now, for the card on Today. Members of a room can already see each other inside it.
-- Until now only public rooms kept this (to count people on Discover); private rooms do too, for their own members alone.
create or replace function public.dw_room_here(p_room uuid, p_on boolean default true) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_on is false then delete from dw_room_seen where room_id = p_room and user_id = auth.uid(); return; end if;
  if not dw_is_member(p_room) or not exists (select 1 from dw_rooms where id = p_room and not ended) then return; end if;
  insert into dw_room_seen (room_id, user_id) values (p_room, auth.uid()) on conflict (room_id, user_id) do update set at = now();
  -- a private room keeps no record of when people were there (public ones need the last time, to leave quiet rooms off Discover)
  delete from dw_room_seen s using dw_rooms r where s.room_id = p_room and r.id = p_room and not r.is_public and s.at < now() - interval '10 minutes';
end $$;

-- only that they are there, never when they last were
create or replace function public.dw_here_now() returns table (room_id uuid, user_id uuid)
language sql stable security definer set search_path = public as $$
  select s.room_id, s.user_id
  from dw_room_members me
  join dw_rooms r on r.id = me.room_id and not r.ended
  join dw_room_seen s on s.room_id = me.room_id and s.at > now() - interval '150 seconds'
  join dw_room_members m on m.room_id = s.room_id and m.user_id = s.user_id
  where me.user_id = auth.uid();
$$;
revoke all on function public.dw_here_now(), public.dw_room_here(uuid, boolean) from public, anon, authenticated;
grant execute on function public.dw_here_now(), public.dw_room_here(uuid, boolean) to authenticated;
