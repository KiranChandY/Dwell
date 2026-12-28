"use client";
/**
 * Reminders between people who share a room: to pray, or to read a chapter. Never free text.
 * Who may send, and how often, is decided by the database (supabase/migrations/20261228000000_reminders.sql).
 */
import { supabase } from "./supabase";

export type Reminder = { id: number; from_user: string; kind: "pray" | "read"; passage: string | null; created_at: string };

const db = () => { if (!supabase) throw new Error("Reminders are not available right now."); return supabase; };
const must = <T,>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };

/** reminders for me from the last two days, newest first */
export async function myReminders(): Promise<Reminder[]> {
  return must(await db().from("dw_reminders").select("id,from_user,kind,passage,created_at").eq("done", false)
    .gte("created_at", new Date(Date.now() - 2 * 864e5).toISOString()).order("id", { ascending: false }).limit(50)) as Reminder[];
}
/** the people it went to; anyone left out had one lately, or turned reminders off */
export async function remind(to: string[], kind: Reminder["kind"], passage: string | null): Promise<string[]> {
  return must(await db().rpc("dw_remind", { p_to: to, p_kind: kind, p_passage: kind === "read" ? passage : null })) as string[];
}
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
