"use client";
/**
 * Rooms: people meet to pray or study the Bible together, in private or public rooms with a chat, a prayer list,
 * voice, and (for Bible study) a passage the host moves through while everyone follows.
 * Everything is checked by the database (supabase/migrations): who may read a room,
 * who may change it, and the safety screen (no contact details, links or money requests).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { localDay, tend } from "./together";
import { useAccount } from "./account";
import type { Look } from "./avatar";

export const AVATARS = ["dove", "olive", "lamp", "fish", "anchor", "wheat", "mountain", "star", "boat", "vine", "scroll", "sunrise"] as const;
export type AvatarKey = (typeof AVATARS)[number];
export type Person = { user_id: string; name: string; avatar: AvatarKey; bio: string | null; look?: unknown };
export type RoomKind = "prayer" | "study" | "quiet";
export type Who = "all" | "host";
export type Fun = Who | "off";
export type Room = { id: string; code: string; name: string; kind: RoomKind; host: string; starts_at: string | null; passage: string | null; locked: boolean; ended: boolean; created_at: string; /** reactions and Amen together: for everyone, only the host, or nobody */ fun?: Fun; /** who writes in the chat */ chat?: Who; /** listeners may ask to speak */ hands?: boolean; /** in a community: who may open rooms */ opens?: Who; /** anyone on Dwell can find and join it */ is_public?: boolean; about?: string | null; /** a community: lasts, holds people and prayer requests, has no voice or chat of its own */ is_group?: boolean; /** the community this room is in */ group_id?: string | null; /** closes by itself a while after everyone has left */ quick?: boolean };
export type PublicRoom = { id: string; name: string; kind: RoomKind; about: string | null; host: string; host_name: string | null; host_avatar: AvatarKey | null; host_look: unknown; members: number; here: number; starts_at: string | null; joined: boolean; is_group?: boolean };
/** an open room in one of my communities, joined or not */
export type GroupRoom = { id: string; name: string; kind: RoomKind; group_id: string; host: string; locked: boolean; created_at: string; joined: boolean; here: string[] };
export type Member = { room_id: string; user_id: string; role: "host" | "member"; joined_at: string; muted?: boolean; speaker?: boolean };
export type Message = { id: number; room_id: string; user_id: string; body: string; removed: boolean; created_at: string };
export type Prayer = { id: number; room_id: string; author: string | null; body: string; created_at: string };
export type Prayed = { prayer_id: number; user_id: string; room_id: string; created_at: string };
export type Preview = { id: string; name: string; kind: RoomKind; host_name: string | null; members: number; starts_at: string | null; locked: boolean; ended: boolean; joined: boolean; is_group?: boolean; about?: string | null; group_name?: string | null; in_group?: boolean };

export const KINDS: Record<RoomKind, { label: string; sub: string }> = {
  prayer: { label: "Prayer", sub: "Share requests and pray for each other" },
  study: { label: "Bible study", sub: "Read a passage together, verse by verse" },
  quiet: { label: "Quiet time", sub: "Read and reflect together, few words" },
};

const db = () => { if (!supabase) throw new Error("Rooms are not available right now."); return supabase; };
/** the database's own message ("For everyone's safety, …") when it is one of ours; a plain one otherwise */
export function why(e: unknown): string {
  const m = (e as { message?: string })?.message || "";
  return /safety|profile|host|room|sign in|code|join|quickly|request|full|locked|ended|leave|mute|wait|time|future|year|everyone|minutes|remind|choose|character|speak|report|account|look after|invite|line about|communit|nudge|leader/i.test(m) ? m : "Something went wrong. Please try again.";
}
const must = <T,>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };

