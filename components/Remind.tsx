"use client";
/** Reminding friends to pray or read, and the chapter a reminder opens. */
import { useEffect, useState } from "react";
import { Avatar, Sheet, typedRef } from "./Rooms";
import { Bell, Check, HandsPraying, BookOpenText } from "./icons";
import { why, type Person } from "@/lib/rooms";
import { remind, remindersOff, setReminders } from "@/lib/remind";
import { getPassage, type Translation, type Verse } from "@/lib/passage";
import { refLabel } from "@/lib/refs.mjs";
import { dayOf } from "@/lib/activity";

export const chapterName = (ref: string) => { try { return refLabel(ref).replace(/^Psalms /, "Psalm "); } catch { return ref; } };
/** a psalm for the day, to save choosing: one of the shorter ones */
const EASY = [1, 8, 13, 15, 16, 19, 20, 23, 24, 27, 30, 32, 34, 42, 46, 51, 61, 62, 63, 67, 84, 86, 90, 91, 95, 96, 100, 103, 121, 130, 139];
const psalm = () => `Psalm ${EASY[new Date(dayOf(Date.now())).getDate() - 1]}`;

export function RemindSheet({ people, first, tr, onClose }: { people: Person[]; first?: string; tr: Translation; onClose: () => void }) {
  const [kind, setKind] = useState<"pray" | "read">("pray");
  const [typed, setTyped] = useState(psalm);
  const [to, setTo] = useState<Set<string>>(new Set(first ? [first] : people.length === 1 ? [people[0].user_id] : []));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState<string[] | null>(null);
  const names = (ids: string[]) => new Intl.ListFormat("en").format(ids.map((i) => people.find((p) => p.user_id === i)?.name ?? "Someone"));
  const pick = (id: string) => setTo((s) => { const x = new Set(s); if (!x.delete(id)) x.add(id); return x; });
  const send = async () => {
    setErr("");
    let ref: string | null = null;
    if (kind === "read") {
      ref = typedRef(typed)?.split(".").slice(0, 2).join(".") ?? null;
      if (!ref) { setErr("Try a chapter like Psalm 23 or John 3."); return; }
    }
    setBusy(true);
    try {
      if (ref && !(await getPassage(ref, tr).catch(() => { throw new Error("That chapter couldn’t be found. Try one like Psalm 23, or check your connection and wait a moment."); })).length) throw new Error("That book doesn’t have that chapter. Choose another one.");
      setSent(await remind([...to], kind, ref));
    } catch (e) { setErr(why(e)); }
    setBusy(false);
  };
  if (sent) {
    const left = [...to].filter((i) => !sent.includes(i));
    return <Sheet title={sent.length ? "Reminder sent" : "Not sent"} onClose={onClose}>
      <div className="rm-preview"><span className="row-em em" aria-hidden>{sent.length ? "🕊️" : "⏳"}</span>
        {sent.length > 0 && <p>{names(sent)} will see it on their Today page, and as a notification if they have those on.</p>}
        {left.length > 0 && <p className="ss-note">{sent.length ? "It didn’t go to" : "It couldn’t go to"} {names(left)}. You may have sent one in the last 3 hours, or reminders may be off.</p>}
      </div>
      <button className="ss-primary" onClick={onClose}>Done</button>
    </Sheet>;
  }
  return (
    <Sheet title="Remind friends" onClose={onClose}>
      <div className="ss-seg">
        <button className={kind === "pray" ? "on" : ""} aria-pressed={kind === "pray"} onClick={() => setKind("pray")}><HandsPraying size={20} /> To pray</button>
        <button className={kind === "read" ? "on" : ""} aria-pressed={kind === "read"} onClick={() => setKind("read")}><BookOpenText size={20} /> To read</button>
      </div>
      {kind === "read" && <label className="rm-field"><span>Chapter</span><input value={typed} maxLength={30} onChange={(e) => { setTyped(e.target.value); setErr(""); }} placeholder="e.g. John 3" spellCheck={false} /></label>}
      {people.length ? <div className="rm-field"><span>Who</span>
        <ul className="rows">{people.map((p) => { const on = to.has(p.user_id); return (
          <li key={p.user_id}><button className="row" role="checkbox" aria-checked={on} onClick={() => pick(p.user_id)}><Avatar p={p} size={40} /><span className="row-main"><strong>{p.name}</strong></span><i className={`pick${on ? " on" : ""}`} aria-hidden>{on && <Check size={16} />}</i></button></li>); })}</ul>
      </div> : <p className="none">You can remind people you share a private room with. Invite someone to one of your rooms first.</p>}
      {err && <p className="rm-err" role="alert">{err}</p>}
      {people.length > 0 && <button className="ss-primary" disabled={!to.size || busy} onClick={send}><Bell size={20} /> {busy ? "Sending…" : to.size ? `Remind ${to.size === 1 ? names([...to]) : `${to.size} people`}` : "Choose who to remind"}</button>}
    </Sheet>
  );
}

export function ReadSheet({ passage, tr, onClose, onDone }: { passage: string; tr: Translation; onClose: () => void; onDone: () => void }) {
  const [list, setList] = useState<Verse[] | null>(null);
  useEffect(() => { let live = true; getPassage(passage, tr).then((x) => live && setList(x), () => live && setList([])); return () => { live = false; }; }, [passage, tr]);
  return (
    <Sheet title={chapterName(passage)} onClose={onClose}>
      {!list ? <div className="rm-empty"><span className="rm-dot-pulse" /></div> : !list.length ? <p className="none">This chapter couldn’t be loaded. Check your connection and open it again.</p> : <>
        <div className="read">{list.map((v) => <p key={v.verse}><b>{v.verse}</b> {v.text}</p>)}</div>
        <button className="ss-primary" onClick={onDone}><Check size={20} /> I’ve read it</button></>}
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
