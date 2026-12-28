"use client";
/** Home, once you are in: Today, Rooms, Prayer, People and You, along a bar at the bottom. */
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { Avatar, CreateSheet, Sheet, when } from "./Rooms";
import { Discover, KIND_EM } from "./Discover";
import { ChevronLeft, ChevronRight, Headphones, Flame, HandsPraying, HouseLine, Pencil, PlusIcon, SettingsIcon, SquaresFour, UserIcon, Users, ArrowUp, ArrowFewer, Bell, Search, Flag, type Icon } from "./icons";
import { RemindSheet, ReadSheet, RemindersSwitch, chapterName } from "./Remind";
import { finish, type Reminder } from "@/lib/remind";
import { keyIn, putAway, type Invite } from "@/lib/invite";
import type { Translation } from "@/lib/passage";
import { KINDS, setPrayed, why, type Person, type Prayer, type PublicRoom, type Room, type RoomKind } from "@/lib/rooms";
import { useLately, streak, dayOf, addDays, weekOf, ago, span, WHAT, DAY, type Event, type Kind, type Lately } from "@/lib/activity";

export type HomeTab = "today" | "rooms" | "prayer" | "people" | "you";
const TABS: [HomeTab, string, Icon][] = [["today", "Today", HouseLine], ["rooms", "Rooms", SquaresFour], ["prayer", "Prayer", HandsPraying], ["people", "People", Users], ["you", "You", UserIcon]];
const KINDS_OF = Object.keys(WHAT) as Kind[];
const n = (x: number, one: string, many = one + "s") => `${x} ${x === 1 ? one : many}`;
const later = (r: Room) => (r.starts_at && new Date(r.starts_at).getTime() > Date.now() ? new Date(r.starts_at).getTime() : 0);
/** "Ann", "Ann and Ben", "Ann, Ben and 3 others" */
const list = (ps: Person[]) => ps.length > 2 ? `${ps[0].name}, ${ps[1].name} and ${n(ps.length - 2, "other")}` : ps.map((p) => p.name).join(" and ");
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

type P = { d: Lately; uid: string; me: Person; go: (t: HomeTab) => void; onOpen: (id: string) => void; onCreate: (open?: boolean) => void; onDiscover: () => void; pray: (p: Prayer) => void; onRemind: (who?: string) => void; onRead: (r: Reminder) => void; onFinish: (r: Reminder) => void };

export default function Home({ uid, me, tr, tab, setTab, onOpen, onJoin, onFind, onReports, onSettings, create, onCreateShown }: {
  uid: string; me: Person; tr: Translation; tab: HomeTab; setTab: (t: HomeTab) => void; onOpen: (id: string) => void; onJoin: (code: string) => void; onFind: (r: PublicRoom) => void; onReports: () => void; onSettings: () => void; create?: boolean; onCreateShown?: () => void;
}) {
  const { d, err, refresh } = useLately(uid);
  const [creating, setCreating] = useState<false | "private" | "public">(create ? "private" : false);
  const [found, setFound] = useState(false);                          // Rooms: yours, or Discover
  useEffect(() => { if (create) { setCreating("private"); onCreateShown?.(); } }, [create]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const [reminding, setReminding] = useState<{ who?: string } | null>(null);
  const [reading, setReading] = useState<Reminder | null>(null);
  // done with one reminder: the same ask from other friends goes with it
  const onFinish = async (r: Reminder) => {
    setBad(""); setReading(null);
    try { await finish(d!.reminders.filter((x) => x.kind === r.kind && x.passage === r.passage).map((x) => x.id)); await refresh(); } catch (e) { setBad(why(e)); }
  };
  const onNotNow = async (i: Invite) => { setBad(""); try { await putAway(i.room_id); await refresh(); } catch (e) { setBad(why(e)); } };
  const friends = d ? Object.values(d.people).filter((p) => d.friends.has(p.user_id)).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const go = (t: HomeTab) => { setTab(t); document.querySelector(".home")?.scrollTo(0, 0); };
  const props = d && { d, uid, me, go, onOpen, onCreate: (open?: boolean) => setCreating(open === true ? "public" : "private"), onDiscover: () => { setFound(true); go("rooms"); }, pray, onFinish, onRead: setReading, onRemind: (who?: string) => setReminding({ who }) };
  return (
    <div className="home has-tabs" aria-label="Dwell">
      {tab === "today" && <Sky />}
      <main className="page" key={tab}>
        {(err || bad) && <p className="rm-err card pad" role="alert">{bad || err}</p>}
        {!props ? !err && <div className="rm-empty"><span className="rm-dot-pulse" /></div>
          : tab === "today" ? <Today {...props} onFind={onFind} onJoin={onJoin} onNotNow={onNotNow} /> : tab === "rooms" ? <RoomsTab {...props} onJoin={onJoin} onFind={onFind} found={found} setFound={setFound} />
          : tab === "prayer" ? <PrayerTab {...props} /> : tab === "people" ? <PeopleTab {...props} /> : <You {...props} onReports={onReports} onSettings={onSettings} />}
        {!props && err && <button className="ss-secondary" onClick={onSettings}>Settings</button>}
      </main>
      <nav className="tabs glass" aria-label="Main">
        {TABS.map(([k, l, I]) => <button key={k} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}><I size={24} fill={tab === k ? "currentColor" : undefined} /><small>{l}</small></button>)}
      </nav>
      {reminding && <RemindSheet people={friends} first={reminding.who} tr={tr} onClose={() => setReminding(null)} />}
      {reading && <ReadSheet passage={reading.passage!} tr={tr} onClose={() => setReading(null)} onDone={() => onFinish(reading)} />}
      {creating && <CreateSheet open={creating === "public"} onClose={() => setCreating(false)} onMade={(r) => { setCreating(false); onOpen(r.id); }} />}
    </div>
  );
}

