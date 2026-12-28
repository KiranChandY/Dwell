"use client";
/**
 * Dwell: invite-only rooms for prayer, Bible study and quiet time.
 * Honest wording throughout: people pray and read together here; the app never promises more than that.
 * Safety is enforced by the database (see lib/rooms.ts); this screen adds report, block, and the host's tools.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  AvDove, AvOlive, AvLamp, AvFish, AvAnchor, AvWheat, AvMountain, AvStar, AvBoat, AvVine, AvScroll, AvSunrise,
  HandsPraying, LockIcon, LockOpen, Prohibit, PlusIcon, SignOut, ChatText, DoorOpen, SpeakerSlash, SpeakerHigh,
  CalendarBlank, LinkIcon, MapTrifold, Send, Trash2, Users, Flag, MoreHorizontal, Share2, Check, X,
  ChevronLeft, ChevronRight, BookOpenText, Moon, Bell, Mic, MicOff, Headphones, PhoneX, type Icon,
} from "./icons";
import { SignIn } from "./SignIn";
import { Logo } from "./Logo";
import LivingRoom from "./LivingRoom";
import AvatarMaker from "./AvatarMaker";
import RoomWorld, { type Bus } from "./RoomWorld";
import VoiceBar from "./VoiceBar";
import RoomSheet, { useNarrow, type Snap } from "./RoomSheet";
import { useVoice } from "@/lib/voice";
import { cleanLook, faceSrc, lookOf, PEOPLE, type Look } from "@/lib/avatar";
import { STYLES, preview, type Style, type SpotKind } from "@/lib/roomworld";
import { BOOKS } from "@/lib/books.mjs";
import { refLabel } from "@/lib/refs.mjs";
import { getPassage, type Verse, type Translation } from "@/lib/passage";
import {
  KINDS, useMe, saveMe, myRooms, createRoom, previewRoom, joinRoom, leaveRoom, setRoom, removeMember, muteMember,
  roomNotify, setRoomNotify, setRoomStart, callRoom,
  sendMessage, removeMessage, addPrayer, removePrayer, setPrayed, report, blocked, block, useRoom, why,
  type AvatarKey, type Person, type Room, type RoomKind, type Preview, type Prayer, type Message,
} from "@/lib/rooms";

const AV: Record<AvatarKey, Icon> = {
  dove: AvDove, olive: AvOlive, lamp: AvLamp, fish: AvFish, anchor: AvAnchor, wheat: AvWheat,
  mountain: AvMountain, star: AvStar, boat: AvBoat, vine: AvVine, scroll: AvScroll, sunrise: AvSunrise,
};
const AV_HUE: Record<AvatarKey, string> = {
  dove: "#4FB8EA", olive: "#7fb069", lamp: "#f2b84b", fish: "#3aa6b9", anchor: "#6c8ebf", wheat: "#d9a441",
  mountain: "#8d99ae", star: "#f4c95d", boat: "#5aa9e6", vine: "#6aa84f", scroll: "#c49a6c", sunrise: "#FC734D",
};
const KIND_ICON: Record<RoomKind, Icon> = { prayer: HandsPraying, study: BookOpenText, quiet: Moon };
const REASONS: [string, string][] = [
  ["harassment", "Harassment or bullying"], ["scam", "Scam, money or contact requests"], ["inappropriate", "Inappropriate content"],
  ["false-teaching", "Misleading or harmful teaching"], ["minor-safety", "A child may be at risk"], ["other", "Something else"],
];

export function Avatar({ p, size = 36 }: { p?: (Pick<Person, "avatar"> & { look?: unknown }) | null; size?: number }) {
  const look = cleanLook(p?.look);
  if (look) return <span className="rm-av face" style={{ width: size, height: size }}><img src={faceSrc(look)} alt="" /></span>;
  const k = (p?.avatar ?? "dove") as AvatarKey;
  const I = AV[k] ?? AvDove;
  return <span className="rm-av" style={{ width: size, height: size, ["--h" as string]: AV_HUE[k] }}><I size={Math.round(size * 0.5)} /></span>;
}

/** "john 3:16", "1 cor 13", "Ps 23" -> "John.3.16", "1Cor.13.1", "Ps.23.1" */
export function typedRef(s: string): string | null {
  const m = /^\s*([1-3]?\s*[a-z][a-z .]*?)\s*(\d+)(?:\s*[:.]\s*(\d+))?\s*$/i.exec(s);
  if (!m) return null;
  const q = m[1].replace(/[\s.]/g, "").toLowerCase();
  if (!q) return null;
  const flat = (x: string) => x.replace(/\s/g, "").toLowerCase();
  const b = BOOKS.find((x) => flat(x.name) === q || x.osis.toLowerCase() === q) ?? BOOKS.find((x) => flat(x.name).startsWith(q));
  if (!b) return null;
  return `${b.osis}.${Number(m[2])}.${m[3] ? Number(m[3]) : 1}`;
}
const label = (osis: string) => { try { return refLabel(osis); } catch { return osis; } };
const when = (iso: string) => {
  const d = new Date(iso), now = new Date();
  const t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return d.toDateString() === now.toDateString() ? t : `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${t}`;
};
const inviteLink = (code: string) => `${location.origin}/#room/${code}`;

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return createPortal(
    <div className="ss-wrap" onClick={onClose}>
      <div className="ss glass-2" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="ss-head"><strong>{title}</strong><button className="round inner" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ───────────── profile ───────────── */
export function ProfileForm({ me, done, cancel }: { me: Person | null; done: () => void; cancel?: () => void }) {
  const [name, setName] = useState(me?.name ?? "");
  const avatar: AvatarKey = me?.avatar ?? "dove";
  const [look, setLook] = useState<Look>(() => cleanLook(me?.look) ?? lookOf(Math.floor(Math.random() * PEOPLE.length)));
  const [bio, setBio] = useState(me?.bio ?? "");
  const [age, setAge] = useState(!!me);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ok = name.trim().length >= 1 && name.trim().length <= 40 && bio.length <= 80 && age;
  const save = async () => {
    setBusy(true); setErr("");
    try { await saveMe({ name, avatar, bio, look }); done(); } catch (e) { setErr(why(e)); } finally { setBusy(false); }
  };
  return (
    <div className="rm-form">
      <div className="rm-field"><span>Your character</span><AvatarMaker look={look} onChange={setLook} name={name.trim() || "You"} /></div>
      <label className="rm-field"><span>Name others will see</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="First name is enough" autoComplete="given-name" /></label>
      <label className="rm-field"><span>A short line <em>{bio.length}/80</em></span>
        <input value={bio} maxLength={80} onChange={(e) => setBio(e.target.value)} placeholder="e.g. Learning to pray more" /></label>
      {!me && (
        <label className="rm-check"><input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} />
          <span>I am 13 or older. I will keep contact details, links and money out of rooms.</span></label>
      )}
      <p className="ss-note">Only people in your rooms can see your profile. There are no private messages.</p>
      {err && <p className="rm-err" role="alert">{err}</p>}
      <div className="rm-actions">
        {cancel && <button className="ss-secondary" onClick={cancel}>Cancel</button>}
        <button className="ss-primary" disabled={!ok || busy} onClick={save}>{busy ? "Saving…" : me ? "Save" : "Continue"}</button>
      </div>
    </div>
  );
}

