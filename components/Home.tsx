"use client";
/** Home, once you are in: Today, Communities, Bible, People and You, along a bar at the bottom. */
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Avatar, CreateSheet, Sheet, when } from "./Rooms";
import { Discover, KIND_EM } from "./Discover";
import { RoomCard, cardOf, inside, type CardOf } from "./RoomCard";
import Community, { CreateGroupSheet, GROUP_EM } from "./Community";
import { ChevronLeft, ChevronRight, Headphones, Flame, HandsPraying, HouseLine, Pencil, PlusIcon, SettingsIcon, Church, UserIcon, Users, ArrowUp, ArrowFewer, Search, Flag, BookOpenText, Check,  type Icon } from "./icons";
import { WaitCards } from "./Wait";
import { BibleTab, type SetTr } from "./Bible";
import { AloneSheet } from "./Alone";
import { chapterName, psalm, ReadSheet, RemindersSwitch } from "./Remind";
import { Faces, NudgeIn, NudgeSheet } from "./Nudge";
import { TogetherSheets, bookName, flameLine, type Open } from "./Together";
import { answerReading, flame, localDay, tend } from "@/lib/together";
import { answer, finish, type Reminder } from "@/lib/remind";
import { keyIn, putAway, type Invite } from "@/lib/invite";
import type { Translation } from "@/lib/passage";
import { KINDS, joinInGroup, setPrayed, why, type Person, type Prayer, type PublicRoom, type Room, type RoomKind } from "@/lib/rooms";
import { useLately, streak, dayOf, addDays, weekOf, ago, span, WHAT, DAY, type Event, type Kind, type Lately } from "@/lib/activity";

export type HomeTab = "today" | "rooms" | "bible" | "people" | "you";
const TABS: [HomeTab, string, Icon][] = [["today", "Today", HouseLine], ["rooms", "Communities", Church], ["bible", "Bible", BookOpenText], ["people", "People", Users], ["you", "You", UserIcon]];
const KINDS_OF = Object.keys(WHAT) as Kind[];
const n = (x: number, one: string, many = one + "s") => `${x} ${x === 1 ? one : many}`;
const later = (r: Room) => (r.starts_at && new Date(r.starts_at).getTime() > Date.now() ? new Date(r.starts_at).getTime() : 0);
/** an emoji, kept on the same line as the word after it */
const E = ({ children }: { children: string }) => <><span className="em" aria-hidden>{children}</span>{"\u2060"}</>;

