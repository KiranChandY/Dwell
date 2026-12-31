"use client";
/**
 * What friends do together: a shared flame, reading a book of the Bible together, and verse cards.
 * Who may do what, and how often, is decided by the database (supabase/migrations/20270107000000_together.sql).
 */
import { supabase } from "./supabase";
import type { Person } from "./rooms";

type Face = Pick<Person, "user_id" | "name" | "avatar"> & { look?: unknown };
export type SharedFlame = { other: string; /** waiting: they haven't answered me · asked: I haven't answered them */ state: "waiting" | "asked" | "lit"; asked_at: string; /** days we both prayed */ days: number; /** the days of the last week each of us prayed */ mine: string[]; theirs: string[] };
export type Reading = { id: string; book: string; chapters: number; joined: boolean; /** chapters I finished */ at: number; made_by: string | null; created_at: string; people: (Face & { joined: boolean; at: number })[] };
export type VerseCard = { id: number; ref: string; style: number; seen: boolean; created_at: string; from: Face };
export type Together = { flames: SharedFlame[]; reads: Reading[]; cards: VerseCard[] };
export const STYLES = 4;

const db = () => { if (!supabase) throw new Error("This isn’t available right now."); return supabase; };
const call = async <T,>(f: string, args: object): Promise<T> => { const { data, error } = await db().rpc(f, args); if (error) throw error; return data as T; };

/** a date where I am, like 2027-01-31 */
export const localDay = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
export const myTogether = () => call<Together>("dw_together", { p_today: localDay() });
/** I prayed today: tells the flames I keep. Praying counts even if this doesn't get through */
export const tend = async () => { try { await call("dw_tend", { p_day: localDay() }); } catch { /* asked again when Today opens */ } };
export const flame = (other: string, what: "ask" | "yes" | "no" | "stop") => call<void>("dw_flame", { p_other: other, p_do: what });
export const startReading = (book: string, to: string[]) => call<string>("dw_read_start", { p_book: book, p_to: to });
export const answerReading = (id: string, yes: boolean) => call<void>("dw_read_answer", { p_read: id, p_yes: yes });
export const finishChapter = (id: string, chapter: number) => call<void>("dw_read_step", { p_read: id, p_chapter: chapter });
export const sendCard = (to: string, ref: string, style: number) => call<void>("dw_card_send", { p_to: to, p_ref: ref, p_style: style });
export const cardDone = (id: number, keep: boolean) => call<void>("dw_card_done", { p_id: id, p_keep: keep });