/** where a passage can be seen on the map: Bible Atlas, the sister app the rooms began in */
export const ATLAS = process.env.NEXT_PUBLIC_ATLAS_URL || "https://bible-atlas-murex.vercel.app";
const openAtlas = (ref: string) => { window.open(`${ATLAS}/#read/${ref}`, "_blank", "noopener"); };

/* ───────────── the screen ───────────── */
export default function Rooms({ code, clearCode, intent, clearIntent, onSettings, tr }: {
  code: string | null; clearCode: () => void; intent?: "create" | null; clearIntent?: () => void;
  onSettings: () => void; tr: Translation;
}) {
  const { ready, signedIn, uid, me } = useMe();
  const [roomId, setRoomId] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState<string | null>(null);

  // a link to a room ("#room/ABCD2345") opens its preview
  useEffect(() => { if (code) { setJoinCode(code.toUpperCase()); setRoomId(null); } }, [code]);
  // the address shows the open room, so a reload or a shared link comes back to it
  const openRoom = (id: string | null) => { setRoomId(id); if (!id && /^#room\//.test(location.hash)) history.replaceState(null, "", location.pathname); };

  if (roomId && uid) {
    return <RoomView key={roomId} id={roomId} uid={uid} me={me} tr={tr} hidden={false}
      onBack={() => openRoom(null)} onFollow={openAtlas} onReturn={() => {}} onDismiss={() => openRoom(null)} />;
  }

  if (ready && signedIn && me) return (
    <>
      <Lobby me={me} onOpen={openRoom} onJoin={setJoinCode} onSettings={onSettings} create={intent === "create"} onCreateShown={clearIntent} />
      {joinCode && (
        <JoinSheet code={joinCode} onClose={() => { setJoinCode(null); clearCode(); }} onIn={(id) => { setJoinCode(null); clearCode(); openRoom(id); }} />
      )}
    </>
  );
  // "Create a room" from a shortcut opens the room maker once you are signed in and have a character
  return (
    <Home style="chapel" top={ready && signedIn && <button className="round glass" onClick={onSettings} aria-label="Settings"><MoreHorizontal size={20} /></button>}>
      {!ready ? <div className="rm-empty"><span className="rm-dot-pulse" /></div> : !signedIn ? (
        <>
          <section className="hero">
            <div className="hero-words">
              <h1>Pray and read the Bible together</h1>
              <p>Walk into a small, invite-only room as your own character. Share prayer requests, read a passage verse by verse, and talk.</p>
            </div>
            <div className="panel glass-2">
              <h2>Come in</h2>
              <SignIn />
            </div>
          </section>
          <Promises />
        </>
      ) : (
        <section className="hero hero-make">
          <div className="hero-words">
            <h1>Make your character</h1>
            <p>This is who people see when you walk in. You can change it any time.</p>
          </div>
          <div className="panel glass-2"><ProfileForm me={null} done={() => {}} /></div>
        </section>
      )}
    </Home>
  );
}

/** the home screen's frame: a living room across the whole width, the header over it, and the rest of the page in its light */
function Home({ style, me, top, children }: { style: Style; me?: Person | null; top?: ReactNode; children: ReactNode }) {
  return (
    <div className="home" data-place={style} aria-label="Dwell">
      <LivingRoom style={style} me={cleanLook(me?.look)} />
      <header className="home-top"><span className="glass home-logo"><Logo /></span>{top}</header>
      <main className="home-main">{children}</main>
    </div>
  );
}

function Promises() {
  return (
    <ul className="promise">
      <li><HandsPraying size={32} /><strong>Pray for each other</strong><span>Share a request, and see when someone has prayed for you.</span></li>
      <li><BookOpenText size={32} /><strong>Read together</strong><span>The host leads, and the passage changes on every screen.</span></li>
      <li><LockIcon size={32} /><strong>Safe by design</strong><span>Invite-only, no private messages, and no links, phone numbers or money requests.</span></li>
    </ul>
  );
}

/* ───────────── your rooms, create, join ───────────── */
const starts = (r: Room) => (r.starts_at && new Date(r.starts_at) > new Date() ? new Date(r.starts_at).getTime() : 0);
const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };
const styleOf = (r?: Room | null) => (r?.style && r.style in STYLES ? r.style : "chapel") as Style;

function Lobby({ me, onOpen, onJoin, onSettings, create, onCreateShown }: { me: Person; onOpen: (id: string) => void; onJoin: (code: string) => void; onSettings: () => void; create?: boolean; onCreateShown?: () => void }) {
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [creating, setCreating] = useState(!!create);
  useEffect(() => { if (create) { setCreating(true); onCreateShown?.(); } }, [create]); // eslint-disable-line react-hooks/exhaustive-deps
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { myRooms().then(setRooms).catch((e) => { setRooms([]); setErr(why(e)); }); }, []);
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const active = (rooms ?? []).filter((r) => !r.ended);
  const past = (rooms ?? []).filter((r) => r.ended);
  // the room to walk into first: the next one starting within a day, or the first of yours. Its picture is the page's
  const soon = active.filter((r) => starts(r) && starts(r) - Date.now() < 864e5).sort((a, b) => starts(a) - starts(b))[0];
  const first = soon ?? active[0];
  const rest = active.filter((r) => r !== first);
  const make = (cls: string) => <button className={cls} onClick={() => setCreating(true)}><PlusIcon size={20} /> Create a room</button>;
  return (
    <Home style={styleOf(first)} me={me} top={<button className="round glass home-me" onClick={onSettings} aria-label="Settings"><Avatar p={me} size={48} /></button>}>
      <section className="hero">
        <div className="hero-words">
          <h1>{greeting()}, {me.name}</h1>
          {rooms !== null && !first && <p>You have no rooms yet. Create one and share its code with friends, family or your small group.</p>}
        </div>
        <div className="hero-side">
          {rooms === null ? <div className="panel glass-2 rm-empty"><span className="rm-dot-pulse" /></div> : first && (
            <div className="panel glass-2 first-room">
              <RoomFacts r={first} />
              <h2>{first.name}</h2>
              <button className="ss-primary" onClick={() => onOpen(first.id)}><DoorOpen size={20} /> Walk in</button>
            </div>
          )}
          {rooms !== null && <div className="panel glass start">
            {make(first ? "ss-secondary" : "ss-primary")}
            <form className="rm-code" onSubmit={(e) => { e.preventDefault(); if (clean.length === 8) onJoin(clean); }}>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Have a code?" maxLength={12} aria-label="Room code" autoCapitalize="characters" spellCheck={false} />
              <button type="submit" disabled={clean.length !== 8}>Join</button>
            </form>
          </div>}
          {err && <p className="rm-err panel glass-2">{err}</p>}
        </div>
      </section>

      {rest.length > 0 && <section className="shelf"><h2>Your other rooms</h2><div className="room-cards">{rest.map((r) => (
        <button key={r.id} className="room-card" onClick={() => onOpen(r.id)}>
          <img src={preview(styleOf(r))} alt="" loading="lazy" />
          <span className="glass"><strong>{r.name}</strong><RoomFacts r={r} /></span>
        </button>
      ))}</div></section>}
      {past.length > 0 && <section className="shelf"><h3>Ended</h3><div className="rm-list">{past.slice(0, 10).map((r) => (
        <button key={r.id} className="rm-row" onClick={() => onOpen(r.id)}><span><strong>{r.name}</strong><RoomFacts r={r} /></span><ChevronRight size={20} /></button>
      ))}</div></section>}
      <p className="ss-note home-foot">Prayer requests are seen only by the people in the room and disappear after 30 days. Report anything that worries you; the host can remove people.</p>
      {creating && <CreateSheet onClose={() => setCreating(false)} onMade={(r) => { setCreating(false); onOpen(r.id); }} />}
    </Home>
  );
}

