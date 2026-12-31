"use client";
/**
 * What has happened in your rooms lately, added up for the home screens: requests shared, prayers prayed and messages.
 * All of it comes from rows the database already lets members of a room read, and from who is in those rooms right now.
 */
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { myReminders, resting, type Reminder } from "./remind";
import { myInvites, type Invite } from "./invite";
import { openReports } from "./reports";
import { myTogether, type Together } from "./together";
import { blocked, groupRooms, hereNow, myRooms, publicRooms, why, type GroupRoom, type Member, type Person, type Prayer, type PublicRoom, type Room } from "./rooms";

export type Kind = "prayed" | "asked" | "said";
export type Event = { t: number; who: string | null; kind: Kind; room: string };
export const WHAT: Record<Kind, { label: string; did: string; color: string }> = {
  prayed: { label: "Prayed", did: "Prayed", color: "var(--c-pink)" },
  asked: { label: "Requests", did: "Asked for prayer", color: "var(--c-orange)" },
  said: { label: "Messages", did: "Wrote", color: "var(--c-sky)" },
};
export const DAY = 864e5;
export type Lately = { /** null while it can't be reached */ together: Together | null; /** the days I prayed alone with the psalm */ alone: number[]; /** public communities and rooms I'm not in */ found: number; rooms: Room[]; members: Member[]; /** people I share a private room with; those only in public rooms are not listed as friends */ friends: Set<string>; people: Record<string, Person>; prayers: Prayer[]; prayed: Set<number>; /** when I prayed for each request */ prayedAt: Map<number, number>; /** nudges for me, not answered or put away yet */ reminders: Reminder[]; /** friends I nudged lately: when each can be nudged again */ resting: Record<string, number>; /** rooms friends have asked me into */ invites: Invite[]; /** waiting to be read; null unless I look after Dwell */ reports: number | null; /** who is in each room right now; null if that can't be told */ here: Record<string, string[]> | null; /** public rooms I'm not in that have people in them now */ busy: PublicRoom[]; /** open rooms in my communities, joined or not */ live: GroupRoom[]; events: Event[]; /** complete from here on */ since: number };
const CAP = 1000; // the most rows one answer holds

