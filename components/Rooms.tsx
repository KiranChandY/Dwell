"use client";
/**
 * Dwell: private and public rooms for prayer, Bible study and quiet time.
 * Honest wording throughout: people pray and read together here; the app never promises more than that.
 * Safety is enforced by the database (see lib/rooms.ts); this screen adds report, block, and the host's tools.
 */
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  AvDove, AvOlive, AvLamp, AvFish, AvAnchor, AvWheat, AvMountain, AvStar, AvBoat, AvVine, AvScroll, AvSunrise,
  HandsPraying, CalendarBlank, LinkIcon, Share2, Check, X, BookOpenText, Moon, SettingsIcon, type Icon,
} from "./icons";
import { SignIn } from "./SignIn";
import { Logo } from "./Logo";
import Home, { Sky, type HomeTab } from "./Home";
import AvatarMaker from "./AvatarMaker";
import { Reports } from "./Reports";
import RoomView, { ReportSheet } from "./Room";
import { cleanLook, faceSrc, lookOf, PEOPLE, type Look } from "@/lib/avatar";
import { BOOKS } from "@/lib/books.mjs";
import { refLabel } from "@/lib/refs.mjs";
import type { Translation } from "@/lib/passage";
import {
  KINDS, useMe, saveMe, createRoom, previewRoom, joinRoom, joinPublic, why,
  type AvatarKey, type Person, type PublicRoom, type Room, type RoomKind, type Preview,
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

export function Avatar({ p, size = 36 }: { p?: (Pick<Person, "avatar"> & { look?: unknown }) | null; size?: number }) {
  const look = cleanLook(p?.look);
  if (look) return <span className={`rm-av face tint${look.c % 6}`} style={{ width: size, height: size }}><img src={faceSrc(look)} alt="" /></span>;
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
export const label = (osis: string) => { try { return refLabel(osis); } catch { return osis; } };
export const when = (iso: string) => {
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
      <div className="rm-field"><span>Your character</span><AvatarMaker look={look} onChange={setLook} /></div>
      <label className="rm-field"><span>Name others will see</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="First name is enough" autoComplete="given-name" /></label>
      <label className="rm-field"><span>A short line <em>{bio.length}/80</em></span>
        <input value={bio} maxLength={80} onChange={(e) => setBio(e.target.value)} placeholder="e.g. Learning to pray more" /></label>
      {!me && (
        <label className="rm-check"><input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} />
          <span>I am 13 or older. I will keep contact details, links and money out of rooms.</span></label>
      )}
      <p className="ss-note">People in your rooms can see this. If you host a public room, everyone on Dwell can see your name and character. There are no private messages.</p>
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
  code: string | null; clearCode: () => void; intent?: "create" | "today" | "reports" | null; clearIntent?: () => void;
  onSettings: () => void; tr: Translation;
}) {
  const { ready, signedIn, uid, me } = useMe();
  const [roomId, setRoomId] = useState<string | null>(null);
  const [mini, setMini] = useState(false);                           // in a room, but looking at the rest of the app
  const [joinCode, setJoinCode] = useState<string | null>(null);
  const [found, setFound] = useState<PublicRoom | null>(null);      // a public room, chosen on Discover
  const [reports, setReports] = useState(false);
  const [tab, setTab] = useState<HomeTab>("today");

  // a link to a room ("#room/ABCD2345") opens its preview
  useEffect(() => { if (code) { setJoinCode(code.toUpperCase()); setMini(true); } }, [code]);
  // a tapped reminder opens Today, where the reminder is
  useEffect(() => { if (intent) setMini(true); if (intent === "today") { setTab("today"); clearIntent?.(); } if (intent === "reports") { setReports(true); clearIntent?.(); } }, [intent]); // eslint-disable-line react-hooks/exhaustive-deps
  const openRoom = (id: string | null) => { setRoomId(id); setMini(false); if (!id && /^#room\//.test(location.hash)) history.replaceState(null, "", location.pathname); };

  if (ready && signedIn && me && uid) return (
    <>
      {(!roomId || mini) && <Home uid={uid} me={me} tr={tr} tab={tab} setTab={setTab} onOpen={openRoom} onJoin={setJoinCode} onFind={setFound} onReports={() => setReports(true)} onSettings={onSettings} create={intent === "create"} onCreateShown={clearIntent} />}
      {roomId && <RoomView key={roomId} id={roomId} uid={uid} me={me} tr={tr} mini={mini} onMini={() => setMini(true)} onOpen={() => setMini(false)} onLeave={() => openRoom(null)} onFollow={openAtlas} />}
      {joinCode && (
        <JoinSheet code={joinCode} onClose={() => { setJoinCode(null); clearCode(); }} onIn={(id) => { setJoinCode(null); clearCode(); openRoom(id); }} />
      )}
      {reports && <Reports onClose={() => setReports(false)} />}
      {found && <JoinSheet found={found} onClose={() => setFound(null)} onIn={(id) => { setFound(null); openRoom(id); }} />}
    </>
  );
  // "Create a room" from a shortcut opens the room maker once you are signed in and have a character
  return (
    <div className="home" aria-label="Dwell">
      <Sky />
      <main className="page door">
        <header className="top"><Logo />{ready && signedIn && <button className="round card-btn" onClick={onSettings} aria-label="Settings"><SettingsIcon size={20} /></button>}</header>
        {!ready ? <div className="rm-empty"><span className="rm-dot-pulse" /></div> : !signedIn ? <>
          <h1 className="say">Pray <span className="em" aria-hidden>🙏</span> and read the Bible <span className="em" aria-hidden>📖</span> together<span>, in small live rooms.</span></h1>
          <div className="deck">
            <section className="card scene"><DoorPicture /><p><strong>Listen, or ask to speak</strong><small>Someone leads, others join in, and everyone follows the same verse.</small></p></section>
            <section className="card"><h2>Come in</h2><SignIn /></section>
            <section className="card wide"><ul className="rows">{([["🙏", "Pray for each other", "Share a request, and see when someone has prayed for you."], ["📖", "Read together", "The host leads, and the passage changes on every screen."], ["🔒", "Private or public", "Keep a room to people you invite, or open it to anyone on Dwell. No private messages, links or money requests."]] as const).map(([e, t, x]) => (
              <li key={t} className="row"><span className="row-em em" aria-hidden>{e}</span><span className="row-main wrap"><strong>{t}</strong><small>{x}</small></span></li>))}</ul></section>
          </div>
        </> : <>
          <h1 className="say">Make your character<span>. This is who people see in a room.</span></h1>
          <div className="deck one"><section className="card"><ProfileForm me={null} done={() => {}} /></section></div>
        </>}
      </main>
    </div>
  );
}

/** a room, as a picture for the front door: some of the characters, one of them speaking (not real people) */
function DoorPicture() {
  return (
    <div className="door-pic" aria-hidden>
      <ul className="stage">{[22, 4, 9].map((c, i) => <li key={c} className={`seat${i === 1 ? " talking" : ""}`}><span className="seat-av"><Avatar p={{ avatar: "dove", look: lookOf(c) }} size={96} />{i === 0 && <i className="seat-react em">🙏</i>}</span></li>)}</ul>
      <ul className="crowd">{[2, 14, 11, 19].map((c) => <li key={c} className="seat"><span className="seat-av"><Avatar p={{ avatar: "dove", look: lookOf(c) }} size={64} />{c === 14 && <i className="seat-hand em">✋</i>}</span></li>)}</ul>
    </div>
  );
}

/* ───────────── create, join ───────────── */
export function CreateSheet({ open = false, onClose, onMade }: { open?: boolean; onClose: () => void; onMade: (r: Room) => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<RoomKind>(open ? "study" : "prayer");
  const [pub, setPub] = useState(open);
  const [about, setAbout] = useState("");
  const [later, setLater] = useState(false);
  const [at, setAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [made, setMade] = useState<Room | null>(null);
  const ok = name.trim().length >= 2 && (!later || (at && new Date(at) > new Date()));
  const go = async () => {
    setBusy(true); setErr("");
    try { setMade(await createRoom(name.trim(), kind, later ? new Date(at) : null, pub, about)); } catch (e) { setErr(why(e)); } finally { setBusy(false); }
  };
  if (made) return <Sheet title="Your room is ready" onClose={() => onMade(made)}><InviteBox code={made.code} name={made.name} pub={made.is_public} /><button className="ss-primary" onClick={() => onMade(made)}>Go to the room</button></Sheet>;
  return (
    <Sheet title="Create a room" onClose={onClose}>
      <label className="rm-field"><span>Room name</span>
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={pub ? "e.g. Reading John together" : "e.g. Tuesday prayer with the family"} autoFocus /></label>
      <div className="rm-field"><span>Who can join</span>
        <div className="ss-seg"><button className={!pub ? "on" : ""} aria-pressed={!pub} onClick={() => setPub(false)}>People I invite</button><button className={pub ? "on" : ""} aria-pressed={pub} onClick={() => setPub(true)}>Anyone on Dwell</button></div>
        {pub && <p className="ss-note">It shows on Discover with your name and character. Anyone can join and read what’s shared in it. You can’t change this later, but you can lock or end the room.</p>}
      </div>
      {pub && <label className="rm-field"><span>What will you do together? <em>{about.length}/140</em></span>
        <textarea value={about} maxLength={140} rows={2} onChange={(e) => setAbout(e.target.value)} placeholder="e.g. A chapter of John each evening. New readers welcome." /></label>}
      <div className="rm-field"><span>What is it for?</span>
        <div className="rm-kinds">
          {(Object.keys(KINDS) as RoomKind[]).map((k) => {
            const I = KIND_ICON[k];
            return <button key={k} className={kind === k ? "on" : ""} onClick={() => setKind(k)} aria-pressed={kind === k}>
              <I size={20} /><strong>{KINDS[k].label}</strong><small>{KINDS[k].sub}</small></button>;
          })}
        </div>
      </div>
      <div className="rm-field"><span>When</span>
        <div className="ss-seg"><button className={!later ? "on" : ""} onClick={() => setLater(false)}>Now</button><button className={later ? "on" : ""} onClick={() => setLater(true)}>Later</button></div>
        {later && <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} aria-label="Start time" />}
      </div>
      {err && <p className="rm-err" role="alert">{err}</p>}
      <button className="ss-primary" disabled={!ok || busy} onClick={go}>{busy ? "Creating…" : "Create room"}</button>
    </Sheet>
  );
}


export function InviteBox({ code, name, pub }: { code: string; name: string; pub?: boolean }) {
  const [copied, setCopied] = useState(false);
  const url = inviteLink(code);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* not allowed */ } };
  const share = async () => { try { await navigator.share({ title: name, text: `Join "${name}" on Dwell. Code: ${code}`, url }); } catch { copy(); } };
  return (
    <div className="rm-invite">
      <small>Invite code</small>
      <strong className="rm-code-big">{code.slice(0, 4)} {code.slice(4)}</strong>
      <p className="ss-note">{pub ? "This room is public: anyone can join from Discover, or with this code or link." : "Only people with this code or link can join. Share it with people you know."}</p>
      <div className="ss-actions">
        <button className="ss-secondary" onClick={copy}>{copied ? <><Check size={20} /> Copied</> : <><LinkIcon size={20} /> Copy link</>}</button>
        <button className="ss-secondary" onClick={share}><Share2 size={20} /> Share</button>
      </div>
    </div>
  );
}

function JoinSheet({ code, found, onClose, onIn }: { code?: string; /** a public room, instead of a code */ found?: PublicRoom; onClose: () => void; onIn: (id: string) => void }) {
  const [p, setP] = useState<Preview | null | undefined>(found ? { ...found, locked: false, ended: false } : undefined);
  const [reporting, setReporting] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { if (code) previewRoom(code).then(setP).catch(() => setP(null)); }, [code]);
  // already in it (for example, opened from a notification): go straight in
  useEffect(() => { if (p?.joined) onIn(p.id); }, [p]); // eslint-disable-line react-hooks/exhaustive-deps
  const join = async () => {
    if (p?.joined) { onIn(p.id); return; }
    setBusy(true); setErr("");
    try { onIn(await (found ? joinPublic(found.id) : joinRoom(code!))); } catch (e) { setErr(why(e)); } finally { setBusy(false); }
  };
  const I = p ? KIND_ICON[p.kind] : HandsPraying;
  if (reporting && p) return <ReportSheet room={p.id} t={{ kind: "room" }} onClose={() => setReporting(false)} onSent={() => { setReporting(false); setSent(true); }} />;
  return (
    <Sheet title={found ? "Public room" : "Join a room"} onClose={onClose}>
      {p === undefined ? <div className="rm-empty"><span className="rm-dot-pulse" /></div>
        : p === null ? <p className="rm-muted">No room has the code {code}. Check the code and try again.</p>
        : (
          <>
            <div className="rm-preview">
              <span className={`rm-kind big k-${p.kind}`}><I size={24} /></span>
              <strong>{p.name}</strong>
              <small>{KINDS[p.kind].label} · hosted by {p.host_name ?? "someone"} · {p.members} {p.members === 1 ? "person" : "people"}</small>
              {p.starts_at && new Date(p.starts_at) > new Date() && <small><CalendarBlank size={16} /> Starts {when(p.starts_at)}</small>}
              {found?.about && <p>{found.about}</p>}
            </div>
            {p.ended ? <p className="rm-muted">This room has ended.</p>
              : p.locked && !p.joined ? <p className="rm-muted">The host has locked this room. No one new can join right now.</p>
              : <p className="ss-note">People in the room will see your name, character and short line.{found && " It’s open to anyone, so be careful what you share. You join listening, and can ask to speak."}</p>}
            {err && <p className="rm-err" role="alert">{err}</p>}
            <button className="ss-primary" disabled={busy || p.ended || (p.locked && !p.joined)} onClick={join}>{p.joined ? "Open the room" : busy ? "Joining…" : "Join"}</button>
            {found && (sent ? <p className="ss-note" role="status">Thank you. Your report was sent.</p> : <button className="link" onClick={() => setReporting(true)}>Report this room</button>)}
          </>
        )}
    </Sheet>
  );
}
