"use client";
/** The sheets for what friends do together: a shared flame, reading a book together, and verse cards. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Avatar, Sheet, typedRef } from "./Rooms";
import { Body } from "./Nudge";
import { Wait } from "./Wait";
import { ReadSheet, chapterName } from "./Remind";
import { Check, ChevronLeft, ChevronRight, Flame, HandsPraying } from "./icons";
import { BOOKS } from "@/lib/books.mjs";
import { cleanLook } from "@/lib/avatar";
import { ago } from "@/lib/activity";
import { booksOf, getPassage, type Book, type Translation } from "@/lib/passage";
import { why, type Person } from "@/lib/rooms";
import { answerReading, cardDone, finishChapter, flame, localDay, sendCard, startReading, STYLES, type Reading, type SharedFlame, type Together, type VerseCard } from "@/lib/together";

export type Open = { kind: "menu"; who?: string } | { kind: "flame"; who?: string } | { kind: "read"; id: string } | { kind: "newread"; who?: string } | { kind: "send"; who?: string; ref?: string } | { kind: "card"; id: number } | { kind: "cards" };
export const bookName = (osis: string) => BOOKS.find((b) => b.osis === osis)?.name ?? osis;
const n = (x: number, one: string) => `${x} ${one}${x === 1 ? "" : "s"}`;
const list = (names: string[]) => (names.length < 3 ? names.join(" and ") : `${names[0]}, ${names[1]} and ${names.length - 2} more`);

/** the days we both prayed, out of the last seven, and today for each of us */
export function flameNow(f: SharedFlame) { const t = localDay(); return { me: f.mine.includes(t), them: f.theirs.includes(t) }; }
export function flameLine(f: SharedFlame, name: string) {
  const { me, them } = flameNow(f);
  return f.state === "waiting" ? `Waiting for ${name}` : me && them ? "You both prayed today" : me ? `${name} hasn’t prayed yet today` : them ? `${name} prayed. Your turn` : "Pray today to help it grow";
}

type Props = { open: Open; setOpen: (o: Open | null) => void; t: Together; uid: string; me: Person; friends: Person[]; tr: Translation; refresh: () => Promise<unknown>; say: (s: string) => void; onPray: () => void; onNudge: (who?: string) => void; /** who was nudged lately, and until when */ resting: Record<string, number> };
export function TogetherSheets(p: Props) {
  const { open, setOpen, t, friends } = p, close = () => setOpen(null);
  const flameOf = (who: string) => t.flames.find((f) => f.other === who);
  if (open.kind === "menu") return <FunMenu {...p} who={friends.find((x) => x.user_id === open.who)} onClose={close} />;
  if (open.kind === "flame" || open.kind === "send") {
    const who = friends.find((x) => x.user_id === open.who);
    if (!who) return <Sheet title={open.kind === "flame" ? "Keep a flame with" : "Send a verse to"} onClose={close}><Pick people={friends.filter((x) => open.kind === "send" || flameOf(x.user_id)?.state !== "lit")} onPick={(id) => setOpen({ ...open, who: id })} /></Sheet>;
    return open.kind === "flame" ? <FlameSheet {...p} who={who} f={flameOf(who.user_id)} onClose={close} /> : <SendSheet {...p} who={who} first={open.ref} onClose={close} />;
  }
  if (open.kind === "newread") return <NewRead {...p} first={open.who} onClose={close} />;
  if (open.kind === "read") { const r = t.reads.find((x) => x.id === open.id); return r ? <PathSheet key={r.id} {...p} r={r} onClose={close} /> : <Sheet title="Reading together" onClose={close}><Wait /></Sheet>; }
  if (open.kind === "card") { const c = t.cards.find((x) => x.id === open.id); return c ? <CardSheet {...p} c={c} onClose={close} /> : null; }
  return <Sheet title="Verse cards" onClose={close}>{t.cards.length ? <ul className="rows">{t.cards.map((c) => <li key={c.id}><button className="row" onClick={() => setOpen({ kind: "card", id: c.id })}><Avatar p={c.from} size={48} /><span className="row-main"><strong>{chapterName(c.ref)}</strong><small>{c.from.name} · {ago(new Date(c.created_at).getTime())}</small></span>{!c.seen && <span className="chip-new">New</span>}<ChevronRight size={16} /></button></li>)}</ul>
    : <p className="none">Verses your friends send you are kept here.</p>}</Sheet>;
}