/** the sky for the time of day, behind the top of a page */
export function Sky() {
  const [h, set] = useState<string>("day");
  useEffect(() => { const x = new Date().getHours(); set(x < 5 || x >= 21 ? "night" : x < 9 ? "dawn" : x < 17 ? "day" : "dusk"); }, []);
  return <div className={`sky ${h}`} aria-hidden><i /></div>;
}
function Card({ title, icon, more, children, className = "" }: { title?: ReactNode; icon?: string; more?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{title && <header className="card-head"><h2>{icon && <E>{icon}</E>}{title}</h2>{more}</header>}{children}</section>;
}
const Legend = ({ none }: { none?: boolean }) => <ul className="legend">{KINDS_OF.map((k) => <li key={k}><i style={{ background: WHAT[k].color }} />{WHAT[k].label}</li>)}{none && <li><i className="hatch" />Quiet</li>}</ul>;

type P = { d: Lately; uid: string; me: Person; go: (t: HomeTab) => void; onOpen: (id: string) => void; /** into a room: one of mine, or one in a community of mine */ onEnter: (id: string) => void; onCreate: (first?: string) => void; onCreateGroup: () => void; onDiscover: () => void; /** today's psalm and prayer */ onAlone: () => void; /** what people have asked prayer for */ onAsks: () => void; /** a request I prayed for, or all of them */ onPrayed: (id: number | "all") => void; pray: (p: Prayer) => void; friends: Person[]; /** something friends do together */ onTogether: (o: Open) => void; onNudge: (who?: string) => void; onRead: (r: Reminder) => void; /** answers a nudge, or with null puts it away */ onAnswer: (r: Reminder, how: "back" | "prayed" | "did_read" | "join" | null) => void };

export default function Home({ uid, me, tr, setTr, tab, setTab, group, setGroup, onOpen: openRoom, onJoin, onFind, onReports, onSettings, create, onCreateShown }: {
  uid: string; me: Person; tr: Translation; setTr: SetTr; tab: HomeTab; setTab: (t: HomeTab) => void; /** the community being looked at */ group: string | null; setGroup: (id: string | null) => void; onOpen: (id: string) => void; onJoin: (code: string) => void; onFind: (r: PublicRoom) => void; onReports: () => void; onSettings: () => void; create?: boolean; onCreateShown?: () => void;
}) {
  const { d, err, refresh } = useLately(uid);
  const [creating, setCreating] = useState<string | null>(create ? "invite" : null);
  const [founding, setFounding] = useState(false);                   // making a community
  const [found, setFound] = useState(false);                          // Rooms: yours, or Discover
  useEffect(() => { if (create) { setCreating("invite"); onCreateShown?.(); } }, [create]); // eslint-disable-line react-hooks/exhaustive-deps
  const [, tick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => tick((x) => x + 1), 30000); return () => window.clearInterval(t); }, []);
  const [bad, setBad] = useState("");
  const [busy, setBusy] = useState<Set<number>>(new Set());
  const pray = async (p: Prayer) => {
    if (busy.has(p.id)) return;
    setBusy((s) => new Set(s).add(p.id)); setBad("");
    try { await setPrayed(p, uid, !d?.prayed.has(p.id)); await refresh(); } catch (e) { setBad(why(e)); }
    setBusy((s) => { const x = new Set(s); x.delete(p.id); return x; });
  };
  const [nudging, setNudging] = useState<{ who?: string } | null>(null);
  const [alone, setAlone] = useState(false), [asks, setAsks] = useState(false), [again, setAgain] = useState<number[] | null>(null);
  const [reading, setReading] = useState<Reminder | null>(null);
  const [both, setBoth] = useState<Open | null>(null);
  // a prayer of today's that hasn't reached my flames yet
  const behind = !!d?.together?.flames.some((f) => f.state === "lit" && !f.mine.includes(localDay())) && streak(d, uid).days.has(dayOf(Date.now()));
  useEffect(() => { if (behind) tend().then(refresh); }, [behind, refresh]);
  const [toast, setToast] = useState("");
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(""), 3600); return () => window.clearTimeout(t); }, [toast]);
  // the same nudge from other friends goes with it
  const onAnswer = async (r: Reminder, how: "back" | "prayed" | "did_read" | "join" | null) => {
    setBad(""); setReading(null);
    const ids = d!.reminders.filter((x) => (r.kind === "room" ? x.id === r.id : x.kind === r.kind && x.passage === r.passage)), names = new Set(ids.map((x) => x.from_user)).size > 1 ? "Your friends" : d!.people[r.from_user]?.name ?? "Your friend";
    try {
      if (!how) await finish(ids.map((x) => x.id));
      else { const room = await answer(ids.map((x) => x.id), how); if (room) { openRoom(room); return; } setToast(how === "back" ? `Nudged back 👋` : how === "join" ? "That room has closed" : `${names} will see that you ${how === "prayed" ? "prayed 🙏" : "read it 📖"}`); }
      await refresh();
    } catch (e) { setBad(why(e)); }
  };
  const onNotNow = async (i: Invite) => { setBad(""); try { await putAway(i.room_id); await refresh(); } catch (e) { setBad(why(e)); } };
  const onQuiet = async (f: () => Promise<unknown>) => { setBad(""); try { await f(); await refresh(); } catch (e) { setBad(why(e)); } };
  const friends = d ? Object.values(d.people).filter((p) => d.friends.has(p.user_id)).sort((a, b) => a.name.localeCompare(b.name)) : [];
  useEffect(() => { refresh(); document.querySelector(".home")?.scrollTo(0, 0); }, [group, refresh]);
  const onOpen = (id: string) => (d?.rooms.some((r) => r.id === id && r.is_group) ? setGroup(id) : openRoom(id));
  const onEnter = async (id: string) => {
    if (d?.live.some((r) => r.id === id && !r.joined)) { setBad(""); try { await joinInGroup(id); } catch (e) { setBad(why(e)); refresh(); return; } }
    openRoom(id);
  };
  const go = (t: HomeTab) => { setGroup(null); setTab(t); document.querySelector(".home")?.scrollTo(0, 0); };
  const props = d && { d, uid, me, go, onOpen, onEnter, onCreate: (first?: string) => setCreating(first ?? "invite"), onCreateGroup: () => setFounding(true), onDiscover: () => { setFound(true); go("rooms"); }, onAlone: () => setAlone(true), onAsks: () => setAsks(true), onPrayed: (id: number | "all") => setAgain(id === "all" ? prayedFor(d).map((p) => p.id) : [id]), pray, friends, onAnswer, onRead: setReading, onTogether: setBoth, onNudge: (who?: string) => setNudging({ who }) };
  return (
    <div className="home has-tabs" aria-label="Dwell">
      {tab === "today" && <Sky />}
      <main className="page" key={tab}>
        {(err || bad) && tab !== "bible" && <p className="rm-err card pad" role="alert">{bad || err}</p>}
        {tab === "bible" ? <BibleTab tr={tr} setTr={setTr} onSend={d?.together && friends.length ? (ref) => setBoth({ kind: "send", ref }) : undefined} /> : !props ? !err && <>
          {tab === "today" && <header className="top"><button className="top-me" onClick={() => go("you")} aria-label="You"><Avatar p={me} size={48} /></button></header>}<WaitCards title /></>
          : group && tab === "rooms" ? <Community key={group} id={group} uid={uid} d={props.d} onBack={() => { setGroup(null); refresh(); }} onEnter={onEnter} onStart={() => setCreating(group)} onNudge={(who) => setNudging({ who })} />
          : tab === "today" ? <Today {...props} onFind={onFind} onJoin={onJoin} onNotNow={onNotNow} onQuiet={onQuiet} /> : tab === "rooms" ? <RoomsTab {...props} onJoin={onJoin} onFind={onFind} found={found} setFound={setFound} />
           : tab === "people" ? <PeopleTab {...props} /> : <You {...props} onReports={onReports} onSettings={onSettings} />}
        {!props && err && tab !== "bible" && <button className="ss-secondary" onClick={onSettings}>Settings</button>}
      </main>
      <nav className="tabs glass" aria-label="Main">
        {TABS.map(([k, l, I]) => <button key={k} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}><I size={24} fill={tab === k ? "currentColor" : undefined} /><small>{l}</small></button>)}
      </nav>
      {nudging && d && <NudgeSheet people={friends} first={nudging.who} me={me} tr={tr} resting={d.resting} onClose={() => setNudging(null)} onSent={refresh} onRoom={(id) => { setNudging(null); openRoom(id); }} />}
      {reading && <ReadSheet passage={reading.passage!} tr={tr} onClose={() => setReading(null)} onDone={() => onAnswer(reading, "did_read")} />}
      {alone && <AloneSheet tr={tr} prayed={d?.alone.includes(dayOf(Date.now()))} onClose={() => setAlone(false)} onDone={async () => { setAlone(false); setToast("You prayed today 🔥"); await refresh(); }} />}
      {both && d?.together && <TogetherSheets open={both} setOpen={setBoth} t={d.together} uid={uid} me={me} friends={friends} tr={tr} refresh={refresh} say={setToast} onPray={() => { setBoth(null); setAlone(true); }} onNudge={(who) => { setBoth(null); setNudging({ who }); }} />}
      {asks && props && <Sheet title="Prayer requests" onClose={() => setAsks(false)}><Asks {...props} onOpen={(id) => { setAsks(false); onOpen(id); }} /></Sheet>}
      {again && props && <Sheet title="What you prayed for" onClose={() => setAgain(null)}><Asks {...props} only={again} onOpen={(id) => { setAgain(null); onOpen(id); }} /></Sheet>}
      {toast && createPortal(<div className="rm-toast high" role="status">{toast}</div>, document.body)}
      {creating && d && <CreateSheet me={me} groups={d.rooms.filter((r) => r.is_group && !r.ended)} first={creating} onClose={() => setCreating(null)} onMade={(r) => { setCreating(null); openRoom(r.id); }} />}
      {founding && <CreateGroupSheet onClose={() => setFounding(false)} onMade={(r) => { setFounding(false); setGroup(r.id); }} />}
    </div>
  );
}

