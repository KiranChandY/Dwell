"use client";
/** Nudging a friend: tap one, then tap or flick a nudge at their character. And the card for a nudge someone sent me. */
import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Avatar, Sheet, typedRef } from "./Rooms";
import { chapterName, psalm } from "./Remind";
import { X } from "./icons";
import { ago, span } from "@/lib/activity";
import { bodySrc, cleanLook } from "@/lib/avatar";
import { getPassage, type Translation } from "@/lib/passage";
import { nudge, type NudgeKind, type Reminder } from "@/lib/remind";
import { createRoom, setRoom, why, type Person } from "@/lib/rooms";

const NUDGES: [NudgeKind, string, string][] = [["hi", "👋", "Thinking of you"], ["pray", "🙏", "Let’s pray"], ["read", "📖", "Read with me"], ["room", "☕", "Got 5 minutes?"]];
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const buzz = (ms: number | number[]) => { try { navigator.vibrate?.(ms); } catch {} };
export const Body = ({ p }: { p?: Person | null }) => { const look = cleanLook(p?.look); return look ? <img src={bodySrc(look)} alt="" draggable={false} /> : <Avatar p={p} size={128} />; };

/** friends' faces, to tap; one I nudged lately is resting */
export function Faces({ people, resting, onPick, wrap }: { people: Person[]; resting: Record<string, number>; onPick: (id: string) => void; wrap?: boolean }) {
  return <ul className={`around nd-faces${wrap ? " wrap" : ""}`}>{people.map((p) => { const rest = resting[p.user_id] > Date.now(); return (
    <li key={p.user_id}><button className={rest ? "rest" : ""} onClick={() => onPick(p.user_id)} aria-label={rest ? `${p.name}, nudged already` : `Nudge ${p.name}`}><span className="nd-face"><Avatar p={p} size={64} />{rest && <i className="em" aria-hidden>😴</i>}</span><strong>{p.name}</strong></button></li>); })}</ul>;
}

export function NudgeSheet({ people, first, me, tr, resting, onClose, onSent, onRoom }: { people: Person[]; first?: string; me: Person; tr: Translation; resting: Record<string, number>; onClose: () => void; /** the list of who is resting has changed */ onSent: () => void; onRoom: (id: string) => void }) {
  const [who, setWho] = useState<string | null>(first ?? (people.length === 1 ? people[0].user_id : null));
  const [done, setDone] = useState<Record<string, number>>({});       // nudged from this sheet, until the list catches up
  const p = people.find((x) => x.user_id === who);
  const until = Math.max(resting[who ?? ""] ?? 0, done[who ?? ""] ?? 0);
  if (!p) return (
    <Sheet title="Nudge a friend" onClose={onClose}>
      {people.length ? <><p className="ss-note">Who are you thinking of?</p><Faces wrap people={people} resting={{ ...resting, ...done }} onPick={setWho} /></>
        : <p className="none">You can nudge people you share a private room or community with. Invite someone to one of yours first.</p>}
    </Sheet>);
  return (
    <Sheet title={`Nudge ${p.name}`} onClose={onClose}>
      <Stage key={p.user_id} p={p} me={me} tr={tr} rests={until > Date.now() ? until : 0} onSent={() => { setDone((s) => ({ ...s, [p.user_id]: Date.now() + 3 * 36e5 })); onSent(); }} onRoom={onRoom} onClose={onClose} onOther={people.length > 1 ? () => setWho(null) : undefined} />
    </Sheet>);
}