/** everything friends do together, in one place: what is going on, then what to start */
function FunMenu({ t, uid, who, friends, resting, setOpen, onNudge, onClose }: Props & { /** opened from one friend */ who?: Person; onClose: () => void }) {
  const person = (id: string) => friends.find((x) => x.user_id === id), id = who?.user_id, rest = id ? resting[id] > Date.now() : false;
  const flames = t.flames.filter((f) => person(f.other) && (f.state === "lit" || f.state === "waiting") && (!id || f.other === id)), reads = t.reads.filter((r) => r.joined && (!id || r.people.some((p) => p.user_id === id))), fresh = t.cards.filter((c) => !c.seen).length;
  const going = flames.length + reads.length > 0;
  const starts: [string, string, string, () => void][] = [
    ["👋", "Nudge", rest ? `${who!.name} was nudged already` : "To pray, read or meet for 5 minutes", () => onNudge(id)],
    ...(id && flames.length ? [] : [["🔥", "Keep a flame", "It grows on days you both pray", () => setOpen({ kind: "flame", who: id })] as [string, string, string, () => void]]),
    ["🗺️", "Read a book together", "Move along a path, chapter by chapter", () => setOpen({ kind: "newread", who: id })],
    ["💌", "Send a verse", "On a card, held by your character", () => setOpen({ kind: "send", who: id })],
  ];
  return (
    <Sheet title={who ? `Fun with ${who.name}` : "Fun with friends"} onClose={onClose}>
      {going && <ul className="rows tg-going" aria-label="Going on now">
        {flames.map((f) => { const p = person(f.other)!; return <li key={f.other}><button className="row" onClick={() => setOpen({ kind: "flame", who: f.other })}><span className="tg-pic"><Avatar p={p} size={48} /><i className="em" aria-hidden>🔥</i></span><span className="row-main"><strong>{f.state === "lit" && f.days ? `${n(f.days, "day")} with ${p.name}` : `A flame with ${p.name}`}</strong><small>{flameLine(f, p.name)}</small></span><ChevronRight size={20} /></button></li>; })}
        {reads.map((r) => { const others = r.people.filter((p) => p.user_id !== uid && p.joined), ahead = others.filter((p) => p.at > r.at); return <li key={r.id}><button className="row" onClick={() => setOpen({ kind: "read", id: r.id })}><span className="row-pic k-study em" aria-hidden>🗺️</span><span className="row-main"><strong>{bookName(r.book)}</strong><small>{r.at >= r.chapters ? "You finished 🎉" : !others.length ? "Waiting for others to join" : `Chapter ${r.at + 1} of ${r.chapters}${ahead.length ? ` · ${ahead.length === 1 ? ahead[0].name : `${ahead.length} friends`} ahead` : ""}`}</small></span><ChevronRight size={20} /></button></li>; })}
      </ul>}
      {going && <h3 className="tg-new">Start something</h3>}
      <ul className="rows">{starts.map(([em, a, b, go]) => <li key={a}><button className="row" onClick={go}><span className="row-pic em" aria-hidden>{em}</span><span className="row-main wrap"><strong>{a}</strong><small>{b}</small></span><ChevronRight size={20} /></button></li>)}
        {!id && t.cards.length > 0 && <li><button className="row" onClick={() => setOpen({ kind: "cards" })}><span className="row-pic k-study em" aria-hidden>📬</span><span className="row-main wrap"><strong>Your verse cards</strong><small>{n(t.cards.length, "card")} from friends</small></span>{fresh > 0 && <span className="chip-new">New</span>}<ChevronRight size={20} /></button></li>}</ul>
    </Sheet>
  );
}