/* ───────────── today ───────────── */
function Today({ d, uid, me, go, onFind, onJoin, onNotNow, onOpen, onEnter, onCreate, onCreateGroup, onDiscover, onAlone, onAsks, onPrayed, pray, friends, onNudge, onTogether, onRead, onAnswer, onQuiet }: P & { onFind: (r: PublicRoom) => void; onJoin: (key: string) => void; onNotNow: (i: Invite) => void; /** puts something away */ onQuiet: (f: () => Promise<unknown>) => void }) {
  const today = dayOf(Date.now()), mine = d.events.filter((e) => e.who === uid && e.kind === "prayed"), open = d.rooms.filter((r) => !r.ended), groups = open.filter((r) => r.is_group);
  const next = open.filter(later).sort((a, b) => later(a) - later(b))[0];
  const [kind, setKind] = useState<RoomKind | null>(null), [all, setAll] = useState(false), [pasting, setPasting] = useState(false);
  const asks = d.prayers.filter((p) => p.author !== uid && !d.prayed.has(p.id) && open.some((r) => r.id === p.room_id));
  const mineToday = mine.filter((e) => e.t >= today).length, words = d.events.filter((e) => e.kind === "said" && e.t >= today).length;
  const asked = d.invites[0], tg = d.together, person = (u: string) => d.people[u]?.name ?? "A friend";
  const card = tg?.cards.find((c) => !c.seen), flameAsk = tg?.flames.find((f) => f.state === "asked"), readAsk = tg?.reads.find((r) => !r.joined), flames = tg?.flames.filter((f) => f.state !== "asked" && d.people[f.other]) ?? [], reads = tg?.reads.filter((r) => r.joined) ?? [];
  const nudge = d.reminders[0], from = nudge ? [...new Set(d.reminders.filter((r) => r.kind === nudge.kind && r.passage === nudge.passage).map((r) => d.people[r.from_user]?.name ?? "A friend"))] : [];
  const names = from.length > 2 ? `${from[0]} and ${from.length - 1} others` : from.join(" and ");
  const s = streak(d, uid), alone = d.alone.includes(today), prayed = prayedFor(d), forToday = prayed.filter((p) => d.prayedAt.get(p.id)! >= today);
  // rooms with people in them: mine and my communities' first, then public ones; then those starting within a day, and a quick room that has just emptied.
  // Rooms from before that nobody is in are under Communities.
  type Item = CardOf & { tap: () => void; rank: number; sort: number };
  const mineLive = d.live.filter((r) => r.here.length || r.host === uid);
  const all_: Item[] = [
    ...mineLive.map((r) => { const x = cardOf(r, d, uid); return { ...x, tap: () => onEnter(r.id), rank: x.here ? 0 : 4, sort: -x.here }; }),
    ...open.filter((r) => !r.is_group && !mineLive.some((l) => l.id === r.id)).map((r) => {
      const x = inside(d.here?.[r.id] ?? [], d, uid), at = later(r);
      return { id: r.id, em: KIND_EM[r.kind], kind: r.kind, from: (r.host !== uid && d.people[r.host]?.name) || KINDS[r.kind].label, pub: !!r.is_public, name: r.name, here: x.here, faces: x.faces.length ? x.faces : d.members.filter((m) => m.room_id === r.id && d.people[m.user_id]).map((m) => d.people[m.user_id]),
        line: x.here ? x.line : at ? `Starts in ${span(at - Date.now())}` : "Everyone has left. It closes soon.", at, tap: () => onOpen(r.id), rank: x.here ? (r.is_public ? 1 : 0) : at ? (at - Date.now() < DAY ? 3 : 9) : r.quick ? 4 : 9, sort: x.here ? -x.here : at };
    }),
    ...d.busy.filter((r) => !d.rooms.some((x) => x.id === r.id)).map((r) => ({ id: r.id, em: r.is_group ? GROUP_EM : KIND_EM[r.kind], kind: r.kind, from: r.is_group ? "Community" : r.host_name ?? "Someone", pub: true, name: r.name, here: r.here, faces: [{ user_id: r.host, avatar: r.host_avatar ?? "dove" as const, look: r.host_look }], line: `${n(r.here, "person", "people")} ${r.is_group ? "in a room" : "here"} now`, at: 0, tap: () => onFind(r), rank: 2, sort: -r.here })),
  ].filter((x) => x.rank < 9);
  const feed = all_.filter((x) => !kind || (x.kind === kind && x.em !== GROUP_EM)).sort((a, b) => a.rank - b.rank || a.sort - b.sort);
  const live = feed.filter((x) => x.here).length, SHOW = Math.max(4, Math.min(live, 6)), shown = all ? feed : feed.slice(0, SHOW);
  const room = (x: Item) => <RoomCard key={x.id} x={x} onTap={x.tap} />;
  const said: [string, string][] = [];
  const on = all_.filter((x) => x.here).length;
  if (on) said.push(["🏡", `${n(on, "room")} live`]);
  if (mineToday) said.push(["🙏", `${on ? "you" : "You"} prayed for ${n(mineToday, "request")}`]); else if (asks.length) said.push(["🙏", `${n(asks.length, "request")} to pray for`]);
  if (words && said.length < 2) said.push(["💬", n(words, "message")]);
  if (!said.length) said.push(next && dayOf(later(next)) === today ? ["🕯️", `${next.name} at ${when(next.starts_at!)}`] : ["🌿", "quiet so far"]);
  return (
    <>
      <header className="top">
        <button className="top-me" onClick={() => go("you")} aria-label="You"><Avatar p={me} size={48} /></button>
        {open.length > 0 && <button className="chip big" onClick={() => onCreate()}><PlusIcon size={20} /> New room</button>}
      </header>
      {!open.length ? <h1 className="say">Welcome, {me.name}<span>. Pray and read the Bible with</span> <E>⛪</E>your people<span>.</span></h1> : <h1 className="say">
        <span>Today: </span>{said.map(([em, text], i) => <Fragment key={em}>{i > 0 && <span>{i === said.length - 1 ? " and " : ", "}</span>}<E>{em}</E>{text}</Fragment>)}<span>.</span>
      </h1>}
      {all_.length > 1 && <div className="picks" role="group" aria-label="Kind of room">
        <button className={`chip${kind ? "" : " on"}`} aria-pressed={!kind} onClick={() => setKind(null)}>All</button>
        {(["prayer", "study", "quiet"] as const).map((k) => <button key={k} className={`chip${kind === k ? " on" : ""}`} aria-pressed={kind === k} onClick={() => setKind(k)}><span className="em" aria-hidden>{KIND_EM[k]}</span>{KINDS[k].label}</button>)}
      </div>}
      <div className="deck">
        {shown.filter((x) => x.here).map(room)}
        {asked ? (
          <section className="ask" aria-label="Invite">
            <span className="ask-em em" aria-hidden>💌</span>
            <div><small>{d.people[asked.from_user]?.name ?? "A friend"} · {ago(new Date(asked.created_at).getTime())}</small><p>Invited you to {asked.room_name}</p></div>
            <div className="ask-do"><button className="ask-yes" onClick={() => onJoin(asked.code)}>Join</button><button className="ask-no" onClick={() => onNotNow(asked)}>Not now</button></div>
          </section>
        ) : card ? (
          <section className="ask" aria-label="Verse card">
            <span className="ask-em em" aria-hidden>💌</span>
            <div><small>{card.from.name} · {ago(new Date(card.created_at).getTime())}</small><p>Sent you {chapterName(card.ref)}</p></div>
            <div className="ask-do"><button className="ask-yes" onClick={() => onTogether({ kind: "card", id: card.id })}>Open</button></div>
          </section>
        ) : flameAsk ? (
          <section className="ask" aria-label="Shared flame">
            <span className="ask-em em" aria-hidden>🔥</span>
            <div><small>{person(flameAsk.other)} · {ago(new Date(flameAsk.asked_at).getTime())}</small><p>Asks you to keep a flame together</p></div>
            <div className="ask-do"><button className="ask-yes" onClick={() => onTogether({ kind: "flame", who: flameAsk.other })}>See it</button><button className="ask-no" onClick={() => onQuiet(() => flame(flameAsk.other, "no"))}>Not now</button></div>
          </section>
        ) : readAsk ? (
          <section className="ask" aria-label="Reading together">
            <span className="ask-em em" aria-hidden>🗺️</span>
            <div><small>{readAsk.people.find((p) => p.user_id === readAsk.made_by)?.name ?? "A friend"} · {ago(new Date(readAsk.created_at).getTime())}</small><p>Wants to read {bookName(readAsk.book)} with you</p></div>
            <div className="ask-do"><button className="ask-yes" onClick={() => onTogether({ kind: "read", id: readAsk.id })}>See it</button><button className="ask-no" onClick={() => onQuiet(() => answerReading(readAsk.id, false))}>Not now</button></div>
          </section>
        ) : nudge ? (
          <NudgeIn key={nudge.id} n={nudge} from={d.people[nudge.from_user]} names={names} onYes={() => nudge.kind === "read" ? onRead(nudge) : onAnswer(nudge, nudge.kind === "room" ? "join" : "prayed")} onBack={() => onAnswer(nudge, "back")} onClose={() => onAnswer(nudge, null)} />
        ) : asks[0] && (
          <section className="ask">
            <span className="ask-em em" aria-hidden>🙏</span>
            <div><small>{asks[0].author ? d.people[asks[0].author]?.name ?? "Someone" : "Someone"} asks for prayer</small><p>{asks[0].body}</p></div>
            <div className="ask-do"><button className="ask-yes" onClick={() => pray(asks[0])}>I prayed</button><button className="ask-no" onClick={onAsks}>See all</button></div>
          </section>
        )}
        {shown.filter((x) => !x.here).map(room)}
        {feed.length > SHOW && <button className="link fr-all" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer rooms" : `See all ${feed.length} rooms`}</button>}
        {kind && !feed.length && <section className="card wide"><p className="none">No {KINDS[kind].label.toLowerCase()} rooms right now.</p></section>}
        {!open.length ? <Card title="Who do you want to pray with?" className="wide first">
            <ul className="rows">{([["⛪", "My church or group", "Make a place for your people", onCreateGroup], ["💌", "A friend", "Open a room and send them the link", () => onCreate()], ["🔗", "I have an invite", "Paste the link you were sent", () => setPasting(true)]] as const).map(([em, t, x, f]) => (
              <li key={t}><button className="row" onClick={f}><span className="row-pic em" aria-hidden>{em}</span><span className="row-main wrap"><strong>{t}</strong><small>{x}</small></span><ChevronRight size={20} /></button></li>))}</ul>
          </Card>
          : !all_.length && <section className="card now">
            <strong className="big">No one is in a room</strong>
            <p>Start one, and pray or read together now.</p>
            <button className="ss-primary" onClick={() => onCreate(groups[0]?.id)}><PlusIcon size={20} /> Start a room</button>
          </section>}
        {pasting && <Sheet title="I have an invite" onClose={() => setPasting(false)}><PasteLink onJoin={(k) => { setPasting(false); onJoin(k); }} /></Sheet>}
        <Card title="Your prayers today" icon="🙏" className="wide"><ul className="rows">
          <li><button className="row" onClick={onAlone}><span className="row-pic em" aria-hidden>📖</span><span className="row-main"><strong>{psalm()} and a short prayer</strong><small>{alone ? "You prayed. Read it again" : "Pray on your own"}</small></span>{alone ? <Check size={20} /> : <ChevronRight size={20} />}</button></li>
          {forToday.slice(0, 3).map((p) => <li key={p.id}><button className="row" onClick={() => onPrayed(p.id)}>{p.author && d.people[p.author] ? <Avatar p={d.people[p.author]} size={48} /> : <span className="row-pic em" aria-hidden>🙏</span>}<span className="row-main"><strong>{(p.author && (p.author === uid ? "You" : d.people[p.author]?.name)) || "Anonymous"}</strong><small>{p.body}</small></span><Check size={20} /></button></li>)}
        </ul>{(forToday.length > 3 || prayed.length > forToday.length) && <button className="link" onClick={() => onPrayed("all")}>See all you’ve prayed for</button>}</Card>
        {friends.length > 0 && <Card title="With friends" icon="🤝" className="wide"><p className="ss-note">Tap a friend to nudge them</p><Faces people={friends.slice(0, 20)} resting={d.resting} onPick={onNudge} />
          {tg && <ul className="rows tg-rows">
            {flames.map((f) => <li key={f.other}><button className="row" onClick={() => onTogether({ kind: "flame", who: f.other })}><span className="tg-pic"><Avatar p={d.people[f.other]} size={48} /><i className="em" aria-hidden>🔥</i></span><span className="row-main"><strong>{f.state === "lit" && f.days ? `${n(f.days, "day")} with ${person(f.other)}` : `A flame with ${person(f.other)}`}</strong><small>{flameLine(f, person(f.other))}</small></span><ChevronRight size={20} /></button></li>)}
            {reads.map((r) => { const others = r.people.filter((p) => p.user_id !== uid && p.joined), far = others.filter((p) => p.at > r.at).length; return <li key={r.id}><button className="row" onClick={() => onTogether({ kind: "read", id: r.id })}><span className="row-pic k-study em" aria-hidden>🗺️</span><span className="row-main"><strong>{bookName(r.book)}</strong><small>{r.at >= r.chapters ? "You finished 🎉" : !others.length ? "Waiting for others to join" : `Chapter ${r.at + 1} of ${r.chapters}${far ? ` · ${far === 1 ? others.find((p) => p.at > r.at)!.name : `${far} friends`} ahead` : ""}`}</small></span><ChevronRight size={20} /></button></li>; })}
            <li><button className="row" onClick={() => onTogether({ kind: "menu" })}><span className="row-pic k-quiet" aria-hidden><PlusIcon size={20} /></span><span className="row-main wrap"><strong>Do something together</strong><small>Keep a flame, read a book or send a verse</small></span><ChevronRight size={20} /></button></li>
          </ul>}</Card>}
        {s.now > 0 && <button className="card flame-row" onClick={() => go("you")}>
          <span className="flame-ic"><Flame size={20} fill="currentColor" /></span>
          <span><strong>{n(s.now, "day")}</strong><small>{s.days.has(today) ? "Praying, in a row" : "Pray today to keep it going"}</small></span><ChevronRight size={20} />
        </button>}
        {d.found > 0 && <button className="card flame-row" onClick={onDiscover}>
          <span className="flame-ic find-ic"><Search size={20} /></span>
          <span><strong className="off">Discover</strong><small>Public communities and Bible studies</small></span><ChevronRight size={20} />
        </button>}
      </div>
    </>
  );
}
/* ───────────── communities ───────────── */
function RoomRows({ d, rooms, onOpen }: { d: Lately; rooms: Room[]; onOpen: (id: string) => void }) {
  return <ul className="rows">{rooms.map((r) => {
    const who = d.members.filter((m) => m.room_id === r.id && d.people[m.user_id]), live = r.is_group ? d.live.filter((x) => x.group_id === r.id && x.here.length).length : d.here?.[r.id]?.length ?? 0;
    return <li key={r.id}><button className="row" onClick={() => onOpen(r.id)}>
      <span className={`row-pic em${r.is_group ? "" : ` k-${r.kind}`}`} aria-hidden>{r.is_group ? GROUP_EM : KIND_EM[r.kind]}</span>
      <span className="row-main"><strong>{r.name}</strong><small><i className="dot" style={{ background: r.ended ? "var(--ink-3)" : later(r) ? "var(--c-orange)" : live ? undefined : "var(--ink-3)" }} />{r.ended ? (r.is_group ? "Closed" : "Ended") : later(r) ? `Starts ${when(r.starts_at!)}` : r.is_group ? (live ? `${n(live, "room")} live` : n(who.length, "person", "people")) : live ? `${live} here now` : KINDS[r.kind].label}{r.is_public ? " · Public" : ""}{r.locked && !r.ended ? " · Locked" : ""}</small></span>
      {!r.is_group && <span className="faces">{who.slice(0, 3).map((m) => <Avatar key={m.user_id} p={d.people[m.user_id]} size={32} />)}</span>}<ChevronRight size={16} /></button></li>;
  })}</ul>;
}
/** for a link that opened somewhere else */
function PasteLink({ onJoin }: { onJoin: (code: string) => void }) {
  const [link, setLink] = useState(""), [bad, setBad] = useState(false);
  return (
    <>
      <form className="rm-code" onSubmit={(e) => { e.preventDefault(); const k = keyIn(link); setBad(!k); if (k) { setLink(""); onJoin(k); } }}>
        <input value={link} onChange={(e) => { setLink(e.target.value); setBad(false); }} placeholder="Paste it here" aria-label="Invite link" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        <button type="submit" disabled={!link.trim()}>Join</button>
      </form>
      {bad ? <small className="rm-err" role="alert">That doesn’t look like a Dwell invite link. Copy the whole link and paste it again.</small> : <small>Tapping a link works too. Pasting is for when it opens somewhere else.</small>}
    </>
  );
}
function RoomsTab({ d, onOpen, onCreate, onCreateGroup, onJoin, onFind, found, setFound }: P & { onJoin: (code: string) => void; onFind: (r: PublicRoom) => void; found: boolean; setFound: (v: boolean) => void }) {
  const [past, setPast] = useState(false);
  const open = d.rooms.filter((r) => !r.ended), ended = d.rooms.filter((r) => r.ended), groups = open.filter((r) => r.is_group), rooms = open.filter((r) => !r.is_group && !r.group_id);
  const live = d.live.filter((r) => r.here.length).length;
  return (
    <>
      <header className="top"><h1>Communities</h1><button className="round card-btn" onClick={onCreateGroup} aria-label="Create a community"><PlusIcon size={20} /></button></header>
      <div className="ss-seg"><button className={found ? "" : "on"} aria-pressed={!found} onClick={() => setFound(false)}>Yours</button><button className={found ? "on" : ""} aria-pressed={found} onClick={() => setFound(true)}>Discover</button></div>
      {found ? <Discover onFind={onFind} onOpen={onOpen} onCreate={() => onCreate("anyone")} /> : <>
        {groups.length > 0 && <p className="say small"><E>{GROUP_EM}</E>{n(groups.length, "community", "communities")}<span>{live ? "," : "."}</span>{live > 0 && <> <E>🏡</E>{n(live, "room")} <span>live now.</span></>}</p>}
        <div className="deck">
          {groups.length ? <Card title="Your communities" icon={GROUP_EM}><RoomRows d={d} rooms={groups} onOpen={onOpen} /><button className="ss-secondary" onClick={onCreateGroup}><PlusIcon size={20} /> Create a community</button></Card>
            : <section className="card now"><strong className="big">Gather your people</strong><p>A community is for your church, small group or family. Invite them once, and they can join every room you open together.</p><button className="ss-primary" onClick={onCreateGroup}><PlusIcon size={20} /> Create a community</button>{d.found > 0 && <button className="link" onClick={() => setFound(true)}>Find a public one</button>}</section>}
          {rooms.length > 0 && <Card title="Other rooms" icon="🏡"><RoomRows d={d} rooms={rooms} onOpen={onOpen} /></Card>}
          <Card title="Got an invite link?" icon="💌">
            <PasteLink onJoin={onJoin} />
          </Card>
          {ended.length > 0 && <Card title="Ended" icon="🍂" more={<button className="link" aria-expanded={past} onClick={() => setPast(!past)}>{past ? "Hide" : `Show ${ended.length}`}</button>}>{past && <RoomRows d={d} rooms={ended} onOpen={onOpen} />}</Card>}
        </div>
      </>}
    </>
  );
}

/* ───────────── prayer requests ───────────── */
const asksOf = (d: Lately) => { const open = new Set(d.rooms.filter((r) => !r.ended).map((r) => r.id)); return d.prayers.filter((p) => open.has(p.room_id)); };
/** the requests I prayed for that are still there, the latest first */
const prayedFor = (d: Lately) => d.prayers.filter((p) => d.prayedAt.has(p.id)).sort((a, b) => d.prayedAt.get(b.id)! - d.prayedAt.get(a.id)!);
function Asks({ d, uid, onOpen, pray, only }: P & { only?: number[] }) {
  const asks = only ? only.flatMap((id) => d.prayers.find((p) => p.id === id) ?? []) : asksOf(d), roomName = (id: string) => d.rooms.find((r) => r.id === id)?.name ?? "";
  if (!asks.length) return <p className="none">When someone in your communities or rooms asks for prayer, it shows here.</p>;
  return (
        <div className="deck one">
          {asks.map((p) => (
            <section key={p.id} className="card request">
              <header>{p.author ? <Avatar p={d.people[p.author]} size={40} /> : <span className="rm-av anon" style={{ width: 40, height: 40 }}><HandsPraying size={20} /></span>}<span><strong>{p.author === uid ? "You" : p.author ? d.people[p.author]?.name ?? "Someone" : "Anonymous"}</strong><small>{ago(new Date(p.created_at).getTime())}</small></span></header>
              <p>{p.body}</p>
              <footer><button className={`rm-prayed${d.prayed.has(p.id) ? " on" : ""}`} aria-pressed={d.prayed.has(p.id)} onClick={() => pray(p)}><HandsPraying size={20} fill={d.prayed.has(p.id) ? "currentColor" : undefined} /> {d.prayed.has(p.id) ? "You prayed" : "I prayed"}</button>
                <button className="link" onClick={() => onOpen(p.room_id)}>{roomName(p.room_id)}</button></footer>
            </section>
          ))}
        </div>
  );
}
function Week({ d, uid }: { d: Lately; uid: string }) {
  const [back, setBack] = useState(0);
  const start = addDays(weekOf(Date.now()), -7 * back), end = addDays(start, 7), before = addDays(start, -7);
  const mine = d.events.filter((e) => e.who === uid), inside = mine.filter((e) => e.t >= start && e.t < end), prior = mine.filter((e) => e.t >= before && e.t < start);
  const count = (l: Event[], k: Kind) => l.filter((e) => e.kind === k).length;
  const known = before >= d.since, diff = count(inside, "prayed") - count(prior, "prayed");
  const day = (t: number) => new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });
  return (
    <>
      <div className="week-nav"><strong><E>📅</E>{back === 0 ? "This week" : back === 1 ? "Last week" : `${day(start)} to ${day(addDays(end, -1))}`}</strong>
        <button className="round" onClick={() => setBack(back + 1)} disabled={before < d.since} aria-label="The week before"><ChevronLeft size={20} /></button><button className="round" onClick={() => setBack(back - 1)} disabled={!back} aria-label="The week after"><ChevronRight size={20} /></button></div>
      <p className="say small"><span>You prayed for</span> <E>🙏</E>{n(count(inside, "prayed"), "request")}{known && diff !== 0 && <><span>, {diff > 0 ? "up" : "down"} by</span> {Math.abs(diff)}</>}<span>, and shared</span> <E>🕊️</E>{count(inside, "asked")}<span>.</span></p>
      <div className="deck">
        <Card>
          <div className="chart-head"><small>Your days, 12 AM to 12 AM</small><h2>Every day of the week</h2></div>
          <div className="chart">
            <div className="chart-axis"><span /><div>{["12 AM", "6 AM", "12 PM", "6 PM", "12 AM"].map((x, i) => <small key={i}>{x}</small>)}</div></div>
            {Array.from({ length: 7 }, (_, i) => { const a = addDays(start, i), b = addDays(start, i + 1), l = inside.filter((e) => e.t >= a && e.t < b); return (
              <div key={i} className="chart-row"><small>{new Date(a).toLocaleDateString([], { weekday: "short" })}</small>
                <div className="lane" role="img" aria-label={l.length ? KINDS_OF.map((k) => `${WHAT[k].label} ${count(l, k)}`).join(", ") : "Quiet"}>{l.map((e, j) => <i key={j} style={{ left: `${((e.t - a) / (b - a)) * 96}%`, background: WHAT[e.kind].color }} />)}</div></div>); })}
          </div>
          <Legend />
        </Card>
        <Card title="All together" icon="🗓️">
          <ul className="rows">{KINDS_OF.map((k) => { const x = count(inside, k), y = x - count(prior, k), I = k === "prayed" ? HandsPraying : k === "asked" ? PlusIcon : Pencil; return (
            <li key={k} className="row"><span className="row-ic" style={{ background: WHAT[k].color }}><I size={20} /></span><span className="row-main"><strong>{WHAT[k].label}</strong><small>{!known ? "\u00a0" : y === 0 ? "Same as the week before" : <>{y > 0 ? <ArrowUp size={16} /> : <ArrowFewer size={16} />}{Math.abs(y)} {y > 0 ? "more" : "fewer"} than the week before</>}</small></span><strong>{x}</strong></li>); })}</ul>
          <small>Requests you share without your name aren’t counted here.</small>
        </Card>
      </div>
    </>
  );
}

