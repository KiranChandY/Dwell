"use client";
/** Inviting people to a room: its link, or friends already on Dwell. The rules are in the database (dw_invite). */
import { supabase } from "./supabase";
import { getAccount } from "./account";
import { blocked, type Person, type RoomKind } from "./rooms";

export type Invite = { id: number; from_user: string; room_id: string; room_name: string; kind: RoomKind; code: string; created_at: string };

const db = () => { if (!supabase) throw new Error("Rooms are not available right now."); return supabase; };
const must = <T,>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };

/** a room's link carries the key that lets people in, so nobody has to type anything */
export const inviteLink = (key: string) => `${location.origin}/#room/${key}`;
/** the key in a pasted link (or in an invite from before, when people shared the key itself) */
export function keyIn(text: string): string | null {
  const m = /#room\/([A-Za-z0-9]{8})(?![A-Za-z0-9])/.exec(text) ?? /^\s*([A-Za-z0-9]{4}\s?[A-Za-z0-9]{4})\s*$/.exec(text);
  return m ? m[1].replace(/\s/g, "").toUpperCase() : null;
}

export async function myInvites(): Promise<Invite[]> { return must(await db().rpc("dw_my_invites")) as Invite[]; }
export async function invite(room: string, to: string[]): Promise<string[]> { return must(await db().rpc("dw_invite", { p_room: room, p_to: to })) as string[]; }
export async function putAway(room: string) { must(await db().rpc("dw_invite_done", { p_room: room })); }

/** friends (people I share a private room with) who aren't in this room */
export async function friendsOutside(room: string): Promise<Person[]> {
  const s = db(), uid = getAccount().session?.user.id;
  const [rooms, mem, ppl] = await Promise.all([s.from("dw_rooms").select("id,is_public"), s.from("dw_room_members").select("room_id,user_id").limit(1000), s.from("dw_people").select("user_id,name,avatar,bio,look").limit(1000)]);
  const open = new Set((must(rooms) as { id: string; is_public: boolean }[]).filter((r) => r.is_public).map((r) => r.id));
  const rows = must(mem) as { room_id: string; user_id: string }[], here = new Set(rows.filter((m) => m.room_id === room).map((m) => m.user_id)), no = blocked();
  const know = new Set(rows.filter((m) => !open.has(m.room_id)).map((m) => m.user_id));
  return (must(ppl) as Person[]).filter((p) => p.user_id !== uid && know.has(p.user_id) && !here.has(p.user_id) && !no.has(p.user_id)).sort((a, b) => a.name.localeCompare(b.name));
}