/* ── my profile ── */
let meCache: { uid: string; p: Person | null } | null = null;
const meSubs = new Set<() => void>();
export function useMe() {
  const acct = useAccount();
  const uid = acct.session?.user.id ?? null;
  const [, force] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => { const f = () => force((n) => n + 1); meSubs.add(f); return () => { meSubs.delete(f); }; }, []);
  useEffect(() => {
    if (!uid || !supabase || meCache?.uid === uid) return;
    setLoading(true);
    supabase.from("dw_people").select("user_id,name,avatar,bio,look").eq("user_id", uid).maybeSingle()
      .then(({ data, error }) => {
        // a failed lookup is not cached, so the next open tries again
        if (!error) meCache = { uid, p: (data as Person) ?? null }; else setFailed(uid);
        meSubs.forEach((f) => f()); setLoading(false);
      }, () => { setFailed(uid); setLoading(false); });
  }, [uid]);
  const me = uid && meCache?.uid === uid ? meCache.p : null;
  return { ready: acct.ready && !loading && (!uid || meCache?.uid === uid || failed === uid), signedIn: !!uid, uid, me };
}
/** the people in my rooms and communities */
export async function peopleNear(uid: string): Promise<Person[]> {
  const no = blocked();
  return (must(await db().from("dw_people").select("user_id,name,avatar,bio,look").neq("user_id", uid).limit(1000)) as Person[]).filter((p) => !no.has(p.user_id));
}
export async function saveMe(p: { name: string; avatar: AvatarKey; bio: string; look: Look }) {
  const uid = (await db().auth.getUser()).data.user?.id;
  if (!uid) throw new Error("Sign in first.");
  const row = { user_id: uid, name: p.name.trim(), avatar: p.avatar, bio: p.bio.trim() || null, look: p.look, age_ok: true };
  const data = must(await db().from("dw_people").upsert(row).select("user_id,name,avatar,bio,look").single());
  meCache = { uid, p: data as Person }; meSubs.forEach((f) => f());
}

/* ── rooms ── */
export async function myRooms(): Promise<Room[]> {
  return must(await db().from("dw_rooms").select("*").order("ended").order("created_at", { ascending: false }).limit(60)) as Room[];
}
/** a quick room: it closes by itself after everyone has left. In a community, or on its own. */
export async function createRoom(name: string, kind: RoomKind, isPublic: boolean, about: string, group: string | null): Promise<Room> {
  return must(await db().rpc("dw_create_room", { p_name: name, p_kind: kind, p_public: isPublic, p_about: (isPublic && about.trim()) || null, p_group: group, p_quick: true })) as Room;
}
export async function createGroup(name: string, isPublic: boolean, about: string): Promise<Room> {
  return must(await db().rpc("dw_create_room", { p_name: name, p_kind: "prayer", p_public: isPublic, p_about: about.trim() || null, p_is_group: true })) as Room;
}
/** the open rooms in my communities, with who is in each now */
export async function groupRooms(): Promise<GroupRoom[]> { return must(await db().rpc("dw_group_rooms")) as GroupRoom[]; }
/** into a room of a community I'm in, no invite needed */
export async function joinInGroup(id: string): Promise<string> { return must(await db().rpc("dw_join_in_group", { p_room: id })) as string; }
export async function endInGroup(id: string) { must(await db().rpc("dw_end_in_group", { p_room: id })); }
/** a room from before becomes a community, keeping its people, requests and link */
export async function makeGroup(id: string) { must(await db().rpc("dw_make_group", { p_room: id })); }
export async function previewRoom(code: string): Promise<Preview | null> {
  const rows = must(await db().rpc("dw_room_preview", { p_code: code })) as Preview[];
  return rows?.[0] ?? null;
}
/** what an invite link is for, before signing in; null if the link no longer works */
export type Card = { name: string; kind: RoomKind; is_group: boolean; host_name: string | null; host_look: unknown; closed: boolean };
export async function inviteCard(code: string): Promise<Card | null> { return (must(await db().rpc("dw_invite_card", { p_code: code })) as Card[])?.[0] ?? null; }
/** prayed today with the day's psalm, by my own calendar */
export async function prayAlone() {
  const { error } = await db().from("dw_alone").insert({ day: localDay() });
  if (error && error.code !== "23505") throw error; // already counted today is fine
  await tend();
}
export async function joinRoom(code: string): Promise<string> { return must(await db().rpc("dw_join_room", { p_code: code })) as string; }
/** public rooms, the ones with people in them first */
export async function publicRooms(kind: RoomKind | "group" | null, search: string): Promise<PublicRoom[]> { return must(await db().rpc("dw_public_rooms", { p_kind: kind, p_search: search.trim() || null })) as PublicRoom[]; }
export async function joinPublic(id: string): Promise<string> { return must(await db().rpc("dw_join_public", { p_room: id })) as string; }
/** counts me among the people in a public room on Discover, for about two minutes; or takes me off */
export function roomHere(id: string, on: boolean) { supabase?.rpc("dw_room_here", { p_room: id, p_on: on }).then(() => {}, () => {}); }
/** who is in each of my rooms right now: room id → people */
export async function hereNow(): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  for (const r of must(await db().rpc("dw_here_now")) as { room_id: string; user_id: string }[]) (out[r.room_id] ??= []).push(r.user_id);
  return out;
}
export async function leaveRoom(id: string) { must(await db().rpc("dw_leave_room", { p_room: id })); }
export async function setRoom(id: string, v: { passage?: string; locked?: boolean; ended?: boolean; name?: string }) {
  must(await db().rpc("dw_set_room", { p_room: id, p_passage: v.passage ?? null, p_locked: v.locked ?? null, p_ended: v.ended ?? null, p_name: v.name ?? null }));
}
/** what the people here may do; only the host, or the leader, can change it */
export async function setRights(id: string, v: { fun?: Fun; chat?: Who; hands?: boolean; opens?: Who }) {
  must(await db().rpc("dw_set_rights", { p_room: id, p_fun: v.fun ?? null, p_chat: v.chat ?? null, p_hands: v.hands ?? null, p_opens: v.opens ?? null }));
}
export async function roomNotify(id: string) { return !!must(await db().rpc("dw_room_notify", { p_room: id })); }
export async function setRoomNotify(id: string, on: boolean) { must(await db().rpc("dw_set_room_notify", { p_room: id, p_on: on })); }
export async function callRoom(id: string) { must(await db().rpc("dw_room_call", { p_room: id })); }
export async function removeMember(room: string, user: string) { must(await db().rpc("dw_remove_member", { p_room: room, p_user: user })); }
export async function muteMember(room: string, user: string, muted: boolean) { must(await db().rpc("dw_mute_member", { p_room: room, p_user: user, p_muted: muted })); }
/** the host lets someone speak, or moves them back to listening; anyone can step down themselves */
export async function setSpeaker(room: string, user: string, on: boolean) { must(await db().rpc("dw_set_speaker", { p_room: room, p_user: user, p_on: on })); }
export async function sendMessage(room: string, body: string) { return must(await db().from("dw_room_messages").insert({ room_id: room, body: body.trim() }).select("*").single()) as Message; }
export async function removeMessage(id: number) { must(await db().rpc("dw_remove_message", { p_id: id })); }
export async function addPrayer(room: string, body: string, anon: boolean) { must(await db().rpc("dw_add_prayer", { p_room: room, p_body: body, p_anon: anon })); }
export async function removePrayer(id: number) { must(await db().rpc("dw_remove_prayer", { p_id: id })); }
export async function setPrayed(p: Prayer, uid: string, on: boolean) {
  if (on) { must(await db().from("dw_prayed").insert({ prayer_id: p.id, room_id: p.room_id })); await tend(); }
  else must(await db().from("dw_prayed").delete().eq("prayer_id", p.id).eq("user_id", uid));
}
export async function report(r: { room: string; target?: string | null; message?: number; prayer?: number; reason: string; note?: string }) {
  must(await db().from("dw_reports").insert({ room_id: r.room, target: r.target ?? null, message_id: r.message ?? null, prayer_id: r.prayer ?? null, reason: r.reason, note: r.note || null }));
}