/* ───────────── today ───────────── */
/** the people in a room, gathered around the first of them; past five, how many more */
function Cluster({ people, total }: { people: (Pick<Person, "avatar"> & { user_id: string; look?: unknown })[]; total: number }) {
  if (!people.length) return null;
  const few = people.slice(0, total > 5 ? 4 : 5), more = total - few.length;
  return <span className={`cluster c${few.length + (more > 0 ? 1 : 0)}`} aria-hidden>{few.map((p, i) => <Avatar key={p.user_id} p={p} size={i ? 36 : 56} />)}{more > 0 && <i>+{more}</i>}</span>;
}
function Today({ d, uid, me, go, onFind, onJoin, onNotNow, onOpen, onCreate, onDiscover, pray, onRemind, onRead, onFinish }: P & { onFind: (r: PublicRoom) => void; onJoin: (key: string) => void; onNotNow: (i: Invite) => void }) {
  const today = dayOf(Date.now()), mine = d.events.filter((e) => e.who === uid && e.kind === "prayed"), open = d.rooms.filter((r) => !r.ended);
  const next = open.filter(later).sort((a, b) => later(a) - later(b))[0];
  const [kind, setKind] = useState<RoomKind | null>(null), [all, setAll] = useState(false);
  const asks = d.prayers.filter((p) => p.author !== uid && !d.prayed.has(p.id) && open.some((r) => r.id === p.room_id));
  const mineToday = mine.filter((e) => e.t >= today).length, words = d.events.filter((e) => e.kind === "said" && e.t >= today).length;
  const asked = d.invites[0];
  const nudge = d.reminders[0], from = nudge ? [...new Set(d.reminders.filter((r) => r.kind === nudge.kind && r.passage === nudge.passage).map((r) => d.people[r.from_user]?.name ?? "A friend"))] : [];
  const names = from.length > 2 ? `${from[0]} and ${from.length - 1} others` : from.join(" and ");
  const s = streak(d.events, uid);
  // rooms with people in them first (mine, then public ones), then those starting within a day, then the ones used last
  const face = (id: string) => d.people[id];
  const feed = [
    ...open.map((r) => {
      const inside = (d.here?.[r.id] ?? []).filter((id) => id !== uid && face(id)).map(face), at = later(r);
      const used = Math.max(new Date(r.created_at).getTime(), d.events.find((e) => e.room === r.id)?.t ?? 0);
      return { id: r.id, r, here: inside.length, faces: inside.length ? inside : d.members.filter((m) => m.room_id === r.id && m.user_id !== uid && face(m.user_id)).map((m) => face(m.user_id)),
        host: r.host === uid ? undefined : face(r.host)?.name, pub: r.is_public, line: inside.length ? `${list(inside)} ${inside.length > 1 ? "are" : "is"} here` : at ? (at - Date.now() < DAY ? `Starts in ${span(at - Date.now())}` : `Starts ${when(r.starts_at!)}`) : d.here ? "No one here right now" : "Open", at, tap: () => onOpen(r.id),
        rank: inside.length ? (r.is_public ? 1 : 0) : at && at - Date.now() < DAY ? 3 : at ? 5 : 4, sort: inside.length ? -inside.length : at || -used };
    }),
    ...d.busy.filter((r) => !d.rooms.some((x) => x.id === r.id)).map((r) => ({ id: r.id, r, here: r.here, faces: [{ user_id: r.host, avatar: r.host_avatar ?? "dove", look: r.host_look }], host: r.host_name ?? "Someone", pub: true, line: `${n(r.here, "person", "people")} here now`, at: 0, tap: () => onFind(r), rank: 2, sort: -r.here })),
  ].filter((x) => !kind || x.r.kind === kind).sort((a, b) => a.rank - b.rank || a.sort - b.sort);
  const live = feed.filter((x) => x.here).length, SHOW = Math.max(4, Math.min(live, 6)), shown = all ? feed : feed.slice(0, SHOW);
  const room = (x: (typeof feed)[number]) => (
    <button key={x.id} className={`card fr${x.here ? " fr-on" : ""}`} onClick={x.tap}>
      <span className="fr-main">
        <small className="fr-kind"><E>{KIND_EM[x.r.kind]}</E> {x.host ?? KINDS[x.r.kind].label}{x.pub && " · Public"}</small>
        <strong>{x.r.name}</strong>
        <small className="fr-line"><i className="dot" style={{ background: x.here ? undefined : x.at ? "var(--c-orange)" : "var(--ink-3)" }} />{x.line}</small>
        {x.here > 0 && <span className="fr-go">Join <ChevronRight size={16} /></span>}
      </span>
      <Cluster people={x.faces} total={x.here || x.faces.length} />
    </button>
  );
  const said: [string, string][] = [];
  if (mineToday) said.push(["🙏", `You prayed for ${n(mineToday, "request")}`]); else if (asks.length) said.push(["🙏", `${n(asks.length, "request")} to pray for`]);
  if (words) said.push(["💬", n(words, "message")]);
  if (!said.length) said.push(next && dayOf(later(next)) === today ? ["🕯️", `${next.name} at ${when(next.starts_at!)}`] : ["🏡", `${n(open.length, "room")} open`]);
  return (
    <>
      <header className="top">
        <button className="top-me" onClick={() => go("you")} aria-label="You"><Avatar p={me} size={48} /></button>
        <button className="chip big" onClick={() => onCreate()}><PlusIcon size={20} /> New room</button>
      </header>
      {!open.length ? <h1 className="say">Welcome, {me.name}<span>. Create a</span> <E>🏡</E>room <span>or open an</span> <E>💌</E>invite<span> from a friend.</span></h1> : <h1 className="say">
        <span>Today: </span>{said.map(([em, text], i) => <Fragment key={em}>{i > 0 && <span>{i === said.length - 1 ? " and " : ", "}</span>}<E>{em}</E>{text}</Fragment>)}<span>.</span>
      </h1>}
      {open.length + d.busy.length > 1 && <div className="picks" role="group" aria-label="Kind of room">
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
        ) : nudge ? (
          <section className="ask" aria-label="Reminder">
            <span className="ask-em em" aria-hidden>{nudge.kind === "pray" ? "🙏" : "📖"}</span>
            <div><small>{names} · {ago(new Date(nudge.created_at).getTime())}</small><p>{nudge.kind === "pray" ? "Reminded you to pray" : `Reminded you to read ${chapterName(nudge.passage!)}`}</p></div>
            <div className="ask-do">{nudge.kind === "pray" ? <button className="ask-yes" onClick={() => onFinish(nudge)}>I prayed</button> : <button className="ask-yes" onClick={() => onRead(nudge)}>Read it</button>}
              {nudge.kind === "pray" && asks.length > 0 ? <button className="ask-no" onClick={() => go("prayer")}>See requests</button> : <button className="ask-no" onClick={() => onFinish(nudge)}>Dismiss</button>}</div>
          </section>
        ) : asks[0] && (
          <section className="ask">
            <span className="ask-em em" aria-hidden>🙏</span>
            <div><small>{asks[0].author ? d.people[asks[0].author]?.name ?? "Someone" : "Someone"} asks for prayer</small><p>{asks[0].body}</p></div>
            <div className="ask-do"><button className="ask-yes" onClick={() => pray(asks[0])}>I prayed</button><button className="ask-no" onClick={() => go("prayer")}>See all</button></div>
          </section>
        )}
        {shown.filter((x) => !x.here).map(room)}
        {feed.length > SHOW && <button className="link fr-all" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer rooms" : `See all ${feed.length} rooms`}</button>}
        {kind && !feed.length && <section className="card wide"><p className="none">No {KINDS[kind].label.toLowerCase()} rooms yet.</p></section>}
        {!open.length && !kind && <section className="card now">
            <strong className="big">Your first room</strong>
            <p>Create one and send its link to people you know.</p>
            <button className="ss-primary" onClick={() => onCreate()}><PlusIcon size={20} /> Create a room</button>
            <button className="link" onClick={() => go("rooms")}>I have an invite link</button>
        </section>}
        <button className="card flame-row" onClick={() => go("you")}>
          <span className="flame-ic"><Flame size={32} fill="currentColor" /></span>
          <span>{s.now ? <strong>{n(s.now, "day")}</strong> : <strong className="off">Start a streak</strong>}<small>{s.now ? "Praying for someone, in a row" : "Pray for one request today"}</small></span><ChevronRight size={20} />
        </button>
        <button className="card flame-row" onClick={onDiscover}>
          <span className="flame-ic find-ic"><Search size={32} /></span>
          <span><strong className="off">Discover rooms</strong><small>Join a public Bible study or prayer</small></span><ChevronRight size={20} />
        </button>
        <button className="card flame-row" onClick={() => onRemind()}>
          <span className="flame-ic bell"><Bell size={32} fill="currentColor" /></span>
          <span><strong className="off">Remind friends</strong><small>To pray, or read a chapter</small></span><ChevronRight size={20} />
        </button>
      </div>
    </>
  );
}
/* ───────────── rooms ───────────── */
function RoomRows({ d, rooms, onOpen }: { d: Lately; rooms: Room[]; onOpen: (id: string) => void }) {
  return <ul className="rows">{rooms.map((r) => {
    const who = d.members.filter((m) => m.room_id === r.id && d.people[m.user_id]);
    return <li key={r.id}><button className="row" onClick={() => onOpen(r.id)}>
      <span className={`row-pic em k-${r.kind}`} aria-hidden>{KIND_EM[r.kind]}</span>
      <span className="row-main"><strong>{r.name}</strong><small><i className="dot" style={{ background: r.ended ? "var(--ink-3)" : later(r) ? "var(--c-orange)" : undefined }} />{r.ended ? "Ended" : later(r) ? `Starts ${when(r.starts_at!)}` : KINDS[r.kind].label}{r.is_public ? " · Public" : ""}{r.locked && !r.ended ? " · Locked" : ""}</small></span>
      <span className="faces">{who.slice(0, 3).map((m) => <Avatar key={m.user_id} p={d.people[m.user_id]} size={32} />)}</span><ChevronRight size={16} /></button></li>;
  })}</ul>;
}
function RoomsTab({ d, onOpen, onCreate, onJoin, onFind, found, setFound }: P & { onJoin: (code: string) => void; onFind: (r: PublicRoom) => void; found: boolean; setFound: (v: boolean) => void }) {
  const [past, setPast] = useState(false);
  const [link, setLink] = useState(""), [bad, setBad] = useState(false);
  const open = d.rooms.filter((r) => !r.ended && !later(r)), up = d.rooms.filter((r) => !r.ended && later(r)).sort((a, b) => later(a) - later(b)), ended = d.rooms.filter((r) => r.ended);
  return (
    <>
      <header className="top"><h1>Rooms</h1><button className="round card-btn" onClick={() => onCreate(found)} aria-label="Create a room"><PlusIcon size={20} /></button></header>
      <div className="ss-seg"><button className={found ? "" : "on"} aria-pressed={!found} onClick={() => setFound(false)}>Your rooms</button><button className={found ? "on" : ""} aria-pressed={found} onClick={() => setFound(true)}>Discover</button></div>
      {found ? <Discover onFind={onFind} onOpen={onOpen} onCreate={() => onCreate(true)} /> : <>
        <p className="say small"><E>🏡</E>{n(open.length, "room")} <span>open, and</span> <E>🕯️</E>{n(up.length, "room")} <span>starting later.</span></p>
        <div className="deck">
          <Card title="Open now" icon="🏡">{open.length ? <RoomRows d={d} rooms={open} onOpen={onOpen} /> : <p className="none">No open rooms yet.</p>}
            <button className="ss-primary" onClick={() => onCreate()}><PlusIcon size={20} /> Create a room</button></Card>
          {up.length > 0 && <Card title="Upcoming" icon="🕯️"><RoomRows d={d} rooms={up} onOpen={onOpen} /></Card>}
          <Card title="Got an invite link?" icon="💌">
            <form className="rm-code" onSubmit={(e) => { e.preventDefault(); const k = keyIn(link); setBad(!k); if (k) { setLink(""); onJoin(k); } }}>
              <input value={link} onChange={(e) => { setLink(e.target.value); setBad(false); }} placeholder="Paste it here" aria-label="Invite link" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
              <button type="submit" disabled={!link.trim()}>Join</button>
            </form>
            {bad ? <small className="rm-err" role="alert">That doesn’t look like a Dwell invite link. Copy the whole link and paste it again.</small> : <small>Tapping a link works too. Pasting is for when it opens somewhere else.</small>}
          </Card>
          {ended.length > 0 && <Card title="Ended" icon="🍂" more={<button className="link" aria-expanded={past} onClick={() => setPast(!past)}>{past ? "Hide" : `Show ${ended.length}`}</button>}>{past && <RoomRows d={d} rooms={ended} onOpen={onOpen} />}</Card>}
        </div>
      </>}
    </>
  );
}