function Pick({ people, on, onPick }: { people: Person[]; /** more than one can be chosen */ on?: string[]; onPick: (id: string) => void }) {
  if (!people.length) return <p className="none">Friends are people you share a private room or community with. Invite someone to one of yours first.</p>;
  return <ul className="around nd-faces wrap">{people.map((p) => { const yes = on?.includes(p.user_id); return <li key={p.user_id}><button className={yes ? "picked" : ""} aria-pressed={on ? yes : undefined} onClick={() => onPick(p.user_id)}><span className="nd-face"><Avatar p={p} size={64} />{yes && <b><Check size={16} /></b>}</span><strong>{p.name}</strong></button></li>; })}</ul>;
}
/** runs one thing at a time, and shows what went wrong */
function useDo() {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const run = async (f: () => Promise<unknown>) => { if (busy) return false; setBusy(true); setErr(""); try { await f(); setBusy(false); return true; } catch (e) { setErr(why(e)); setBusy(false); return false; } };
  return { busy, run, setErr, err: err && <p className="rm-err" role="alert">{err}</p> };
}

/* ───────────── a flame ───────────── */
const FlameArt = ({ days, on }: { days: number; on: boolean }) => (
  <svg className={`fl-art${on ? "" : " low"}`} viewBox="0 0 80 100" aria-hidden style={{ "--big": Math.min(1, .5 + Math.sqrt(days / 30) * .5) } as CSSProperties}>
    <ellipse cx="40" cy="95" rx="24" ry="4" fill="rgba(20,20,31,.12)" />
    <g className="fl-a"><path d="M42 4c4 18 28 30 28 56 0 20-13 34-30 34S10 80 10 61c0-14 8-22 13-32 3 7 6 10 9 11C31 27 34 13 42 4Z" fill="#FF7A2F" /></g>
    <g className="fl-b"><path d="M42 38c2 11 16 18 16 33 0 13-8 21-18 21s-18-8-18-19c0-9 5-14 9-20 1 4 3 6 5 7 0-8 2-16 6-22Z" fill="#FFC65C" /></g>
    <g className="fl-b"><path d="M41 64c1 6 8 9 8 17 0 7-4 11-9 11s-9-4-9-10c0-7 7-10 10-18Z" fill="#FFF1CC" /></g>
  </svg>);
function FlameSheet({ who, f, me, refresh, onClose, onPray, onNudge }: Props & { who: Person; f?: SharedFlame; onClose: () => void }) {
  const { busy, run, err } = useDo(), id = who.user_id, lit = f?.state === "lit", now = f && lit ? flameNow(f) : { me: false, them: false };
  const act = (what: "ask" | "yes" | "no" | "stop") => run(async () => { await flame(id, what); await refresh(); }).then((ok) => { if (ok && (what === "no" || what === "stop")) onClose(); });
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
  return (
    <Sheet title={`You and ${who.name}`} onClose={onClose}>
      <div className="fl-stage">
        <span className={`fl-who${lit && !now.me ? " off" : ""}`}><Body p={me} /></span>
        <FlameArt days={f?.days ?? 0} on={!!lit && (now.me || now.them)} />
        <span className={`fl-who${lit ? (now.them ? "" : " off") : " off"}`}><Body p={who} /></span>
      </div>
      {lit ? <>
        <p className="nd-say" role="status"><strong>{f.days ? `${n(f.days, "day")} together` : "Your flame is lit"}</strong><small>{flameLine(f, who.name)}</small></p>
        <ol className="fl-week" aria-label="The last 7 days">{week.map((d) => { const k = localDay(d), a = f.mine.includes(k), b = f.theirs.includes(k); return <li key={k} className={a && b ? "both" : a || b ? "one" : ""}><Flame size={28} fill={a || b ? "currentColor" : undefined} /><small>{d.toLocaleDateString([], { weekday: "short" })}</small><span className="sr">{a && b ? "you both prayed" : a ? "you prayed" : b ? `${who.name} prayed` : "not yet"}</span></li>; })}</ol>
        {err}
        {!now.me ? <button className="ss-primary" onClick={onPray}><HandsPraying size={20} /> Pray now</button> : !now.them ? <button className="ss-primary" onClick={() => onNudge(id)}><span className="em" aria-hidden>👋</span> Nudge {who.name}</button> : null}
        <p className="ss-note center">It grows on days you both pray, and never goes back down.</p>
        <button className="link" disabled={busy} onClick={() => { if (confirm(`Put out your flame with ${who.name}? Its days are lost for both of you.`)) act("stop"); }}>Put out this flame</button>
      </> : f?.state === "waiting" ? <>
        <p className="nd-say" role="status"><strong>Waiting for {who.name}</strong><small>Your flame lights when they say yes.</small></p>{err}
        <button className="ss-secondary" disabled={busy} onClick={() => act("stop")}>Take it back</button>
      </> : <>
        <p className="nd-say"><strong>{f ? `${who.name} asks you to keep a flame` : `Keep a flame with ${who.name}`}</strong><small>It grows on days you both pray. You’ll each see whether the other has prayed today, but never what for.</small></p>{err}
        <button className="ss-primary" disabled={busy} onClick={() => act(f ? "yes" : "ask")}>{f ? "Light it" : `Ask ${who.name}`}</button>
        {f && <button className="ss-secondary" disabled={busy} onClick={() => act("no")}>Not now</button>}
      </>}
    </Sheet>
  );
}

