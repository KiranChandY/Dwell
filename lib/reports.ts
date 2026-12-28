"use client";
/** Reports, for the people who look after Dwell. Who they are, and what they can do, is decided by the database (dw_keepers, dw_report_act). */
import { supabase } from "./supabase";
import type { AvatarKey } from "./rooms";

export type Report = {
  id: number; created_at: string; kind: "room" | "person" | "message" | "prayer"; reason: string; note: string | null; /** the words as they were when reported */ said: string | null;
  reporter_name: string | null; room_name: string | null; room_public: boolean; room_ended: boolean;
  target_name: string | null; target_avatar: AvatarKey | null; target_look: unknown; target_is_me: boolean; anonymous: boolean; in_room: boolean; is_host: boolean; suspended: boolean;
  content_up: boolean; /** how many other people reported the same */ others: number; outcome: Outcome | null; done_at: string | null;
};
export type Outcome = "fine" | "content" | "member" | "room" | "suspended";

const db = () => { if (!supabase) throw new Error("Rooms are not available right now."); return supabase; };
/** how many are waiting, or null when I don't look after Dwell */
export async function openReports(): Promise<number | null> { const { data } = await db().rpc("dw_open_reports"); return (data as number | null) ?? null; }
export async function listReports(done: boolean): Promise<Report[]> { const { data, error } = await db().rpc("dw_reports_list", { p_done: done }); if (error) throw error; return data as Report[]; }
export async function actOn(id: number, what: Outcome | "restore") { const { error } = await db().rpc("dw_report_act", { p_id: id, p_do: what }); if (error) throw error; }