/** what a room is for, and when it starts, on one small line */
function RoomFacts({ r }: { r: Room }) {
  const I = KIND_ICON[r.kind];
  return <small className="facts"><I size={20} /> {KINDS[r.kind].label}{starts(r) ? ` · ${when(r.starts_at!)}` : ""}{r.locked && !r.ended ? " · Locked" : ""}</small>;
}

function CreateSheet({ onClose, onMade }: { onClose: () => void; onMade: (r: Room) => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<RoomKind>("prayer");
  const [style, setStyle] = useState<Style>("chapel");
  const [later, setLater] = useState(false);
  const [at, setAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [made, setMade] = useState<Room | null>(null);
  const ok = name.trim().length >= 2 && (!later || (at && new Date(at) > new Date()));
  const go = async () => {
    setBusy(true); setErr("");
    try { setMade(await createRoom(name.trim(), kind, later ? new Date(at) : null, style)); } catch (e) { setErr(why(e)); } finally { setBusy(false); }
  };
  if (made) return <Sheet title="Your room is ready" onClose={() => onMade(made)}><InviteBox code={made.code} name={made.name} /><button className="ss-primary" onClick={() => onMade(made)}>Go to the room</button></Sheet>;
  return (
    <Sheet title="Create a room" onClose={onClose}>
      <label className="rm-field"><span>Room name</span>
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tuesday prayer with the family" autoFocus /></label>
      <div className="rm-field"><span>What is it for?</span>
        <div className="rm-kinds">
          {(Object.keys(KINDS) as RoomKind[]).map((k) => {
            const I = KIND_ICON[k];
            return <button key={k} className={kind === k ? "on" : ""} onClick={() => setKind(k)} aria-pressed={kind === k}>
              <I size={20} /><strong>{KINDS[k].label}</strong><small>{KINDS[k].sub}</small></button>;
          })}
        </div>
      </div>
      <div className="rm-field"><span>The room</span><StylePicker value={style} onPick={setStyle} /></div>
      <div className="rm-field"><span>When</span>
        <div className="ss-seg"><button className={!later ? "on" : ""} onClick={() => setLater(false)}>Now</button><button className={later ? "on" : ""} onClick={() => setLater(true)}>Later</button></div>
        {later && <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} aria-label="Start time" />}
      </div>
      {err && <p className="rm-err" role="alert">{err}</p>}
      <button className="ss-primary" disabled={!ok || busy} onClick={go}>{busy ? "Creating…" : "Create room"}</button>
    </Sheet>
  );
}

function StylePicker({ value, onPick }: { value: Style; onPick: (s: Style) => void }) {
  return (
    <div className="rm-styles" role="radiogroup" aria-label="Room style">
      {(Object.keys(STYLES) as Style[]).map((k) => (
        <button key={k} role="radio" aria-checked={value === k} className={value === k ? "on" : ""} onClick={() => onPick(k)}>
          <span className="rm-style-pic"><img src={preview(k)} alt="" /></span>
          <strong>{STYLES[k].label}</strong><small>{STYLES[k].sub}</small>
        </button>
      ))}
    </div>
  );
}

function InviteBox({ code, name }: { code: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const url = inviteLink(code);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* not allowed */ } };
  const share = async () => { try { await navigator.share({ title: name, text: `Join "${name}" on Dwell. Code: ${code}`, url }); } catch { copy(); } };
  return (
    <div className="rm-invite">
      <small>Invite code</small>
      <strong className="rm-code-big">{code.slice(0, 4)} {code.slice(4)}</strong>
      <p className="ss-note">Only people with this code or link can join. Share it with people you know.</p>
      <div className="ss-actions">
        <button className="ss-secondary" onClick={copy}>{copied ? <><Check size={20} /> Copied</> : <><LinkIcon size={20} /> Copy link</>}</button>
        <button className="ss-secondary" onClick={share}><Share2 size={20} /> Share</button>
      </div>
    </div>
  );
}

function JoinSheet({ code, onClose, onIn }: { code: string; onClose: () => void; onIn: (id: string) => void }) {
  const [p, setP] = useState<Preview | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { previewRoom(code).then(setP).catch(() => setP(null)); }, [code]);
  // already in it (for example, opened from a notification): go straight in
  useEffect(() => { if (p?.joined) onIn(p.id); }, [p]); // eslint-disable-line react-hooks/exhaustive-deps
  const join = async () => {
    if (p?.joined) { onIn(p.id); return; }
    setBusy(true); setErr("");
    try { onIn(await joinRoom(code)); } catch (e) { setErr(why(e)); } finally { setBusy(false); }
  };
  const I = p ? KIND_ICON[p.kind] : HandsPraying;
  return (
    <Sheet title="Join a room" onClose={onClose}>
      {p === undefined ? <div className="rm-empty"><span className="rm-dot-pulse" /></div>
        : p === null ? <p className="rm-muted">No room has the code {code}. Check the code and try again.</p>
        : (
          <>
            <div className="rm-preview">
              <span className={`rm-kind big k-${p.kind}`}><I size={24} /></span>
              <strong>{p.name}</strong>
              <small>{KINDS[p.kind].label} · hosted by {p.host_name ?? "someone"} · {p.members} {p.members === 1 ? "person" : "people"}</small>
              {p.starts_at && new Date(p.starts_at) > new Date() && <small><CalendarBlank size={16} /> Starts {when(p.starts_at)}</small>}
            </div>
            {p.ended ? <p className="rm-muted">This room has ended.</p>
              : p.locked && !p.joined ? <p className="rm-muted">The host has locked this room. No one new can join right now.</p>
              : <p className="ss-note">People in the room will see your name, character and short line.</p>}
            {err && <p className="rm-err" role="alert">{err}</p>}
            <button className="ss-primary" disabled={busy || p.ended || (p.locked && !p.joined)} onClick={join}>{p.joined ? "Open the room" : busy ? "Joining…" : "Join"}</button>
          </>
        )}
    </Sheet>
  );
}

/* ───────────── a room ───────────── */
type Target = { kind: "message"; m: Message } | { kind: "prayer"; p: Prayer } | { kind: "person"; uid: string };

type Tab = "voice" | "passage" | "chat" | "prayer";
/** one button in the room's dock: an icon over a short label, with a count when there is something new */
function DockBtn({ on, onClick, icon, label: text, badge = 0, dot, live }: { on: boolean; onClick: () => void; icon: ReactNode; label: string; badge?: number; dot?: boolean; live?: boolean }) {
  return (
    <button className={`rm-dock-btn${on ? " on" : ""}${live ? " live" : ""}`} onClick={onClick} aria-pressed={on}
      aria-label={badge ? `${text}, ${badge}${dot ? " new" : ""}` : text}>
      <span className="rm-dock-ic">{icon}{badge > 0 && <b className={dot ? "new" : ""}>{badge > 99 ? "99+" : badge}</b>}</span>
      <small>{text}</small>
    </button>
  );
}