/* ───────────── reading together ───────────── */
const EASY = ["Mark", "John", "Ruth", "Jonah", "Phil", "Jas"];
function NewRead({ first, friends, tr, refresh, setOpen, onClose }: Props & { first?: string; onClose: () => void }) {
  const [book, setBook] = useState<Book | null>(null), [all, setAll] = useState(false), [books, setBooks] = useState<Book[] | null>(null);
  const [who, setWho] = useState<string[]>(first ? [first] : []);
  const { busy, run, err } = useDo();
  useEffect(() => { let on = true; booksOf("web").then((x) => on && setBooks(x), () => {}); return () => { on = false; }; }, [tr]);
  if (!friends.length) return <Sheet title="Read a book together" onClose={onClose}><Pick people={[]} onPick={() => {}} /></Sheet>;
  if (!book) return <Sheet title="Which book?" onClose={onClose}>{!books ? <Wait /> : <>
    <div className="bb-books">{(all ? books : EASY.map((o) => books.find((b) => b.osis === o)!)).map((b) => <button key={b.osis} onClick={() => setBook(b)}>{b.name}<small>{n(b.chapters, "chapter")}</small></button>)}</div>
    {!all && <button className="link" onClick={() => setAll(true)}>See all 66 books</button>}</>}</Sheet>;
  const go = () => run(async () => { const id = await startReading(book.osis, who); await refresh(); setOpen({ kind: "read", id }); });
  return (
    <Sheet title={`Read ${book.name} with`} onClose={onClose}>
      <button className="link inv-back" onClick={() => setBook(null)}><ChevronLeft size={16} /> Books</button>
      <Pick people={friends} on={who} onPick={(id) => setWho((x) => (x.includes(id) ? x.filter((y) => y !== id) : x.length < 11 ? [...x, id] : x))} />
      {err}<button className="ss-primary" disabled={!who.length || busy} onClick={go}>{who.length ? `Ask ${list(who.map((id) => friends.find((f) => f.user_id === id)?.name ?? "a friend"))}` : "Choose at least one friend"}</button>
    </Sheet>
  );
}