/* ───────────── prayer ───────────── */
function PrayerTab({ d, uid, onOpen, pray }: P) {
  const [show, setShow] = useState<"asks" | "week">("asks");
  const open = new Set(d.rooms.filter((r) => !r.ended).map((r) => r.id)), roomName = (id: string) => d.rooms.find((r) => r.id === id)?.name ?? "";
  const asks = d.prayers.filter((p) => open.has(p.room_id)), left = asks.filter((p) => p.author !== uid && !d.prayed.has(p.id)).length;
  return (
    <>
      <header className="top"><h1>Prayer</h1></header>
      <div className="ss-seg"><button className={show === "asks" ? "on" : ""} aria-pressed={show === "asks"} onClick={() => setShow("asks")}>Requests</button><button className={show === "week" ? "on" : ""} aria-pressed={show === "week"} onClick={() => setShow("week")}>Your week</button></div>
      {show === "week" ? <Week d={d} uid={uid} /> : <>
        <p className="say small"><E>🙏</E>{n(asks.length, "request")} <span>in your rooms,</span> <E>🌅</E>{left} <span>you haven’t prayed for yet.</span></p>
        <div className="deck one">
          {!asks.length && <Card><p className="none">When someone in your rooms shares a request, it shows here.</p></Card>}
          {asks.map((p) => (
            <section key={p.id} className="card request">
              <header>{p.author ? <Avatar p={d.people[p.author]} size={40} /> : <span className="rm-av anon" style={{ width: 40, height: 40 }}><HandsPraying size={20} /></span>}<span><strong>{p.author === uid ? "You" : p.author ? d.people[p.author]?.name ?? "Someone" : "Anonymous"}</strong><small>{ago(new Date(p.created_at).getTime())}</small></span></header>
              <p>{p.body}</p>
              <footer><button className={`rm-prayed${d.prayed.has(p.id) ? " on" : ""}`} aria-pressed={d.prayed.has(p.id)} onClick={() => pray(p)}><HandsPraying size={20} fill={d.prayed.has(p.id) ? "currentColor" : undefined} /> {d.prayed.has(p.id) ? "You prayed" : "I prayed"}</button>
                <button className="link" onClick={() => onOpen(p.room_id)}>{roomName(p.room_id)}</button></footer>
            </section>
          ))}
        </div>
      </>}
    </>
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
function PeopleTab({ d, uid, onOpen, onRemind }: P) {
  const [all, setAll] = useState(false);
  const [who, setWho] = useState<string | null>(null);
  const today = dayOf(Date.now()), days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const list = useMemo(() => Object.values(d.people).filter((p) => d.friends.has(p.user_id))
    .map((p) => { const ev = d.events.filter((e) => e.who === p.user_id); return { p, ev, last: ev[0] as Event | undefined, week: ev.filter((e) => e.t >= addDays(dayOf(Date.now()), -6)) }; })
    .sort((a, b) => (b.last?.t ?? 0) - (a.last?.t ?? 0)), [d, uid]);
  const lately = list.filter((x) => x.last && x.last.t > Date.now() - 2 * DAY);
  const peak = Math.max(1, ...list.flatMap((x) => days.map((t) => x.week.filter((e) => dayOf(e.t) === t).length)));
  const chosen = list.find((x) => x.p.user_id === who);
  if (!list.length) return <><header className="top"><h1>People</h1></header><Card><p className="none">People you share a private room with show here. Invite someone to one of your rooms.</p></Card></>;
  return (
    <>
      <header className="top"><h1>People</h1><button className="chip big" onClick={() => onRemind()}><Bell size={20} /> Remind</button></header>
      <div className="deck">
        {lately.length > 0 && <Card title="Around lately" icon="📍"><ul className="around">{lately.map(({ p, last }) => (
          <li key={p.user_id}><button onClick={() => setWho(p.user_id)}><span className="ring" style={{ borderColor: WHAT[last!.kind].color }}><Avatar p={p} size={72} /></span><strong>{p.name}</strong><small>{WHAT[last!.kind].label}<br />{ago(last!.t)}</small></button></li>))}</ul></Card>}
        <Card title="Last 7 days" icon="🗓️" more={list.length > 6 && <button className="link" onClick={() => setAll(!all)}>{all ? "Show fewer" : `See all ${list.length}`}</button>}>
          <ul className="rows">{list.slice(0, all ? undefined : 6).map(({ p, last, week }) => (
            <li key={p.user_id}><button className="row" onClick={() => setWho(p.user_id)}><Avatar p={p} size={48} />
              <span className="row-main"><strong>{p.name}</strong><small>{last ? <><i className="dot" style={{ background: WHAT[last.kind].color }} />{WHAT[last.kind].did} {ago(last.t)}</> : "Nothing shared yet"}</small></span>
              <span className="mini"><span aria-hidden>{days.map((t) => <i key={t}>{KINDS_OF.map((k) => { const x = week.filter((e) => e.kind === k && dayOf(e.t) === t).length; return x ? <b key={k} style={{ height: `${(x / peak) * 100}%`, background: WHAT[k].color }} /> : null; })}</i>)}</span><small>{n(week.length, "time")}</small></span><ChevronRight size={16} /></button></li>))}</ul>
          <Legend />
        </Card>
      </div>
      {chosen && <Sheet title={chosen.p.name} onClose={() => setWho(null)}>
        <div className="rm-preview"><Avatar p={chosen.p} size={96} />{chosen.p.bio && <p>{chosen.p.bio}</p>}</div>
        <button className="ss-primary" onClick={() => { setWho(null); onRemind(chosen.p.user_id); }}><Bell size={20} /> Remind {chosen.p.name}</button>
        <RoomRows d={d} rooms={d.rooms.filter((r) => d.members.some((m) => m.room_id === r.id && m.user_id === who))} onOpen={onOpen} />
        <RemindersSwitch key={chosen.p.user_id} from={chosen.p.user_id} title={`Reminders from ${chosen.p.name}`} note="Turn off to stop them reminding you" />
      </Sheet>}
    </>
  );
}

/* ───────────── you ───────────── */
function You({ d, uid, me, go, onReports, onSettings }: P & { onReports: () => void; onSettings: () => void }) {
  const s = streak(d.events, uid), today = dayOf(Date.now()), mine = d.events.filter((e) => e.who === uid);
  const c = (k: Kind) => mine.filter((e) => e.kind === k).length, open = d.rooms.filter((r) => !r.ended);
  const met = new Set(d.members.map((m) => m.user_id)).size - 1;
  const badges: [string, string, string, number, number][] = [
    ["First prayer", "Pray for a request", "🙏", c("prayed"), 1], ["Open heart", "Share a request", "🕊️", c("asked"), 1], ["Host", "Create a room", "🏡", d.rooms.filter((r) => r.host === uid).length, 1],
    ["Gathered", "Share rooms with 5 people", "🤝", met, 5], ["Faithful", "Pray 7 days in a row", "🔥", s.best, 7], ["Intercessor", "Pray for 25 requests", "🌅", c("prayed"), 25],
  ];
  const got = badges.filter((b) => b[3] >= b[4]).length;
  return (
    <>
      <header className="top"><h1>You</h1><button className="round card-btn" onClick={onSettings} aria-label="Settings"><SettingsIcon size={20} /></button></header>
      <section className="me">
        <span className="me-place" aria-hidden />
        <span className="me-face"><Avatar p={me} size={144} /></span>
        <span className="chip l"><E>🏡</E>{n(open.length, "room")}</span><span className="chip r"><E>🙏</E>{n(c("prayed"), "prayer")}</span>
        <h2>{me.name}</h2><p>{me.bio || "Add a short line in Settings"}</p>
      </section>
      <div className="deck">
        {d.reports !== null && <button className="card flame-row wide" onClick={onReports}>
          <span className="flame-ic flag-ic"><Flag size={32} /></span>
          <span><strong className="off">Reports</strong><small>{d.reports ? `${n(d.reports, "report")} to read` : "Nothing to read"}</small></span><ChevronRight size={20} />
        </button>}
        <Card title="Streak" icon="🔥">
          <div className="streak"><strong>{n(s.now, "day")}</strong><p>Praying for someone, in a row</p>
            <ol>{Array.from({ length: 7 }, (_, i) => { const t = addDays(today, i - 6), on = s.days.has(t); return <li key={t} className={on ? "on" : t === today ? "open" : ""}><Flame size={32} fill={on || t !== today ? "currentColor" : undefined} /><small>{new Date(t).toLocaleDateString([], { weekday: "short" })}</small></li>; })}</ol></div>
          <dl><div><dt>Current</dt><dd>{n(s.now, "day")}</dd></div><div><dt>Best</dt><dd>{n(s.best, "day")}</dd></div><div><dt>In all</dt><dd>{n(s.days.size, "day")}</dd></div></dl>
          {!s.days.has(today) && <button className="ss-secondary" onClick={() => go("prayer")}>Pray for a request</button>}
        </Card>
        <Card title="Badges" icon="🏅" more={<small>{got} of {badges.length}</small>}>
          <ul className="badges">{badges.map(([name, how, em, x, goal]) => (
            <li key={name} className={x >= goal ? "on" : ""}><Medal em={em} /><strong>{name}</strong><small>{x >= goal ? "Earned" : goal > 1 ? `${x} of ${goal}` : how}</small></li>))}</ul>
        </Card>
      </div>
    </>
  );
}
const Medal = ({ em }: { em: string }) => <span className="medal" aria-hidden><svg viewBox="0 0 64 64" width="72" height="72"><path className="m-tail" d="m20 44-3 17 8-4 5 5 2-10 2 10 5-5 8 4-3-17z" /><path className="m-rim" d="M32 3 56 17v28L32 59 8 45V17z" strokeLinejoin="round" /><path className="m-in" d="M32 11 49 21v20L32 51 15 41V21z" /></svg><span className="em">{em}</span></span>;
