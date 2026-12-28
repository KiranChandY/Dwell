-- Rooms as live conversations: the host, and the people the host brings up, can speak; everyone else listens
-- and can ask to speak (raising a hand is live only, on the voice channel, and is not stored).
-- Every phone plays sound only from the people marked here, so nobody can talk without being let up.
alter table public.dw_room_members add column if not exists speaker boolean not null default false;

create or replace function public.dw_set_speaker(p_room uuid, p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m dw_room_members; begin
  -- the host moves anyone; anyone can step down by themselves
  if not dw_is_host(p_room) and not (p_user = me and p_on is false) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  if p_on is null then raise exception 'Choose speaking or listening.' using errcode = 'P0001'; end if;
  perform 1 from dw_rooms where id = p_room for update;   -- one change at a time, so the limit holds
  if p_on and exists (select 1 from dw_rooms where id = p_room and ended) then raise exception 'This room has ended.' using errcode = 'P0001'; end if;
  select * into m from dw_room_members where room_id = p_room and user_id = p_user;
  if m.user_id is null then raise exception 'They are not in this room.' using errcode = 'P0001'; end if;
  if m.role = 'host' then return; end if;                 -- the host always speaks
  if p_on and m.muted then raise exception 'You muted them in this room. Unmute them first.' using errcode = 'P0001'; end if;
  if p_on and not m.speaker and (select count(*) from dw_room_members where room_id = p_room and (speaker or role = 'host')) >= 8 then
    raise exception 'Eight people can speak at once in a room. Move someone back to listening first.' using errcode = 'P0001'; end if;
  update dw_room_members set speaker = p_on where room_id = p_room and user_id = p_user and speaker is distinct from p_on;
end $$;
revoke all on function public.dw_set_speaker(uuid, uuid, boolean) from public, anon;
grant execute on function public.dw_set_speaker(uuid, uuid, boolean) to authenticated;

-- muting someone also moves them back to listening
create or replace function public.dw_mute_member(p_room uuid, p_user uuid, p_muted boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not dw_is_host(p_room) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  if p_user = auth.uid() then raise exception 'You can''t mute yourself.' using errcode = 'P0001'; end if;
  update dw_room_members set muted = p_muted, speaker = speaker and not p_muted where room_id = p_room and user_id = p_user;
end $$;
revoke all on function public.dw_mute_member(uuid, uuid, boolean) from public, anon;
grant execute on function public.dw_mute_member(uuid, uuid, boolean) to authenticated;