const STEP = 76, WIDE = 272, xOf = (i: number) => WIDE / 2 + Math.sin(i * .85) * 84;
function PathSheet({ r, uid, tr, refresh, say, onClose }: Props & { r: Reading; onClose: () => void }) {
  const [chapter, setChapter] = useState<number | null>(null), here = useRef<HTMLLIElement>(null);
  const { busy, run, err } = useDo(), book = bookName(r.book), done = r.at >= r.chapters, name = (c: number) => chapterName(`${r.book}.${c}`);
  const stops = r.chapters + 1, inIt = r.people.filter((p) => p.joined), wait = r.people.filter((p) => !p.joined), host = r.people.find((p) => p.user_id === r.made_by);
  useEffect(() => { if (chapter !== null || !r.joined) return; const t = window.setTimeout(() => here.current?.scrollIntoView({ block: "center" }), 80); return () => window.clearTimeout(t); }, [chapter, r.at, r.joined]);
  if (chapter !== null) return <ReadSheet passage={`${r.book}.${chapter}`} tr={tr} done={chapter <= r.at ? "Back to the path" : `I finished ${name(chapter)}`} busy={busy} note={err} onClose={() => setChapter(null)}
    onDone={() => (chapter <= r.at ? setChapter(null) : run(async () => { await finishChapter(r.id, chapter); await refresh(); setChapter(null); say(chapter === r.chapters ? `You finished ${book} 🎉` : `${name(chapter)} finished`); }))} />;
  const d = Array.from({ length: stops }, (_, i) => { const x = xOf(i), y = i * STEP + 36; if (!i) return `M${x} ${y}`; const px = xOf(i - 1); return `C${px} ${y - STEP / 2} ${x} ${y - STEP / 2} ${x} ${y}`; }).join("");
  const leave = () => run(async () => { await answerReading(r.id, false); await refresh(); onClose(); });
  return (
    <Sheet title={book} onClose={onClose}>
      {!r.joined ? <><p className="nd-say"><strong>{host?.name ?? "A friend"} wants to read {book} with you</strong><small>{n(r.chapters, "chapter")}, at your own pace. You’ll see each other move along the path.</small></p>{err}
        <button className="ss-primary" disabled={busy} onClick={() => run(async () => { await answerReading(r.id, true); await refresh(); })}>Join in</button><button className="ss-secondary" disabled={busy} onClick={leave}>Not now</button></>
        : done ? <p className="nd-say"><strong>You finished {book} 🎉</strong><small>{inIt.every((p) => p.at >= r.chapters) ? (inIt.length > 1 ? "All of you did. Choose another book together?" : "Well done.") : "The others are still on their way."}</small></p>
        : <div className="pa-top"><button className="ss-primary" onClick={() => setChapter(r.at + 1)}>Read {name(r.at + 1)}</button>{wait.length > 0 && <p className="ss-note center">Waiting for {list(wait.map((p) => p.name))} to join</p>}</div>}
      <div className="pa" style={{ height: stops * STEP }}>
        <svg width={WIDE} height={stops * STEP} aria-hidden><path d={d} /></svg>
        <ol>{Array.from({ length: stops }, (_, i) => { const on = inIt.filter((p) => p.at === i), x = xOf(i), left = x > WIDE / 2; return (
          <li key={i} ref={i === r.at ? here : undefined} style={{ left: x - 28, top: i * STEP + 8 }}>
            {i === 0 ? <span className="pa-stone start">Start</span> : <button className={`pa-stone${i <= r.at ? " done" : i === r.at + 1 && r.joined ? " next" : ""}`} disabled={!r.joined || i > r.at + 1} onClick={() => setChapter(i)} aria-label={`${name(i)}${i <= r.at ? ", finished" : ""}`}>{i}{i === r.chapters && <span className="em" aria-hidden>🏁</span>}</button>}
            {on.length > 0 && <span className={`pa-who${left ? " l" : ""}`} aria-label={`${list(on.map((p) => (p.user_id === uid ? "You" : p.name)))} here`} role="img">{on.slice(0, 3).map((p) => <Avatar key={p.user_id} p={p} size={44} />)}{on.length > 3 && <b>+{on.length - 3}</b>}</span>}
          </li>); })}</ol>
      </div>
      {r.joined && <button className="link" disabled={busy} onClick={() => { if (confirm(done ? `Take ${book} off your list?` : `Stop reading ${book} together? Your place on the path is lost.`)) leave(); }}>{done ? "Take it off my list" : "Stop reading this"}</button>}
    </Sheet>
  );
}