function Stage({ p, me, tr, rests, onSent, onRoom, onClose, onOther }: { p: Person; me: Person; tr: Translation; /** when they can be nudged again, or 0 */ rests: number; onSent: () => void; onRoom: (id: string) => void; onClose: () => void; onOther?: () => void }) {
  const body = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"" | "busy" | "sent">("");
  const [chosen, setChosen] = useState<NudgeKind | null>(null);
  const [chapter, setChapter] = useState<string | null>(null);        // choosing what to read
  const [hit, setHit] = useState(0);                                  // each hit makes the character jump
  const [room, setRoomId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const until = state ? 0 : rests;                                    // the one just sent has its own words
  const em = NUDGES.find((x) => x[0] === chosen)?.[1] ?? "";

  /** the emoji leaves its bubble, from wherever a finger let go of it, and lands on them */
  const fly = async (k: NudgeKind) => {
    const from = document.querySelector<HTMLElement>(`[data-nudge="${k}"] .em`), to = body.current;
    if (from && to && !still()) {
      const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height * .4 - a.top - a.height / 2;
      await from.animate([{ transform: "none" }, { transform: `translate(${x * .5}px, ${y * .5 - 56}px) scale(1.6) rotate(${x > 0 ? 24 : -24}deg)`, offset: .55 }, { transform: `translate(${x}px, ${y}px) scale(.8)` }], { duration: 480, easing: "cubic-bezier(.4, 0, .7, 1)" }).finished.catch(() => {});
    }
    setHit((n) => n + 1); buzz([20, 40, 30]);
  };
  const send = async (k: NudgeKind, ref: string | null = null) => {
    if (state) return;
    setErr(""); setState("busy"); setChosen(k);
    let made: string | null = null;
    const ask = async () => {
      if (k === "room") made = (await createRoom(`5 minutes with ${me.name}`, "prayer", false, "", null)).id;
      if (!(await nudge([p.user_id], k, ref, made)).length) throw new Error(`Your nudge couldn’t reach ${p.name} right now.`);
    };
    const [r] = await Promise.allSettled([ask(), fly(k)]);
    if (r.status === "rejected") {
      if (made) setRoom(made, { ended: true }).catch(() => {});       // nobody was asked into it
      setErr(why(r.reason)); setState(""); setChosen(null); return;
    }
    setRoomId(made); setState("sent"); onSent();
  };
  const read = async () => {
    const ref = typedRef(chapter ?? "")?.split(".").slice(0, 2).join(".") ?? null;
    if (!ref) { setErr("Try a chapter like Psalm 23 or John 3."); return; }
    setErr(""); setState("busy");
    const verses = await getPassage(ref, tr).catch(() => null);
    setState("");
    if (!verses?.length) { setErr(verses ? "That book doesn’t have that chapter. Choose another one." : "That chapter couldn’t be found. Try one like Psalm 23, or check your connection."); return; }
    setChapter(null); send("read", ref);
  };
  const tap = (k: NudgeKind) => { if (state) return; if (k === "read") { setErr(""); setChapter(chapter === null ? psalm() : null); } else { setChapter(null); send(k); } };
  const poke = () => { setHit((n) => n + 1); buzz(15); };

  return (
    <>
      <div className={`nd-stage${state === "sent" ? " sent" : ""}`}>
        <button className="nd-body" onClick={poke} aria-label={`Tap ${p.name}`}>
          <div ref={body} key={hit} className={until ? "nap" : hit ? "hit" : "hello"}><Body p={p} /></div>
          {until > 0 && <i className="nd-zzz em" aria-hidden>😴</i>}
          {state === "sent" && <span className="nd-burst" key={`b${hit}`} aria-hidden>{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} className="em" style={{ ["--a" as string]: `${i * 60 + 30}deg` }}>{em}</i>)}</span>}
        </button>
        {!until && state !== "sent" && NUDGES.map(([k, e, l], i) => <Bubble key={k} k={k} em={e} label={l} at={i} on={k === "read" && chapter !== null} off={state === "busy" && chosen !== k} target={body} onGo={() => tap(k)} />)}
      </div>
      {until > 0 ? <p className="nd-say" role="status"><strong>You nudged {p.name} already</strong><small>Give them a little time. You can nudge again in {span(until - Date.now())}.</small></p>
        : state === "sent" ? <p className="nd-say" role="status"><strong>Nudge sent to {p.name} {em}</strong><small>{room ? "Wait for them in the room. It closes by itself if no one comes." : "Your character will pop up on their Today page."}</small></p>
        : chapter === null ? <p className="nd-say"><small>Tap a nudge, or flick it at {p.name}.</small></p> : null}
      {chapter !== null && !until && state !== "sent" && <form className="rm-code nd-read" onSubmit={(e) => { e.preventDefault(); read(); }}>
        <input value={chapter} maxLength={30} onChange={(e) => { setChapter(e.target.value); setErr(""); }} aria-label="Chapter" placeholder="e.g. John 3" spellCheck={false} /><button type="submit" disabled={!chapter.trim() || state === "busy"}>Send 📖</button></form>}
      {err && <p className="rm-err" role="alert">{err}</p>}
      {(state === "sent" || until > 0) && <div className="nd-do">{room ? <button className="ss-primary" onClick={() => onRoom(room)}>Go to the room</button> : <button className="ss-primary" onClick={onClose}>Done</button>}
        {onOther && !room && <button className="ss-secondary" onClick={onOther}>Nudge someone else</button>}</div>}
    </>
  );
}

