-- Who can do what. The host of a room, and the leader of a community, choose; the database keeps to it.
-- Room: fun (reactions and Amen together), who writes in the chat, and whether listeners may ask to speak.
-- Community: who may open rooms, and whether there is fun in it at all. Everything starts open, as it was.

alter table public.dw_rooms add column if not exists fun text not null default 'all';
alter table public.dw_rooms add column if not exists chat text not null default 'all';
alter table public.dw_rooms add column if not exists hands boolean not null default true;
alter table public.dw_rooms add column if not exists opens text not null default 'all';
alter table public.dw_rooms drop constraint if exists dw_rooms_rights_check;
alter table public.dw_rooms add constraint dw_rooms_rights_check check (fun in ('all', 'host', 'off') and chat in ('all', 'host') and opens in ('all', 'host'));

create or replace function public.dw_set_rights(p_room uuid, p_fun text default null, p_chat text default null, p_hands boolean default null, p_opens text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r dw_rooms; f text; begin
  if auth.uid() is null or not dw_is_host(p_room) then raise exception 'Only the host can do that.' using errcode = 'P0001'; end if;
  if p_fun not in ('all', 'host', 'off') or p_chat not in ('all', 'host') or p_opens not in ('all', 'host') then raise exception 'Choose one of the options.' using errcode = 'P0001'; end if;
  select * into r from dw_rooms where id = p_room;
  -- the community first, then its rooms, so a room can't slip past the leader's choice
  if r.group_id is not null and p_fun <> 'off' then
    select fun into f from dw_rooms where id = r.group_id for share;
    if f = 'off' then raise exception 'The leader has turned fun off in this community.' using errcode = 'P0001'; end if;
  end if;
  update dw_rooms set fun = coalesce(p_fun, fun), chat = coalesce(p_chat, chat), hands = coalesce(p_hands, hands), opens = coalesce(p_opens, opens) where id = p_room and not ended;
  if not found then raise exception 'This room has ended.' using errcode = 'P0001'; end if;
  if r.is_group and p_fun = 'off' then update dw_rooms set fun = 'off' where group_id = p_room and not ended; end if;
end $$;
revoke all on function public.dw_set_rights(uuid, text, text, boolean, text) from public, anon;
grant execute on function public.dw_set_rights(uuid, text, text, boolean, text) to authenticated;

-- a room opened in a community keeps to the leader's choices
create or replace function public.dw_room_rights() returns trigger language plpgsql security definer set search_path = public as $$
declare g dw_rooms; begin
  select * into g from dw_rooms where id = new.group_id;
  if g.opens = 'host' and g.host is distinct from new.host then raise exception 'Only the leader can start rooms in this community.' using errcode = 'P0001'; end if;
  if g.fun = 'off' then new.fun := 'off'; end if;
  return new;
end $$;
revoke all on function public.dw_room_rights() from public, anon, authenticated;
drop trigger if exists dw_room_rights on public.dw_rooms;
create trigger dw_room_rights before insert on public.dw_rooms for each row when (new.group_id is not null) execute function public.dw_room_rights();

-- a chat only the host writes in
create or replace function public.dw_chat_rights() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from dw_rooms where id = new.room_id and chat = 'host' and host is distinct from new.user_id) then
    raise exception 'Only the host can write in this room''s chat.' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function public.dw_chat_rights() from public, anon, authenticated;
drop trigger if exists dw_chat_rights on public.dw_room_messages;
create trigger dw_chat_rights before insert on public.dw_room_messages for each row execute function public.dw_chat_rights();