/* ───────────── people ───────────── */
function PeopleTab({ d, uid, onOpen, onNudge, onTogether, onCreateGroup }: P) {
  const [all, setAll] = useState(false);
  const [who, setWho] = useState<string | null>(null);
  const today = dayOf(Date.now()), days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const list = useMemo(() => Object.values(d.people).filter((p) => d.friends.has(p.user_id))
    .map((p) => { const ev = d.events.filter((e) => e.who === p.user_id); return { p, ev, last: ev[0] as Event | undefined, week: ev.filter((e) => e.t >= addDays(dayOf(Date.now()), -6)) }; })
    .sort((a, b) => (b.last?.t ?? 0) - (a.last?.t ?? 0)), [d, uid]);
  const lately = list.filter((x) => x.last && x.last.t > Date.now() - 2 * DAY);
  const peak = Math.max(1, ...list.flatMap((x) => days.map((t) => x.week.filter((e) => dayOf(e.t) === t).length)));
  const chosen = list.find((x) => x.p.user_id === who), groups = d.rooms.filter((r) => r.is_group && !r.ended);
  if (!list.length) return <><header className="top"><h1>People</h1></header><div className="deck"><section className="card now"><strong className="big">No friends here yet</strong>
    {groups[0] ? <><p>Share the link to {groups[0].name}. Whoever joins it shows here, and you can nudge each other.</p><button className="ss-primary" onClick={() => onOpen(groups[0].id)}>Open {groups[0].name}</button></>
      : <><p>People you share a private room or community with show here, and you can nudge each other.</p><button className="ss-primary" onClick={onCreateGroup}><PlusIcon size={20} /> Create a community</button></>}</section></div></>;
  return (
    <>
      <header className="top"><h1>People</h1><button className="chip big" onClick={() => onNudge()}><span className="em" aria-hidden>👋</span> Nudge</button></header>
      <div className="deck">
        {lately.length > 0 && <Card title="Around lately" icon="📍"><ul className="around">{lately.map(({ p, last }) => (
          <li key={p.user_id}><button onClick={() => setWho(p.user_id)}><span className="ring" style={{ borderColor: WHAT[last!.kind].color }}><Avatar p={p} size={72} /></span><strong>{p.name}</strong><small>{WHAT[last!.kind].label}<br />{ago(last!.t)}</small></button></li>))}</ul></Card>}
        <Card title="Last 7 days" icon="🗓️" more={list.length > 6 && <button className="link" onClick={() => setAll(!all)}>{all ? "Show fewer" : `See all ${list.length}`}</button>}>
          <ul className="rows">{list.slice(0, all ? undefined : 6).map(({ p, last, week }) => (
            <li key={p.user_id}><button className="row" onClick={() => setWho(p.user_id)}><Avatar p={p} size={48} />
              <span className="row-main"><strong>{p.name}</strong><small>{last ? <><i className="dot" style={{ background: WHAT[last.kind].color }} />{WHAT[last.kind].did} {ago(last.t)}</> : "Nothing shared yet"}</small></span>
              <span className="wk7"><span aria-hidden>{days.map((t) => <i key={t}>{KINDS_OF.map((k) => { const x = week.filter((e) => e.kind === k && dayOf(e.t) === t).length; return x ? <b key={k} style={{ height: `${(x / peak) * 100}%`, background: WHAT[k].color }} /> : null; })}</i>)}</span><small>{n(week.length, "time")}</small></span><ChevronRight size={16} /></button></li>))}</ul>
          <Legend />
        </Card>
      </div>
      {chosen && <Sheet title={chosen.p.name} onClose={() => setWho(null)}>
        <div className="rm-preview"><Avatar p={chosen.p} size={96} />{chosen.p.bio && <p>{chosen.p.bio}</p>}</div>
        <button className="ss-primary" onClick={() => { setWho(null); onNudge(chosen.p.user_id); }}><span className="em" aria-hidden>👋</span> Nudge {chosen.p.name}</button>
        {d.together && <div className="tg-do">{([["🔥", "Flame", { kind: "flame", who: chosen.p.user_id }], ["🗺️", "Read", { kind: "newread", who: chosen.p.user_id }], ["💌", "Verse", { kind: "send", who: chosen.p.user_id }]] as [string, string, Open][]).map(([em, l, o]) => <button key={l} onClick={() => { setWho(null); onTogether(o); }}><span className="em" aria-hidden>{em}</span>{l}</button>)}</div>}
        <RoomRows d={d} rooms={d.rooms.filter((r) => d.members.some((m) => m.room_id === r.id && m.user_id === who))} onOpen={onOpen} />
        <RemindersSwitch key={chosen.p.user_id} from={chosen.p.user_id} title={`Nudges from ${chosen.p.name}`} note="Turn off to stop them nudging you" />
      </Sheet>}
    </>
  );
}