/* ───────────── verse cards ───────────── */
/** the skin of each of the twenty-five characters, for the hands that hold a card */
const SKIN = "FCB37A BC6F43 F4AB74 FABB8C EB9557 F7BA81 D17D41 FFBB80 FFB884 EA8E49 DC7F41 FFB173 EE8C47 FAC285 E78D50 F0AF7C EEB07C F2B27C 92532F E9A875 FEC08C CF7843 FBB886 EF9B58 FFBF8A".split(" ");
function HeldCard({ refer, style, from, tr, onText }: { refer: string; style: number; from: { look?: unknown; avatar: Person["avatar"]; name: string }; tr: Translation; /** whether that verse exists */ onText?: (ok: boolean) => void }) {
  const [got, setGot] = useState<{ ref: string; text: string } | null>(null), look = cleanLook(from.look), tell = useRef(onText); tell.current = onText;
  useEffect(() => { let on = true; const put = (text: string) => { if (on) { setGot({ ref: refer, text }); tell.current?.(!!text); } }; getPassage(refer, tr).then((l) => put(l.map((v) => v.text).join(" ")), () => put("")); return () => { on = false; }; }, [refer, tr]);
  const text = got?.ref === refer ? got.text : null;
  return (
    <figure className={`vc s${style % STYLES}`} style={{ "--skin": look ? `#${SKIN[look.c]}` : undefined } as CSSProperties}>
      <span className="vc-who" aria-hidden>{look ? <Body p={{ ...from, user_id: "", bio: null } as unknown as Person} /> : <Avatar p={from} size={128} />}</span>
      <div className="vc-card">{look && <><i className="vc-hand l" aria-hidden /><i className="vc-hand r" aria-hidden /></>}
        {text === null ? <p className="wait">…</p> : <blockquote dir="auto" className={text.length > 220 ? "long" : text.length > 110 ? "mid" : ""}>{text || "This verse couldn’t be loaded."}</blockquote>}
        <figcaption>{chapterName(refer)}</figcaption></div>
    </figure>
  );
}
const VERSES = ["John.3.16", "Ps.23.1", "Phil.4.13", "Josh.1.9", "Isa.41.10", "Rom.8.28", "Matt.11.28", "Ps.46.1", "Num.6.24", "Prov.3.5", "Lam.3.22", "Zeph.3.17"];
const TINTS = ["Cream", "Blue", "Lilac", "Night"];
function SendSheet({ who, first, me, tr, say, onClose }: Props & { who: Person; first?: string; onClose: () => void }) {
  const [ref, setRef] = useState(first ?? VERSES[new Date().getDate() % VERSES.length]), [style, setStyle] = useState(0), [ok, setOk] = useState(false), [q, setQ] = useState("");
  const { busy, run, err, setErr } = useDo();
  const pick = (r: string) => { if (r === ref) return; setOk(false); setErr(""); setRef(r); };
  const typed = () => { const r = typedRef(q); if (!r || !/[:.]\s*\d+\s*$/.test(q)) { setErr("Type a verse, like John 3:16."); return; } setQ(""); pick(r); };
  return (
    <Sheet title={`A verse for ${who.name}`} onClose={onClose}>
      <HeldCard refer={ref} style={style} from={me} tr={tr} onText={setOk} />
      <div className="vc-tints" role="radiogroup" aria-label="Colour">{TINTS.map((t, i) => <button key={t} role="radio" aria-checked={style === i} aria-label={t} className={`s${i}`} onClick={() => setStyle(i)} />)}</div>
      <div className="picks" role="group" aria-label="Verses">{[...new Set([...(first ? [first] : []), ref, ...VERSES])].map((v) => <button key={v} className={`chip${v === ref ? " on" : ""}`} aria-pressed={v === ref} onClick={() => pick(v)}>{chapterName(v)}</button>)}</div>
      <form className="rm-code" onSubmit={(e) => { e.preventDefault(); typed(); }}><input value={q} maxLength={30} onChange={(e) => { setQ(e.target.value); setErr(""); }} placeholder="Another verse, like Psalm 121:1" aria-label="Another verse" spellCheck={false} /><button type="submit" disabled={!q.trim()}>Show</button></form>
      {err}
      <button className="ss-primary" disabled={!ok || busy} onClick={() => run(async () => { await sendCard(who.user_id, ref, style); say(`Sent to ${who.name} 💌`); onClose(); })}>{busy ? "Sending…" : `Send to ${who.name}`}</button>
    </Sheet>
  );
}
function CardSheet({ c, tr, friends, refresh, setOpen, onClose }: Props & { c: VerseCard; onClose: () => void }) {
  const { busy, run, err } = useDo(), [fresh] = useState(!c.seen);
  useEffect(() => { if (!c.seen) cardDone(c.id, true).then(refresh).catch(() => {}); }, [c.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const back: ReactNode = friends.some((f) => f.user_id === c.from.user_id) && <button className="ss-primary" onClick={() => setOpen({ kind: "send", who: c.from.user_id })}>Send one back</button>;
  return (
    <Sheet title={`From ${c.from.name}`} onClose={onClose}>
      <HeldCard refer={c.ref} style={c.style} from={c.from} tr={tr} />
      {fresh && <p className="ss-note center">It’s kept for you under You.</p>}{err}{back}
      <button className="link" disabled={busy} onClick={() => run(async () => { await cardDone(c.id, false); await refresh(); onClose(); })}>Remove this card</button>
    </Sheet>
  );
}