async function load(uid: string): Promise<Lately> {
  const s = supabase!, from = new Date(Date.now() - 56 * DAY).toISOString();
  const [rooms, mem, ppl, req, mineRows, amen, msg, rem, reports, here, busy, inv, live, rest, alone, tog] = await Promise.all([
    myRooms(),
    s.from("dw_room_members").select("room_id,user_id,role,joined_at").limit(CAP),
    s.from("dw_people").select("user_id,name,avatar,bio,look").limit(CAP),
    s.from("dw_prayers").select("id,room_id,author,body,created_at").order("id", { ascending: false }).limit(CAP),
    s.from("dw_prayed").select("prayer_id,user_id,room_id,created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(CAP),
    s.from("dw_prayed").select("prayer_id,user_id,room_id,created_at").neq("user_id", uid).gte("created_at", from).order("created_at", { ascending: false }).limit(CAP),
    s.from("dw_room_messages").select("user_id,room_id,created_at").eq("removed", false).gte("created_at", from).order("created_at", { ascending: false }).limit(CAP),
    myReminders().catch(() => []), // the rest of the page works without these
    openReports().catch(() => null),
    hereNow().catch(() => null),
    publics().catch(() => []),
    myInvites().catch(() => []),
    groupRooms().catch(() => []),
    resting().catch(() => ({})),
    s.from("dw_alone").select("day").order("day", { ascending: false }).limit(CAP),
    myTogether().catch(() => null),
  ]);
  for (const r of [mem, ppl, req, mineRows, amen, msg]) if (r.error) throw r.error;
  const no = blocked(), at = (x: { created_at: string }) => new Date(x.created_at).getTime();
  const prayers = ((req.data ?? []) as Prayer[]).filter((p) => !p.author || !no.has(p.author));
  const mine = (mineRows.data ?? []) as { prayer_id: number; user_id: string; room_id: string; created_at: string }[];
  const events: Event[] = [
    ...prayers.map((p) => ({ t: at(p), who: p.author, kind: "asked" as const, room: p.room_id })),
    ...[...mine, ...((amen.data ?? []) as typeof mine)].map((p) => ({ t: at(p), who: p.user_id, kind: "prayed" as const, room: p.room_id })),
    ...((msg.data ?? []) as { user_id: string; room_id: string; created_at: string }[]).map((m) => ({ t: at(m), who: m.user_id, kind: "said" as const, room: m.room_id })),
  ].filter((e) => !e.who || !no.has(e.who)).sort((a, b) => b.t - a.t);
  const cut = [prayers, mine, amen.data ?? [], msg.data ?? []].filter((r) => r.length >= CAP).map((r) => at(r[r.length - 1] as { created_at: string }));
  const open = new Set(rooms.filter((r) => r.is_public).map((r) => r.id)), members = (mem.data ?? []) as Member[];
  return {
    rooms, members, friends: new Set(members.filter((m) => m.user_id !== uid && !open.has(m.room_id)).map((m) => m.user_id)), prayers, events, since: Math.max(Date.now() - 56 * DAY, ...cut),
    people: Object.fromEntries(((ppl.data ?? []) as Person[]).filter((p) => !no.has(p.user_id)).map((p) => [p.user_id, p])),
    reports, here, busy: busyIn(busy), found: busy.filter((r) => !r.joined).length, alone: ((alone.data ?? []) as { day: string }[]).map((x) => dayOf(new Date(`${x.day}T12:00`).getTime())), live, invites: inv.filter((i) => !no.has(i.from_user)), reminders: rem.filter((r) => !no.has(r.from_user)),
    together: tog?.flames ? { flames: tog.flames.filter((f) => !no.has(f.other)), reads: tog.reads.map((r) => ({ ...r, people: r.people.filter((p) => !no.has(p.user_id)) })).filter((r) => r.joined || !r.made_by || !no.has(r.made_by)), cards: tog.cards.filter((c) => !no.has(c.from.user_id)) } : null,
    resting: rest, prayed: new Set(mine.map((p) => p.prayer_id)), prayedAt: new Map(mine.map((p) => [p.prayer_id, at(p)])),
  };
}
const publics = () => publicRooms(null, "").then((l) => { const no = blocked(); return l.filter((r) => !no.has(r.host)); });
const busyIn = (l: PublicRoom[]) => l.filter((r) => r.here > 0 && !r.joined);
const busyRooms = () => publics().then(busyIn);
/** asked for as soon as we know who is signed in, so the first page isn't left waiting for it */
let early: { uid: string; p: Promise<Lately> } | null = null;
export function loadEarly(uid: string) { if (last?.uid === uid || early?.uid === uid || !supabase) return; const p = load(uid); p.catch(() => {}); early = { uid, p }; }
const take = (uid: string) => { const p = early?.uid === uid ? early.p : load(uid); early = null; return p; };
let last: { uid: string; d: Lately } | null = null; // shown at once when you come back from a room, then brought up to date
export function useLately(uid: string) {
  const [d, set] = useState<Lately | null>(last?.uid === uid ? last.d : null);
  const [err, setErr] = useState("");
  const refresh = useCallback(() => take(uid).then((x) => { last = { uid, d: x }; set(x); setErr(""); }, (e) => setErr(why(e))), [uid]);
  useEffect(() => {
    refresh();
    const f = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", f); window.addEventListener("hashchange", f); // a tapped notification changes the address
    // people come and go: ask again while the page is showing
    let on = true;
    const t = window.setInterval(() => { if (document.visibilityState === "visible") Promise.all([hereNow().catch(() => null), busyRooms().catch(() => null), groupRooms().catch(() => null)]).then(([here, busy, live]) => { if (on) set((x) => x && { ...x, here, busy: busy ?? x.busy, live: live ?? x.live }); }); }, 20000);
    return () => { on = false; window.clearInterval(t); document.removeEventListener("visibilitychange", f); window.removeEventListener("hashchange", f); };
  }, [refresh]);
  return { d, err, refresh };
}

/* ── days ── */
export const dayOf = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const addDays = (t: number, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return dayOf(d.getTime()); };
/** the Monday of the week a time is in */
export const weekOf = (t: number) => addDays(t, -((new Date(t).getDay() + 6) % 7));
/** days in a row you prayed, for someone or with the day's psalm: now (today still counts as open), and the longest */
export function streak(d: Lately, uid: string) {
  const days = new Set([...d.alone, ...d.events.filter((e) => e.kind === "prayed" && e.who === uid).map((e) => dayOf(e.t))]);
  const today = dayOf(Date.now());
  let now = 0; for (let t = days.has(today) ? today : addDays(today, -1); days.has(t); t = addDays(t, -1)) now++;
  let best = 0; for (const t of days) if (!days.has(addDays(t, -1))) { let n = 1; for (let k = addDays(t, 1); days.has(k); k = addDays(k, 1)) n++; best = Math.max(best, n); }
  return { now, best, days };
}
export const ago = (t: number) => { const m = Math.floor((Date.now() - t) / 6e4); return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago`; };
export const span = (ms: number) => { const m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? `${d}d ${h % 24}h` : h ? `${h}h ${m % 60}m` : `${m}m`; };
