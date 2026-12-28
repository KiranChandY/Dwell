"use client";
/**
 * Nudges between friends (people who share a private room or community). Never free text.
 * Who may send, and how often, is decided by the database (supabase/migrations/20270104000000_nudges.sql).
 * The tables and switches still carry their first name, reminders.
 */
import { supabase } from "./supabase";

export type NudgeKind = "hi" | "pray" | "read" | "room";
/** a nudge for me: one someone sent, or their answer to one of mine */
export type Reminder = { id: number; from_user: string; kind: NudgeKind | "back" | "prayed" | "did_read"; passage: string | null; created_at: string };

const db = () => { if (!supabase) throw new Error("Nudges are not available right now."); return supabase; };
const must = <T,>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };

/** nudges for me from the last two days, newest first */
export async function myReminders(): Promise<Reminder[]> {
  return must(await db().from("dw_reminders").select("id,from_user,kind,passage,created_at").eq("done", false)
    .gte("created_at", new Date(Date.now() - 2 * 864e5).toISOString()).order("id", { ascending: false }).limit(50)) as Reminder[];
}
/** the people it was sent to; anyone left out had one lately. Someone who turned nudges off never sees it, and I'm not told */
export async function nudge(to: string[], kind: NudgeKind, passage: string | null, room: string | null): Promise<string[]> {
  return must(await db().rpc("dw_nudge", { p_to: to, p_kind: kind, p_passage: passage, p_room: room })) as string[];
}
/** friends I nudged in the last few hours: when each can be nudged again */
export async function resting(): Promise<Record<string, number>> {
  return Object.fromEntries((must(await db().rpc("dw_resting")) as { to_user: string; until: string }[]).map((r) => [r.to_user, new Date(r.until).getTime()]));
}
/** tells whoever sent it, unlike putting it away; joining gives back the room */
export async function answer(ids: number[], how: "back" | "prayed" | "did_read" | "join"): Promise<string | null> { return must(await db().rpc("dw_answer", { p_ids: ids, p_how: how })) as string | null; }
/** puts nudges away without telling anyone */
export async function finish(ids: number[]) { must(await db().from("dw_reminders").update({ done: true }).in("id", ids)); }

/** whose reminders I turned off; my own id stands for everyone's */
export async function remindersOff(): Promise<Set<string>> {
  return new Set((must(await db().from("dw_reminders_off").select("from_user")) as { from_user: string }[]).map((r) => r.from_user));
}
export async function setReminders(from: string, on: boolean) {
  const t = db().from("dw_reminders_off");
  if (on) { must(await t.delete().eq("from_user", from)); return; }
  const { error } = await t.insert({ from_user: from });
  if (error && error.code !== "23505") throw error; // already off is fine
}