/** a nudge: tap it, or drag and let go of it towards them */
function Bubble({ k, em, label, at, on, off, target, onGo }: { k: NudgeKind; em: string; label: string; at: number; on: boolean; off: boolean; target: { current: HTMLElement | null }; onGo: () => void }) {
  const from = useRef<{ x: number; y: number; moved: boolean } | null>(null), skip = useRef(false);
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const s = from.current; if (!s) return;
    const x = e.clientX - s.x, y = e.clientY - s.y;
    if (!s.moved && Math.hypot(x, y) < 8) return;
    s.moved = true; e.currentTarget.style.transform = `translate(${x}px, ${y}px)`; e.currentTarget.classList.add("held");
  };
  const drop = (e: PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const s = from.current, el = e.currentTarget; from.current = null;
    if (!s?.moved) return;
    skip.current = true; window.setTimeout(() => { skip.current = false; }, 50); // the click after a drag isn't a tap
    const b = target.current?.getBoundingClientRect(), cx = b ? b.left + b.width / 2 : 0, cy = b ? b.top + b.height / 2 : 0;
    const nearer = Math.hypot(s.x - cx, s.y - cy) - Math.hypot(e.clientX - cx, e.clientY - cy);
    if (!cancelled && nearer > 24) onGo();
    el.classList.remove("held"); el.style.transform = "";
  };
  return <button data-nudge={k} className={`nd-bub at${at}${on ? " on" : ""}${off ? " off" : ""}`} aria-expanded={k === "read" ? on : undefined}
    onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onPointerUp={(e) => drop(e)} onPointerCancel={(e) => drop(e, true)}
    onClick={() => { if (!skip.current) onGo(); }}><span><i className="em" aria-hidden>{em}</i></span><small>{label}</small></button>;
}

/** a nudge for me: whoever sent it leans in from the edge and taps */
export function NudgeIn({ n, from, names, onYes, onBack, onClose }: { n: Reminder; from?: Person; names: string; onYes: () => void; onBack: () => void; onClose: () => void }) {
  const old = n.kind === "room" && Date.now() - new Date(n.created_at).getTime() > 30 * 6e4, one = !names.includes(" and "), ref = n.passage ? chapterName(n.passage) : "";
  const say: Record<Reminder["kind"], [string, string, string | null]> = {
    hi: ["👋", "Thinking of you", null], back: ["👋", "Nudged you back", null], pray: ["🙏", "Let’s pray", "I prayed"], read: ["📖", `Read ${ref} with me`, "Read it"],
    room: ["☕", old ? "Had 5 minutes for you earlier" : "Got 5 minutes?", old ? null : "Join"], prayed: ["🙏", "Prayed after your nudge", null], did_read: ["📖", `Read ${ref} after your nudge`, null],
  };
  const [em, text, yes] = say[n.kind];
  const back: ReactNode = one ? "Nudge back" : "Nudge them back";
  return (
    <section className="ask peek" aria-label="Nudge" key={n.id}>
      <span className="peek-who" aria-hidden><span><Body p={from} /></span><i className="em">{em}</i></span>
      <div><small>{names} · {ago(new Date(n.created_at).getTime())}</small><p>{text}</p></div>
      <div className="ask-do">{yes && <button className="ask-yes" onClick={onYes}>{yes}</button>}<button className={yes ? "ask-no" : "ask-yes"} onClick={onBack}>{back} {!yes && <span aria-hidden>👋</span>}</button></div>
      <button className="peek-x" onClick={onClose} aria-label="Put this nudge away"><X size={16} /></button>
    </section>
  );
}