function RoomView({ id, uid, me, tr, hidden, onBack, onFollow, onReturn, onDismiss }: {
  id: string; uid: string; me: Person | null; tr: Translation; hidden: boolean;
  onBack: () => void; onFollow: (ref: string) => void; onReturn: () => void; onDismiss: () => void;
}) {
  const R = useRoom(id, uid);
  const [tab, setTab] = useState<Tab>("chat");
  const narrow = useNarrow();
  const [panel, setPanel] = useState(false);                       // the panel over the room: closed, the room fills the screen
  const [styling, setStyling] = useState(false);
  const [menu, setMenu] = useState(false);
  const [people, setPeopleOpen] = useState(false);
  const [invite, setInvite] = useState(false);
  const [timing, setTiming] = useState(false);
  const [snap, setSnap] = useState<Snap>("mid");
  const dock = useRef<HTMLElement>(null);
  const dockH = () => { const d = dock.current; return d ? Math.max(0, window.innerHeight - d.getBoundingClientRect().top + 6) : 96; };
  const inset = useRef({ now: 96, mid: 96 });                       // how much of the room the panel (or the dock) covers
  const onInset = useMemo(() => (now: number, mid: number) => { const d = dockH(); inset.current = { now: Math.max(now, d), mid: Math.max(mid, d) }; }, []);
  useEffect(() => { if (!panel || !narrow) { const t = window.setTimeout(() => { const d = dockH(); inset.current = { now: d, mid: d }; }, 30); return () => window.clearTimeout(t); } }, [panel, narrow]);
  const openTab = (k: Tab) => { setTab(k); setPanel(true); };
  // chat read so far: messages from others after this one are new
  const [seen, setSeen] = useState(0);
  const [notifyOn, setNotifyOn] = useState<boolean | null>(null);
  const [act, setAct] = useState<Target | null>(null);
  const [reporting, setReporting] = useState<Target | null>(null);
  const [toast, setToast] = useState("");
  const [, bump] = useState(0);
  const blockedSet = useMemo(() => blocked(), [act, reporting]); // eslint-disable-line react-hooks/exhaustive-deps
  const room = R.room;
  const isHost = !!room && room.host === uid;
  const myRow = R.members.find((m) => m.user_id === uid);
  // voice: never play people I blocked or the host muted; muted by the host, I can only listen
  const silenced = useMemo(() => new Set([...blockedSet, ...R.members.filter((m) => m.muted).map((m) => m.user_id)]), [blockedSet, R.members]);
  const V = useVoice(id, uid, room?.host ?? null, silenced, !!myRow?.muted);
  useEffect(() => { if (room?.ended && V.status === "on") V.leave(); }, [room?.ended]); // eslint-disable-line react-hooks/exhaustive-deps

  // talking to people you meet: walk up to someone and ask; they say yes or not now. Only the people in a
  // nearby talk hear each other. Walk away (or they do) and it ends.
  const bus = useRef<Bus>({ send: null });
  const [near, setNear] = useState<{ near: string[]; around: string[] }>({ near: [], around: [] });
  const [ask, setAsk] = useState<{ from: string; group: string } | null>(null);       // someone is asking me
  const [asking, setAsking] = useState<{ to: string; group: string } | null>(null);   // I am asking someone
  const [skip, setSkip] = useState<Set<string>>(new Set());                          // "not now", until they walk away
  const askingRef = useRef(asking); askingRef.current = asking;
  const inNear = V.status === "on" && V.meta.group !== "all";
  const partners = Object.keys(V.present).filter((u) => u !== uid);
  const talkIn = (group: string) => { if (V.status === "on") V.setGroup(group); else V.join(false, group); };
  const onBus = (ev: string, p: Record<string, unknown>) => {
    const from = p.from as string;
    if (blockedSet.has(from)) { if (ev === "ask") bus.current.send?.("reply", { to: from, ok: false }); return; }
    if (ev === "ask" && typeof p.group === "string") setAsk({ from, group: p.group });
    if (ev === "ask-cancel") setAsk((a) => (a?.from === from ? null : a));
    if (ev === "reply") {
      const a = askingRef.current; if (!a || a.to !== from) return;
      setAsking(null);
      if (!p.ok) { setSkip((x) => new Set(x).add(from)); say(`${R.people[from]?.name ?? "They"} can’t talk right now`); if (V.meta.group === a.group && !partners.length) V.leave(); }
    }
  };
  const startAsk = (to: string) => {
    const group = inNear ? V.meta.group : `n-${uid.slice(0, 6)}-${Date.now().toString(36)}`;
    setAsking({ to, group }); talkIn(group);
    bus.current.send?.("ask", { to, group });
  };
  const cancelAsk = () => { const a = asking; if (!a) return; bus.current.send?.("ask-cancel", { to: a.to }); setAsking(null); if (!partners.length && V.meta.group === a.group) V.leave(); };
  const answer = (ok: boolean) => {
    const a = ask; if (!a) return; setAsk(null);
    bus.current.send?.("reply", { to: a.from, ok });
    if (ok) talkIn(a.group); else setSkip((x) => new Set(x).add(a.from));
  };
  // an unanswered ask lapses after 20 seconds
  useEffect(() => { if (!asking) return; const t = window.setTimeout(() => { setSkip((x) => new Set(x).add(asking.to)); say(`No answer from ${R.people[asking.to]?.name ?? "them"}`); cancelAsk(); }, 20000); return () => window.clearTimeout(t); }, [asking]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!ask) return; const t = window.setTimeout(() => setAsk(null), 20000); return () => window.clearTimeout(t); }, [ask]);
  useEffect(() => { if (ask && !near.around.includes(ask.from)) setAsk(null); }, [near, ask]);
  // "not now" lasts until the person has walked away
  useEffect(() => { setSkip((x) => { const n = new Set([...x].filter((u) => near.around.includes(u))); return n.size === x.size ? x : n; }); }, [near]);
  // the talk ends a few seconds after everyone in it has walked apart (or left)
  const had = useRef(false);
  useEffect(() => { if (!inNear) had.current = false; else if (partners.length) had.current = true; }, [inNear, partners.length]);
  const apart = inNear && !asking && (partners.length ? partners.every((u) => !near.around.includes(u)) : had.current);
  useEffect(() => { if (!apart) return; const t = window.setTimeout(() => { V.leave(); say("You walked apart, so the talk ended"); }, 5000); return () => window.clearTimeout(t); }, [apart]); // eslint-disable-line react-hooks/exhaustive-deps
  const nearby = !ask && !asking && !(V.status === "on" && V.meta.group === "all") && !room?.ended
    ? near.near.find((u) => !skip.has(u) && !partners.includes(u) && R.members.some((m) => m.user_id === u)) : undefined;
  const say = (s: string) => { setToast(s); window.setTimeout(() => setToast(""), 2600); };
  useEffect(() => { roomNotify(id).then(setNotifyOn).catch(() => {}); }, [id]);
  const tryDo = async (f: () => Promise<unknown>, ok?: string) => { try { await f(); if (ok) say(ok); R.refresh(); } catch (e) { say(why(e)); } };

  // the host moves the passage: anyone following on the map moves with it
  const lastPassage = useRef<string | null>(null);
  useEffect(() => {
    if (!room?.passage) return;
    if (hidden && lastPassage.current && lastPassage.current !== room.passage) onFollow(room.passage);
    lastPassage.current = room.passage;
  }, [room?.passage, hidden, onFollow]);

  // a host who opens a study room with no passage yet starts at John 1:1
  useEffect(() => {
    if (room && isHost && room.kind !== "prayer" && !room.passage && !room.ended) setRoom(room.id, { passage: "John.1.1" }).catch(() => {});
  }, [room, isHost]);

  useEffect(() => { if (room) setTab(room.kind === "prayer" ? "prayer" : "passage"); }, [room?.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  // on a wide screen the panel starts open beside the room; on a phone the room starts full screen
  useEffect(() => { if (!narrow) setPanel(true); }, [narrow]);
  const lastId = R.messages.reduce((m, x) => Math.max(m, x.id), 0);
  const reading = panel && tab === "chat";
  useEffect(() => { if (reading) setSeen(lastId); }, [reading, lastId]);
  useEffect(() => { if (lastId && !seen) setSeen(lastId); }, [lastId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (R.gone) {
    return hidden ? null : (
      <div className="home"><main className="home-main gone">
        <header className="ss-head"><button className="round inner" onClick={onBack} aria-label="Back"><ChevronLeft size={20} /></button><strong>Room</strong></header>
        <p className="rm-muted">You are no longer in this room.</p>
      </main></div>
    );
  }
  if (hidden) {
    return room ? (
      <div className="rm-pill">
        <button className="rm-pill-main" onClick={onReturn}>
          <span className="rm-live" /><span><strong>Back to {room.name}</strong>{V.status === "on" ? <small>In voice{V.meta.mic ? "" : ", muted"}</small> : room.passage && room.kind !== "prayer" && <small>{label(room.passage)}</small>}</span>
        </button>
        <button className="rm-pill-x" onClick={onDismiss} aria-label="Stop following this room"><X size={16} /></button>
      </div>
    ) : null;
  }
  if (!room) return <div className="rm-room"><div className="rm-empty"><span className="rm-dot-pulse" /></div></div>;

  const I = KIND_ICON[room.kind];
  const here = R.members.filter((m) => R.here.has(m.user_id)).length;
  const name = (u: string | null) => (u ? R.people[u]?.name ?? "Someone" : "Anonymous");

  return (
    <div className={`rm-room${panel ? " panel-open" : ""}`} aria-label={room.name}>
      <div className="rm-stage">
        <RoomWorld roomId={room.id} style={(room.style ?? "chapel") as Style} uid={uid} people={R.people} messages={R.messages} blockedSet={blockedSet}
          voice={V.status === "on" ? { present: V.present, talking: V.talking } : null}
          inset={inset} onSpot={(k: SpotKind) => openTab(k)} bus={bus} onBus={onBus} onNear={(a, b) => setNear({ near: a, around: b })} />
      </div>

      {/* over the room, top: back, the room's name (tap for people), invite and the menu */}
      <header className="rm-hud-top">
        <button className="round glass" onClick={onBack} aria-label="Back"><ChevronLeft size={20} /></button>
        <button className="glass rm-hud-title" onClick={() => setPeopleOpen(true)} aria-label={`${room.name}: people`}>
          <strong>{room.name}</strong>
          <small><I size={16} /> {KINDS[room.kind].label}<span className="rm-hud-sep" /><i className="rm-hud-live" /> {Math.max(1, here)} here{room.locked ? <><span className="rm-hud-sep" /><LockIcon size={16} /></> : null}</small>
        </button>
        <span className="rm-hud-gap" />
        <button className="round glass" onClick={() => setInvite(true)} aria-label="Invite"><PlusIcon size={20} /></button>
        <button className="round glass" onClick={() => setMenu(true)} aria-label="Room menu"><MoreHorizontal size={20} /></button>
      </header>
      <div className="rm-hud-notes">
        {ask ? (
          <div className="glass rm-meet" role="alertdialog" aria-label={`${name(ask.from)} wants to talk`}>
            <span className="rm-meet-faces"><span><Avatar p={R.people[ask.from]} size={40} /></span></span>
            <span><strong>{name(ask.from)} wants to talk</strong><small>Only the people talking hear each other</small></span>
            <button className="rm-meet-btn icon" onClick={() => answer(false)} aria-label="Not now"><X size={20} /></button>
            <button className="rm-meet-btn go" onClick={() => answer(true)}><Mic size={20} /> Talk</button>
          </div>
        ) : asking ? (
          <div className="glass rm-meet">
            <span className="rm-meet-faces"><span><Avatar p={R.people[asking.to]} size={40} /></span></span>
            <span><strong>Asking {name(asking.to)}…</strong><small>They can say yes or not now</small></span>
            <button className="rm-meet-btn" onClick={cancelAsk}>Cancel</button>
          </div>
        ) : inNear ? (
          <div className="glass rm-meet">
            <span className="rm-meet-faces">{(partners.length ? partners : []).slice(0, 3).map((u) => <span key={u} className={V.talking.has(u) ? "talking" : ""}><Avatar p={R.people[u]} size={30} /></span>)}</span>
            <span><strong>{partners.length ? `Talking with ${partners.map(name).join(", ")}` : "Connecting…"}</strong><small>{V.meta.mic ? "Only you can hear each other" : "You’re muted"}</small></span>
            <button className="rm-meet-btn" onClick={() => { V.leave(); }}><PhoneX size={20} /> End</button>
          </div>
        ) : nearby ? (
          <div className="glass rm-meet">
            <span className="rm-meet-faces"><span><Avatar p={R.people[nearby]} size={40} /></span></span>
            <span><strong>{name(nearby)} is nearby</strong><small>Ask to talk with them</small></span>
            <button className="rm-meet-btn icon" onClick={() => setSkip((x) => new Set(x).add(nearby))} aria-label="Not now"><X size={20} /></button>
            <button className="rm-meet-btn go" onClick={() => startAsk(nearby)}><Mic size={20} /> Ask</button>
          </div>
        ) : !panel && room.ended ? <span className="glass rm-note">This room has ended</span>
          : !panel && room.passage && room.kind !== "prayer" ? <button className="glass rm-note" onClick={() => openTab("passage")}><BookOpenText size={16} /> {isHost ? "You’re leading" : "Reading"} <strong>{label(room.passage)}</strong></button>
          : null}
      </div>

      {/* over the room, bottom: the dock */}
      {!(panel && narrow) && (
        <nav className="rm-dock glass" ref={dock} aria-label="Room">
          {V.status === "on" && (
            <button className={`rm-dock-btn mic${V.meta.mic ? " live" : " off"}`} onClick={() => V.setMic(!V.meta.mic)}
              disabled={!!myRow?.muted} aria-pressed={!V.meta.mic} aria-label={V.meta.mic ? "Mute" : "Unmute"}>
              <span className="rm-dock-ic">{V.meta.mic ? <Mic size={20} /> : <MicOff size={20} />}</span><small>{V.meta.mic ? "Mute" : V.meta.listen ? "Talk" : "Unmute"}</small>
            </button>
          )}
          {!room.ended && <DockBtn on={panel && tab === "voice"} onClick={() => openTab("voice")} icon={V.status === "on" ? <Headphones size={20} /> : <Mic size={20} />}
            label={inNear ? "Nearby" : V.status === "joining" ? "Joining" : "Voice"} badge={V.status === "on" ? Object.keys(V.present).length : 0} live={V.status === "on"} />}
          <DockBtn on={panel && tab === "passage"} onClick={() => openTab("passage")} icon={<BookOpenText size={20} />} label="Passage" />
          <DockBtn on={panel && tab === "chat"} onClick={() => openTab("chat")} icon={<ChatText size={20} />} label="Chat"
            badge={R.messages.filter((m) => m.id > seen && m.user_id !== uid && !m.removed && !blockedSet.has(m.user_id)).length} dot />
          <DockBtn on={panel && tab === "prayer"} onClick={() => openTab("prayer")} icon={<HandsPraying size={20} />} label="Prayer" badge={R.prayers.length} />
        </nav>
      )}

      {panel && (
        <RoomSheet tab={tab} snap={snap} setSnap={setSnap} onInset={onInset} onClose={() => { setPanel(false); setSnap("mid"); }} top={
          <div className="rm-panel-head">
            <div className="rm-panel-tabs" role="tablist">
              {!room.ended && <button role="tab" aria-selected={tab === "voice"} className={tab === "voice" ? "on" : ""} onClick={() => setTab("voice")}><Mic size={20} /> Voice</button>}
              <button role="tab" aria-selected={tab === "passage"} className={tab === "passage" ? "on" : ""} onClick={() => setTab("passage")}><BookOpenText size={20} /> Passage</button>
              <button role="tab" aria-selected={tab === "chat"} className={tab === "chat" ? "on" : ""} onClick={() => setTab("chat")}><ChatText size={20} /> Chat</button>
              <button role="tab" aria-selected={tab === "prayer"} className={tab === "prayer" ? "on" : ""} onClick={() => setTab("prayer")}><HandsPraying size={20} /> Prayer</button>
            </div>
            <button className="rm-panel-x round" onClick={() => { setPanel(false); setSnap("mid"); }} aria-label="Close the panel and show the whole room"><X size={20} /></button>
          </div>
        }>
          {room.ended && <p className="rm-banner">This room has ended. You can still read what was shared.</p>}
          {!room.ended && room.starts_at && new Date(room.starts_at) > new Date() && <p className="rm-banner"><CalendarBlank size={16} /> Starts {when(room.starts_at)}. You can share requests now.</p>}
          {myRow?.muted && <p className="rm-banner warn">The host has muted you. You can still read and pray.</p>}
          {tab === "voice"
            ? (!room.ended && <VoiceBar v={V} uid={uid} isHost={isHost} people={R.people} forceListen={!!myRow?.muted} />)
            : tab === "passage"
              ? <Passage room={room} isHost={isHost} tr={tr} onFollow={() => room.passage && onFollow(room.passage)} say={say} />
              : tab === "chat"
                ? <Chat R={R} uid={uid} me={me} room={room} blockedSet={blockedSet} name={name} onAct={setAct} say={say} />
                : <Prayers R={R} uid={uid} room={room} blockedSet={blockedSet} name={name} onAct={setAct} say={say} />}
        </RoomSheet>
      )}

      {invite && <Sheet title="Invite people" onClose={() => setInvite(false)}><InviteBox code={room.code} name={room.name} />
        {room.locked && <p className="ss-note">The room is locked, so the code won’t work until you unlock it.</p>}</Sheet>}

      {menu && (
        <Sheet title={room.name} onClose={() => setMenu(false)}>
          <div className="rm-menu">
            <button className="pf-row" onClick={() => { setMenu(false); setPeopleOpen(true); }}><Users size={20} /><span><strong>People</strong><small>{R.members.length} in this room</small></span></button>
            {!room.ended && notifyOn !== null && (
              <label className="toggle rm-notify">
                <Bell size={20} />
                <span className="toggle-text"><strong>Notifications for this room</strong><small>When it is about to start, or the host starts it</small></span>
                <input type="checkbox" checked={notifyOn} onChange={(e) => { const v = e.target.checked; setNotifyOn(v); setRoomNotify(room.id, v).catch((er) => { setNotifyOn(!v); say(why(er)); }); }} />
                <span className="switch" aria-hidden />
              </label>
            )}
            {isHost && !room.ended && <>
              <button className="pf-row" onClick={() => { setMenu(false); tryDo(() => callRoom(room.id), "Sent to everyone who has notifications on"); }}>
                <Bell size={20} /><span><strong>Let everyone know we’re starting</strong><small>A notification to the people in this room</small></span></button>
              <button className="pf-row" onClick={() => { setMenu(false); setTiming(true); }}>
                <CalendarBlank size={20} /><span><strong>Start time</strong><small>{room.starts_at && new Date(room.starts_at) > new Date() ? when(room.starts_at) : "Not set"}</small></span></button>
              <button className="pf-row" onClick={() => { setMenu(false); tryDo(() => setRoom(room.id, { locked: !room.locked }), room.locked ? "Room unlocked" : "Room locked: no one new can join"); }}>
                {room.locked ? <LockOpen size={20} /> : <LockIcon size={20} />}<span><strong>{room.locked ? "Unlock the room" : "Lock the room"}</strong><small>{room.locked ? "Let people join with the code again" : "Stop anyone new from joining"}</small></span></button>
              <button className="pf-row" onClick={() => { setMenu(false); setStyling(true); }}>
                <MapTrifold size={20} /><span><strong>Change the room</strong><small>{STYLES[(room.style ?? "chapel") as Style].label}</small></span></button>
              <button className="pf-row danger" onClick={() => { if (confirm("End this room for everyone? No one can post after it ends.")) { setMenu(false); tryDo(() => setRoom(room.id, { ended: true }), "Room ended"); } }}>
                <DoorOpen size={20} /><span><strong>End the room</strong><small>For everyone</small></span></button>
            </>}
            <button className="pf-row danger" onClick={() => { if (confirm(isHost ? "Leave the room? Another person will become the host, or the room ends if you are the last one." : "Leave this room?")) { setMenu(false); leaveRoom(room.id).then(onBack).catch((e) => say(why(e))); } }}>
              <SignOut size={20} /><span><strong>Leave the room</strong></span></button>
          </div>
        </Sheet>
      )}

      {people && (
        <Sheet title="People" onClose={() => setPeopleOpen(false)}>
          <div className="rm-people">
            {[...R.members].sort((a, b) => (a.role === "host" ? -1 : b.role === "host" ? 1 : a.joined_at.localeCompare(b.joined_at))).map((m) => {
              const p = R.people[m.user_id];
              return (
                <div key={m.user_id} className="rm-person">
                  <span className="rm-av-wrap"><Avatar p={p} size={48} />{R.here.has(m.user_id) && <i className="rm-here" aria-label="Here now" />}</span>
                  <span><strong>{p?.name ?? "Someone"}{m.user_id === uid ? " (you)" : ""}</strong><small>{m.role === "host" ? "Host" : m.muted ? "Muted" : p?.bio || "Member"}</small></span>
                  {m.user_id !== uid && <button className="round inner" aria-label={`Options for ${p?.name ?? "this person"}`} onClick={() => { setPeopleOpen(false); setAct({ kind: "person", uid: m.user_id }); }}><MoreHorizontal size={20} /></button>}
                </div>
              );
            })}
          </div>
        </Sheet>
      )}

      {act && (() => {
        const target = act;
        const who = target.kind === "person" ? target.uid : target.kind === "message" ? target.m.user_id : target.p.author;
        const mine = target.kind === "message" ? target.m.user_id === uid : target.kind === "prayer" ? R.mine.has(target.p.id) : false;
        const member = who ? R.members.find((m) => m.user_id === who) : undefined;
        const title = target.kind === "person" ? name(who) : target.kind === "message" ? "Message" : "Prayer request";
        return (
          <Sheet title={title} onClose={() => setAct(null)}>
            <div className="rm-menu">
              {mine && target.kind !== "person" && <button className="pf-row danger" onClick={() => { setAct(null); tryDo(() => target.kind === "message" ? removeMessage(target.m.id) : removePrayer((target as { p: Prayer }).p.id), "Removed"); }}><Trash2 size={20} /><span><strong>Remove</strong></span></button>}
              {!mine && isHost && target.kind !== "person" && <button className="pf-row danger" onClick={() => { setAct(null); tryDo(() => target.kind === "message" ? removeMessage(target.m.id) : removePrayer((target as { p: Prayer }).p.id), "Removed"); }}><Trash2 size={20} /><span><strong>Remove for everyone</strong><small>As host</small></span></button>}
              {!mine && <button className="pf-row" onClick={() => { setAct(null); setReporting(target); }}><Flag size={20} /><span><strong>Report</strong><small>Our team reviews every report</small></span></button>}
              {!mine && who && who !== uid && <button className="pf-row" onClick={() => { block(who); setAct(null); bump((n) => n + 1); say(`${name(who)} is blocked. You won’t see their messages.`); }}><Prohibit size={20} /><span><strong>Block {name(who)}</strong><small>Hide their messages and requests on this device</small></span></button>}
              {isHost && member && member.role !== "host" && <>
                <button className="pf-row" onClick={() => { setAct(null); tryDo(() => muteMember(room.id, member.user_id, !member.muted), member.muted ? "Unmuted" : "Muted"); }}>
                  {member.muted ? <SpeakerHigh size={20} /> : <SpeakerSlash size={20} />}<span><strong>{member.muted ? "Unmute" : "Mute"} {name(who)}</strong><small>{member.muted ? "Let them post again" : "They can read but not post"}</small></span></button>
                <button className="pf-row danger" onClick={() => { if (confirm(`Remove ${name(who)} from the room? They won’t be able to rejoin.`)) { setAct(null); tryDo(() => removeMember(room.id, member.user_id), "Removed from the room"); } }}>
                  <SignOut size={20} /><span><strong>Remove from the room</strong><small>They can’t rejoin</small></span></button>
              </>}
              {target.kind === "prayer" && !who && !mine && <p className="ss-note">This request was shared anonymously.</p>}
            </div>
          </Sheet>
        );
      })()}

      {timing && <StartSheet room={room} onClose={() => setTiming(false)} onSaved={(msg) => { setTiming(false); say(msg); R.refresh(); }} />}

      {styling && <Sheet title="Change the room" onClose={() => setStyling(false)}>
        <StylePicker value={(room.style ?? "chapel") as Style} onPick={(st) => { setStyling(false); tryDo(() => setRoom(room.id, { style: st }), `Moved to the ${STYLES[st].label.toLowerCase()}`); }} />
        <p className="ss-note">Everyone in the room moves with you.</p>
      </Sheet>}
      {reporting && <ReportSheet room={room.id} t={reporting} onClose={() => setReporting(null)} onSent={() => { setReporting(null); say("Thank you. We’ll look at it."); }} />}
      {toast && createPortal(<div className="rm-toast" role="status">{toast}</div>, document.body)}
    </div>
  );
}

/** the host sets when the room starts; members are told about 10 minutes before */
function StartSheet({ room, onClose, onSaved }: { room: Room; onClose: () => void; onSaved: (msg: string) => void }) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const set = room.starts_at && new Date(room.starts_at) > new Date();
  const [at, setAt] = useState(set ? local(new Date(room.starts_at!)) : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async (d: Date | null) => {
    setBusy(true); setErr("");
    try { await setRoomStart(room.id, d); onSaved(d ? `Starts ${when(d.toISOString())}` : "Start time cleared"); } catch (e) { setErr(why(e)); } finally { setBusy(false); }
  };
  const ok = !!at && new Date(at) > new Date();
  return (
    <Sheet title="Start time" onClose={onClose}>
      <label className="rm-field"><span>When does it start?</span>
        <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} aria-label="Start time" /></label>
      <p className="ss-note">People in the room who have notifications on get a reminder about 10 minutes before.</p>
      {err && <p className="rm-err" role="alert">{err}</p>}
      <button className="ss-primary" disabled={!ok || busy} onClick={() => save(new Date(at))}>{busy ? "Saving…" : "Save"}</button>
      {set && <button className="ss-secondary" disabled={busy} onClick={() => save(null)}>Clear the start time</button>}
    </Sheet>
  );
}

function ReportSheet({ room, t, onClose, onSent }: { room: string; t: Target; onClose: () => void; onSent: () => void }) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const send = async () => {
    setBusy(true); setErr("");
    try {
      await report({
        room, reason, note,
        target: t.kind === "person" ? t.uid : t.kind === "message" ? t.m.user_id : t.p.author,
        message: t.kind === "message" ? t.m.id : undefined, prayer: t.kind === "prayer" ? t.p.id : undefined,
      });
      onSent();
    } catch (e) { setErr(why(e)); } finally { setBusy(false); }
  };
  return (
    <Sheet title="Report" onClose={onClose}>
      <div className="rm-reasons" role="radiogroup">
        {REASONS.map(([k, l]) => <button key={k} role="radio" aria-checked={reason === k} className={reason === k ? "on" : ""} onClick={() => setReason(k)}>{l}{reason === k && <Check size={20} />}</button>)}
      </div>
      <label className="rm-field"><span>Anything else we should know? (optional)</span><textarea value={note} maxLength={500} rows={3} onChange={(e) => setNote(e.target.value)} /></label>
      {reason === "minor-safety" && <p className="ss-note">If a child is in danger right now, contact local emergency services.</p>}
      {err && <p className="rm-err" role="alert">{err}</p>}
      <button className="ss-primary" disabled={!reason || busy} onClick={send}>{busy ? "Sending…" : "Send report"}</button>
    </Sheet>
  );
}

type RoomState = ReturnType<typeof useRoom>;

function Chat({ R, uid, me, room, blockedSet, name, onAct, say }: {
  R: RoomState; uid: string; me: Person | null; room: Room; blockedSet: Set<string>; name: (u: string | null) => string; onAct: (t: Target) => void; say: (s: string) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const shown = R.messages.filter((m) => !blockedSet.has(m.user_id));
  useEffect(() => { end.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [shown.length]);
  const send = async () => {
    const body = text.trim(); if (!body) return;
    setBusy(true);
    try { const m = await sendMessage(room.id, body); setText(""); R.setMessages((l) => (l.some((x) => x.id === m.id) ? l : [...l, m])); } catch (e) { say(why(e)); } finally { setBusy(false); }
  };
  return (
    <section className="rm-chat">
      {shown.length === 0 ? <p className="rm-muted">No messages yet. Say hello, or share what you are reading.</p> : (
        <div className="rm-msgs">
          {shown.map((m, i) => {
            const prev = shown[i - 1];
            const same = prev && prev.user_id === m.user_id && new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < 5 * 60000;
            const mine = m.user_id === uid;
            return (
              <div key={m.id} className={`rm-msg${mine ? " mine" : ""}${same ? " same" : ""}`}>
                {!same && !mine && <Avatar p={R.people[m.user_id]} size={32} />}
                <div className="rm-bubble-wrap">
                  {!same && <small>{mine ? "You" : name(m.user_id)} · {when(m.created_at)}</small>}
                  <div className={`rm-bubble${m.removed ? " removed" : ""}`}>{m.removed ? "Message removed" : m.body}</div>
                </div>
                {!m.removed && <button className="rm-more" aria-label="Message options" onClick={() => onAct({ kind: "message", m })}><MoreHorizontal size={20} /></button>}
              </div>
            );
          })}
          <div ref={end} />
        </div>
      )}
      {!room.ended && me && (
        <form className="rm-compose" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="Write a message" aria-label="Message" />
          <button type="submit" disabled={!text.trim() || busy} aria-label="Send"><Send size={20} /></button>
        </form>
      )}
    </section>
  );
}

function Prayers({ R, uid, room, blockedSet, name, onAct, say }: {
  R: RoomState; uid: string; room: Room; blockedSet: Set<string>; name: (u: string | null) => string; onAct: (t: Target) => void; say: (s: string) => void;
}) {
  const [text, setText] = useState("");
  const [anon, setAnon] = useState(false);
  const [busy, setBusy] = useState(false);
  const count = (id: number) => R.prayed.filter((x) => x.prayer_id === id).length;
  const did = (id: number) => R.prayed.some((x) => x.prayer_id === id && x.user_id === uid);
  const list = R.prayers.filter((p) => !p.author || !blockedSet.has(p.author));
  const add = async () => {
    setBusy(true);
    try { await addPrayer(room.id, text.trim(), anon); setText(""); setAnon(false); R.refresh(); } catch (e) { say(why(e)); } finally { setBusy(false); }
  };
  const tap = async (p: Prayer) => {
    try { await setPrayed(p, uid, !did(p.id)); } catch (e) { say(why(e)); }
  };
  return (
    <section className="rm-prayers">
      {!room.ended && (
        <div className="rm-add-prayer">
          <textarea value={text} maxLength={500} rows={2} onChange={(e) => setText(e.target.value)} placeholder="Share a prayer request with this room" aria-label="Prayer request" />
          <div className="rm-add-row">
            <label className="rm-check small"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /><span>Share without my name</span></label>
            <button className="rm-small-btn" disabled={text.trim().length < 3 || busy} onClick={add}>{busy ? "Sharing…" : "Share"}</button>
          </div>
        </div>
      )}
      {list.length === 0 ? <p className="rm-muted">No requests yet. Share one, and others in the room can pray with you.</p> : (
        <div className="rm-plist">
          {list.map((p) => {
            const n = count(p.id), on = did(p.id);
            return (
              <article key={p.id} className="rm-prayer">
                <header>
                  {p.author ? <Avatar p={R.people[p.author]} size={32} /> : <span className="rm-av anon" style={{ width: 32, height: 32 }}><HandsPraying size={16} /></span>}
                  <small>{p.author === uid ? "You" : !p.author && R.mine.has(p.id) ? "You, without your name" : name(p.author)} · {when(p.created_at)}</small>
                  <button className="rm-more" aria-label="Request options" onClick={() => onAct({ kind: "prayer", p })}><MoreHorizontal size={20} /></button>
                </header>
                <p>{p.body}</p>
                <button className={`rm-prayed${on ? " on" : ""}`} onClick={() => tap(p)} aria-pressed={on}>
                  <HandsPraying size={20} fill={on ? "currentColor" : undefined} /> {on ? "You prayed" : "I prayed"}{n ? <em>{n}</em> : null}
                </button>
              </article>
            );
          })}
        </div>
      )}
      <p className="ss-note">Requests are seen only by people in this room and disappear after 30 days.</p>
    </section>
  );
}

/* ───────────── Bible study: the host steps through the passage, everyone follows ───────────── */
function Passage(props: { room: Room; isHost: boolean; tr: Translation; onFollow: () => void; say: (s: string) => void }) {
  const { room, isHost, say } = props;
  const [typed, setTyped] = useState("");
  if (room.passage) return <PassageOn {...props} />;
  const pick = () => { const r = typedRef(typed); if (!r) { say("Try a reference like John 3:16"); return; } setRoom(room.id, { passage: r }).catch((e) => say(why(e))); };
  return (
    <section className="rm-passage">
      <header><small><BookOpenText size={16} /> Read together</small><strong>No passage yet</strong></header>
      {isHost && !room.ended ? (
        <form className="rm-code" onSubmit={(e) => { e.preventDefault(); pick(); }}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="e.g. Psalm 23" aria-label="Passage" />
          <button type="submit" disabled={!typed.trim()}>Start</button>
        </form>
      ) : <p className="rm-muted">When the host picks a passage, it shows here for everyone.</p>}
    </section>
  );
}

function PassageOn({ room, isHost, tr, onFollow, say }: { room: Room; isHost: boolean; tr: Translation; onFollow: () => void; say: (s: string) => void }) {
  const [book, c, v] = (() => { const [b, cc, vv] = room.passage!.split("."); return [b, Number(cc), Number(vv || 1)] as const; })();
  const [verses, setVerses] = useState<{ key: string; list: Verse[] } | null>(null);
  const [picking, setPicking] = useState(false);
  const [typed, setTyped] = useState("");
  const key = `${tr}:${book}.${c}`;
  useEffect(() => {
    let live = true;
    getPassage(`${book}.${c}`, tr).then((list) => live && setVerses({ key, list })).catch(() => live && setVerses({ key, list: [] }));
    return () => { live = false; };
  }, [book, c, tr, key]);
  const list = verses?.key === key ? verses.list : null;
  const cur = list?.find((x) => x.verse === v);
  const last = list?.length ? list[list.length - 1].verse : 0;
  const go = (ref: string) => setRoom(room.id, { passage: ref }).catch((e) => say(why(e)));
  const step = (d: 1 | -1) => {
    if (d === 1) go(v < last ? `${book}.${c}.${v + 1}` : `${book}.${c + 1}.1`);
    else if (v > 1) go(`${book}.${c}.${v - 1}`);
    else if (c > 1) go(`${book}.${c - 1}.1`);
  };
  const pick = () => { const r = typedRef(typed); if (!r) { say("Try a reference like John 3:16"); return; } setPicking(false); setTyped(""); go(r); };
  return (
    <section className="rm-passage" aria-live="polite">
      <header>
        <small><BookOpenText size={16} /> {isHost ? "You are leading" : "Following the host"}</small>
        <strong>{label(room.passage!)}</strong>
      </header>
      <p className="rm-verse">{list === null ? <span className="rm-dot-pulse" /> : cur ? cur.text : list.length === 0 ? "This chapter couldn’t be loaded." : "That verse isn’t in this chapter."}</p>
      {list && cur && (v > 1 || v < last) && <p className="rm-around">{list.filter((x) => x.verse === v + 1).map((x) => <span key={x.verse}><b>{x.verse}</b> {x.text}</span>)}</p>}
      <div className="rm-passage-actions">
        {isHost && !room.ended && <>
          <button className="round inner" onClick={() => step(-1)} disabled={v === 1 && c === 1} aria-label="Previous verse"><ChevronLeft size={20} /></button>
          <button className="round inner" onClick={() => step(1)} disabled={!list?.length} aria-label="Next verse"><ChevronRight size={20} /></button>
          <button className="rm-small-btn ghost" onClick={() => setPicking((x) => !x)}>Change passage</button>
        </>}
        <button className="rm-small-btn ghost" onClick={onFollow}><MapTrifold size={20} /> See it on the map</button>
      </div>
      {picking && (
        <form className="rm-code" onSubmit={(e) => { e.preventDefault(); pick(); }}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="e.g. Acts 16:14" autoFocus aria-label="Passage" />
          <button type="submit" disabled={!typed.trim()}>Go</button>
        </form>
      )}
    </section>
  );
}