/* ───────────── you ───────────── */
function You({ d, uid, me, onAlone, onAsks, onTogether, onReports, onSettings }: P & { onReports: () => void; onSettings: () => void }) {
  const s = streak(d, uid), today = dayOf(Date.now()), mine = d.events.filter((e) => e.who === uid);
  const c = (k: Kind) => mine.filter((e) => e.kind === k).length, groups = d.rooms.filter((r) => !r.ended && r.is_group);
  const met = new Set(d.members.map((m) => m.user_id).filter((u) => u !== uid)).size;
  const badges: [string, string, string, number, number][] = [
    ["First prayer", "Pray today", "🙏", s.days.size, 1], ["Open heart", "Share a request", "🕊️", c("asked"), 1], ["Host", "Create a room", "🏡", d.rooms.filter((r) => r.host === uid).length, 1],
    ["Gathered", "Meet 5 people", "🤝", met, 5], ["Faithful", "Pray 7 days in a row", "🔥", s.best, 7], ["Intercessor", "Pray for 25 requests", "🌅", c("prayed"), 25],
  ];
  const got = badges.filter((b) => b[3] >= b[4]).length;
  const [week, setWeek] = useState(false), asks = asksOf(d), left = asks.filter((p) => p.author !== uid && !d.prayed.has(p.id)).length;
  if (week) return <><header className="top"><button className="round card-btn" onClick={() => setWeek(false)} aria-label="Back to You"><ChevronLeft size={20} /></button></header><Week d={d} uid={uid} /></>;
  return (
    <>
      <header className="top"><h1>You</h1><button className="round card-btn" onClick={onSettings} aria-label="Settings"><SettingsIcon size={20} /></button></header>
      <section className="me">
        <span className="me-place" aria-hidden />
        <span className="me-face"><Avatar p={me} size={144} /></span>
        <span className="chip l"><E>{GROUP_EM}</E>{n(groups.length, "community", "communities")}</span><span className="chip r"><E>🙏</E>{n(c("prayed"), "prayer")}</span>
        <h2>{me.name}</h2><p>{me.bio || "Add a short line in Settings"}</p>
      </section>
      <div className="deck">
        {d.reports !== null && <button className="card flame-row wide" onClick={onReports}>
          <span className="flame-ic flag-ic"><Flag size={32} /></span>
          <span><strong className="off">Reports</strong><small>{d.reports ? `${n(d.reports, "report")} to read` : "Nothing to read"}</small></span><ChevronRight size={20} />
        </button>}
        <Card title="Streak" icon="🔥">
          <div className="streak"><strong>{n(s.now, "day")}</strong><p>Praying, in a row</p>
            <ol>{Array.from({ length: 7 }, (_, i) => { const t = addDays(today, i - 6), on = s.days.has(t); return <li key={t} className={on ? "on" : t === today ? "open" : ""}><Flame size={32} fill={on || t !== today ? "currentColor" : undefined} /><small>{new Date(t).toLocaleDateString([], { weekday: "short" })}</small></li>; })}</ol></div>
          <dl><div><dt>Current</dt><dd>{n(s.now, "day")}</dd></div><div><dt>Best</dt><dd>{n(s.best, "day")}</dd></div><div><dt>In all</dt><dd>{n(s.days.size, "day")}</dd></div></dl>
          {!s.days.has(today) && <button className="ss-secondary" onClick={onAlone}><HandsPraying size={20} /> Pray with {psalm()}</button>}
        </Card>
        <Card className="wide links"><ul className="rows">
          <li><button className="row" onClick={onAsks}><span className="row-pic em" aria-hidden>🙏</span><span className="row-main"><strong>Prayer requests</strong><small>{left ? `${left} to pray for` : asks.length ? "You’ve prayed for them all" : "None right now"}</small></span><ChevronRight size={20} /></button></li>
          <li><button className="row" onClick={() => { setWeek(true); document.querySelector(".home")?.scrollTo(0, 0); }}><span className="row-pic k-quiet em" aria-hidden>🗓️</span><span className="row-main"><strong>Your week</strong><small>When you prayed, asked and wrote</small></span><ChevronRight size={20} /></button></li>
          {d.together && <li><button className="row" onClick={() => onTogether({ kind: "cards" })}><span className="row-pic k-study em" aria-hidden>💌</span><span className="row-main"><strong>Verse cards</strong><small>{d.together.cards.length ? `${n(d.together.cards.length, "card")} from friends` : "Verses friends send you"}</small></span><ChevronRight size={20} /></button></li>}
        </ul></Card>
        <Card title="Badges" icon="🏅" more={<small>{got} of {badges.length}</small>}>
          <ul className="badges">{badges.map(([name, how, em, x, goal]) => (
            <li key={name} className={x >= goal ? "on" : ""}><Medal em={em} /><strong>{name}</strong><small>{x >= goal ? "Earned" : goal > 1 ? `${x} of ${goal}` : how}</small></li>))}</ul>
        </Card>
      </div>
    </>
  );
}
const Medal = ({ em }: { em: string }) => <span className="medal" aria-hidden><svg viewBox="0 0 64 64" width="72" height="72"><path className="m-tail" d="m20 44-3 17 8-4 5 5 2-10 2 10 5-5 8 4-3-17z" /><path className="m-rim" d="M32 3 56 17v28L32 59 8 45V17z" strokeLinejoin="round" /><path className="m-in" d="M32 11 49 21v20L32 51 15 41V21z" /></svg><span className="em">{em}</span></span>;