/* ── people I have blocked: their messages and requests are hidden on this device ── */
const BLOCK_KEY = "dw-blocked";
export function blocked(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(BLOCK_KEY) || "[]")); } catch { return new Set(); } }
export function block(uid: string) { const s = blocked(); s.add(uid); try { localStorage.setItem(BLOCK_KEY, JSON.stringify([...s])); } catch {} }

/**
 * One room, live: the room, its members (with their profiles), the chat, the prayer list and who prayed,
 * and who is here right now. A room in a community shows the community's prayer list, so requests outlast the room. Updates arrive over Supabase Realtime; a missed update is caught on the next refresh.
 */
export function useRoom(id: string | null, uid: string | null) {
  const [room, setRoomState] = useState<Room | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [people, setPeople] = useState<Record<string, Person>>({});
  const [messages, setMessages] = useState<Message[]>([]);
  const [prayers, setPrayers] = useState<Prayer[]>([]);
  const [prayed, setPrayedRows] = useState<Prayed[]>([]);
  const [mine, setMine] = useState<Set<number>>(new Set());
  const [here, setHere] = useState<Set<string>>(new Set());
  const [gone, setGone] = useState(false);   // removed from the room, or the room is no longer visible
  const [group, setGroup] = useState<{ id: string; name: string; host: string } | null>(null); // the community this room is in
  const chan = useRef<RealtimeChannel | null>(null);
  const list = useRef<string | null>(null);     // whose prayer list: the community's, or the room's own

  const loadPeople = useCallback(async (ids: string[]) => {
    if (!ids.length || !supabase) return;
    const { data } = await supabase.from("dw_people").select("user_id,name,avatar,bio,look").in("user_id", ids);
    if (data) setPeople((p) => ({ ...p, ...Object.fromEntries((data as Person[]).map((x) => [x.user_id, x])) }));
  }, []);
  const refresh = useCallback(async () => {
    if (!id || !supabase) return;
    const s = supabase, pid = list.current ?? id;
    const [r, m, msg, pr, pd, my] = await Promise.all([
      s.from("dw_rooms").select("*").eq("id", id).maybeSingle(),
      s.from("dw_room_members").select("*").eq("room_id", id),
      s.from("dw_room_messages").select("*").eq("room_id", id).order("id", { ascending: false }).limit(200),
      s.from("dw_prayers").select("id,room_id,author,body,created_at").eq("room_id", pid).order("id", { ascending: false }).limit(200),
      s.from("dw_prayed").select("prayer_id,user_id,room_id,created_at").eq("room_id", pid).order("created_at", { ascending: false }),
      s.rpc("dw_my_prayers", { p_room: pid }),
    ]);
    if (!r.data) { setGone(true); return; }
    setRoomState(r.data as Room);
    setMembers((m.data as Member[]) ?? []);
    setMessages(((msg.data as Message[]) ?? []).reverse());
    setPrayers((pr.data as Prayer[]) ?? []);
    setPrayedRows((pd.data as Prayed[]) ?? []);
    setMine(new Set(((my.data as number[]) ?? []).map(Number)));
    loadPeople([...new Set([...((m.data as Member[]) ?? []).map((x) => x.user_id), ...((pr.data as Prayer[]) ?? []).flatMap((x) => x.author ?? [])])]);
  }, [id, loadPeople]);

  useEffect(() => {
    if (!id || !uid || !supabase) return;
    setGone(false); setRoomState(null); setMessages([]); setPrayers([]); setMembers([]); setGroup(null); list.current = null;
    const s = supabase;
    let alive = true, off = () => {};
    const start = (pid: string) => {
    list.current = pid; refresh();
    // private: only members can open it, or see who is here. Table changes are filtered by the tables' own row-level security; presence carries only user ids
    const c = s.channel(`room:${id}`, { config: { private: true, presence: { key: uid } } });
    const f = `room_id=eq.${id}`, pf = `room_id=eq.${pid}`;
    c.on("postgres_changes", { event: "*", schema: "public", table: "dw_rooms", filter: `id=eq.${id}` }, (e) => {
      if (e.new && (e.new as Room).id) setRoomState(e.new as Room);
    })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "dw_room_messages", filter: f }, (e) => {
        const m = e.new as Message;
        setMessages((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "dw_room_messages", filter: f }, (e) => {
        const m = e.new as Message; setMessages((l) => l.map((x) => (x.id === m.id ? m : x)));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "dw_prayers", filter: pf }, () => refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "dw_prayed", filter: pf }, async () => {
        const { data } = await s.from("dw_prayed").select("prayer_id,user_id,room_id,created_at").eq("room_id", pid).order("created_at", { ascending: false });
        setPrayedRows((data as Prayed[]) ?? []);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "dw_room_members", filter: f }, async () => {
        const { data } = await s.from("dw_room_members").select("*").eq("room_id", id);
        const list = (data as Member[]) ?? [];
        if (!list.some((x) => x.user_id === uid)) { setGone(true); return; }
        setMembers(list); loadPeople(list.map((x) => x.user_id));
      })
      .on("presence", { event: "sync" }, () => setHere(new Set(Object.keys(c.presenceState()))));
    s.realtime.setAuth().catch(() => {}).then(() => { if (alive) c.subscribe((status) => { if (alive && status === "SUBSCRIBED") c.track({ at: Date.now() }); }); });
    chan.current = c;
    off = () => { s.removeChannel(c); };
    };
    s.from("dw_rooms").select("group_id").eq("id", id).maybeSingle().then(async ({ data }) => {
      const g = (data as { group_id: string | null } | null)?.group_id;
      if (g) { const { data: x } = await s.from("dw_rooms").select("id,name,host").eq("id", g).maybeSingle(); if (alive && x) setGroup(x as { id: string; name: string; host: string }); }
      if (alive) start(g ?? id);
    });
    // a safety net for anything missed while the phone slept
    const t = window.setInterval(refresh, 60000);
    const vis = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", vis);
    return () => { alive = false; window.clearInterval(t); document.removeEventListener("visibilitychange", vis); off(); chan.current = null; };
  }, [id, uid, refresh, loadPeople]);

  return { room, group, members, people, messages, prayers, prayed, mine, here, gone, refresh, setMessages };
}
