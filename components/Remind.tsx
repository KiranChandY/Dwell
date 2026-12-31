"use client";
/** The chapter a nudge opens, and the switches for nudges. Sending them is in Nudge.tsx. */
import { Wait } from "./Wait";
import { useEffect, useState, type ReactNode } from "react";
import { Sheet } from "./Rooms";
import { Check, HandsPraying } from "./icons";
import { why } from "@/lib/rooms";
import { remindersOff, setReminders } from "@/lib/remind";
import { getPassage, type Translation, type Verse } from "@/lib/passage";
import { refLabel } from "@/lib/refs.mjs";

export const chapterName = (ref: string) => { try { return refLabel(ref).replace(/^Psalms /, "Psalm "); } catch { return ref; } };
/** a psalm for the day, to save choosing: short ones, one for each day of the month */
const EASY = [1, 8, 13, 15, 16, 19, 20, 23, 24, 42, 43, 46, 61, 62, 67, 93, 95, 98, 100, 113, 117, 121, 122, 123, 125, 126, 127, 128, 130, 131, 133];
export const psalmRef = () => `Ps.${EASY[new Date().getDate() - 1]}`;
export const psalm = () => chapterName(psalmRef());

export function ReadSheet({ passage, tr, done = "I’ve read it", busy, note, onClose, onDone }: { passage: string; tr: Translation; done?: string; busy?: boolean; note?: ReactNode; onClose: () => void; onDone: () => void }) {
  const [list, setList] = useState<Verse[] | null>(null);
  useEffect(() => { let live = true; getPassage(passage, tr).then((x) => live && setList(x), () => live && setList([])); return () => { live = false; }; }, [passage, tr]);
  return (
    <Sheet title={chapterName(passage)} onClose={onClose}>
      {!list ? <Wait /> : !list.length ? <p className="none">This chapter couldn’t be loaded. Check your connection and open it again.</p> : <>
        <div className="read">{list.map((v) => <p key={v.verse}><b>{v.verse}</b> {v.text}</p>)}</div>
        {note}<button className="ss-primary" disabled={busy} onClick={onDone}><Check size={20} /> {done}</button></>}
    </Sheet>
  );
}

/** a switch for one person's reminders, or for everyone's (my own id) */
export function RemindersSwitch({ from, title, note }: { from: string; title: string; note: string }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { let live = true; remindersOff().then((s) => live && setOn(!s.has(from)), () => {}); return () => { live = false; }; }, [from]);
  if (on === null) return null;
  const set = async (x: boolean) => { setOn(x); setErr(""); try { await setReminders(from, x); } catch (e) { setOn(!x); setErr(why(e)); } };
  return <div className="dw-set"><label className="toggle"><HandsPraying size={20} /><span className="toggle-text"><strong>{title}</strong><small>{err || note}</small></span>
    <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /><span className="switch" aria-hidden /></label></div>;
}
