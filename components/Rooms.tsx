"use client";
/**
 * Dwell: private and public rooms for prayer, Bible study and quiet time.
 * Honest wording throughout: people pray and read together here; the app never promises more than that.
 * Safety is enforced by the database (see lib/rooms.ts); this screen adds report, block, and the host's tools.
 */
import { loadEarly } from "@/lib/activity";
import { Wait, WaitCards } from "./Wait";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  AvDove, AvOlive, AvLamp, AvFish, AvAnchor, AvWheat, AvMountain, AvStar, AvBoat, AvVine, AvScroll, AvSunrise,
  HandsPraying, CalendarBlank, Check, X, BookOpenText, Moon, SettingsIcon, type Icon,
} from "./icons";
import { SignIn } from "./SignIn";
import { Logo } from "./Logo";
import Home, { Sky, type HomeTab } from "./Home";
import AvatarMaker from "./AvatarMaker";
import { Reports } from "./Reports";
import { HomeScreenHint, InviteBox } from "./Invite";
import { GROUP_EM } from "./Community";
import RoomView, { ReportSheet } from "./Room";
import { anyLook, cleanLook, faceSrc, lookOf, same, type Look } from "@/lib/avatar";
import { BOOKS } from "@/lib/books.mjs";
import { refLabel } from "@/lib/refs.mjs";
import type { SetTr } from "./Bible";
import type { Translation } from "@/lib/passage";
import {
  KINDS, useMe, peopleNear, saveMe, createRoom, previewRoom, inviteCard, joinRoom, joinPublic, why, type Card as InviteCard,
  type AvatarKey, type Person, type PublicRoom, type Room, type RoomKind, type Preview, } from "@/lib/rooms";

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
  if (look) return <span className={`rm-av face tint${look.b}`} style={{ width: size, height: size }}><img src={faceSrc(look)} alt="" /></span>;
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
  const [look, setLook] = useState<Look>(() => cleanLook(me?.look) ?? anyLook());
  const [others, setOthers] = useState<Person[]>([]), mine = me?.user_id;
  useEffect(() => { if (!mine) return; let on = true; peopleNear(mine).then((x) => on && setOthers(x), () => {}); return () => { on = false; }; }, [mine]);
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
      <label className="rm-field"><span>Name others will see</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="First name is enough" autoComplete="given-name" /></label>
      <div className="rm-field"><span>Your character and colour</span><AvatarMaker look={look} onChange={setLook} twin={others.find((p) => same(cleanLook(p.look), look))?.name} /></div>
      <label className="rm-field"><span>A short line (optional) <em>{bio.length}/80</em></span>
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
export default function Rooms({ code, clearCode, intent, clearIntent, onSettings, tr, setTr }: {
  code: string | null; clearCode: () => void; intent?: "create" | "today" | "reports" | null; clearIntent?: () => void;
  onSettings: () => void; tr: Translation; setTr: SetTr;
}) {
  const { ready, signedIn, uid, me } = useMe();
  useEffect(() => { if (uid) loadEarly(uid); }, [uid]);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [mini, setMini] = useState(false);                           // in a room, but looking at the rest of the app
  const [joinCode, setJoinCode] = useState<string | null>(null);
  const [found, setFound] = useState<PublicRoom | null>(null);      // a public room, chosen on Discover
  const [group, setGroup] = useState<string | null>(null);           // the community being looked at
  const [reports, setReports] = useState(false);
  const [tab, setTab] = useState<HomeTab>("today");

  // before signing in, an invite says what it is for; undefined until that is known, or if it can't be
  const [card, setCard] = useState<InviteCard | null | undefined>();
  useEffect(() => { setCard(undefined); if (!joinCode || !ready || signedIn) return; let on = true; inviteCard(joinCode).then((c) => on && setCard(c), () => {}); return () => { on = false; }; }, [joinCode, ready, signedIn]);
  const invited = !!joinCode && card !== null && !card?.closed;
  // a link to a room ("#room/ABCD2345") opens its preview
  useEffect(() => { if (code) { setJoinCode(code.toUpperCase()); setMini(true); } }, [code]);
  // a tapped reminder opens Today, where the reminder is
  useEffect(() => { if (intent) setMini(true); if (intent === "today") { setTab("today"); clearIntent?.(); } if (intent === "reports") { setReports(true); clearIntent?.(); } }, [intent]); // eslint-disable-line react-hooks/exhaustive-deps
  const openRoom = (id: string | null) => { setRoomId(id); setMini(false); if (!id && /^#room\//.test(location.hash)) history.replaceState(null, "", location.pathname); };

  // looking at a community leaves you in the room you are in
  const openGroup = (id: string) => { setGroup(id); setTab("rooms"); setMini(true); if (/^#room\//.test(location.hash)) history.replaceState(null, "", location.pathname); };
  const enter = (id: string, isGroup?: boolean) => (isGroup ? openGroup(id) : openRoom(id));

  if (ready && signedIn && me && uid) return (
    <>
      {(!roomId || mini) && <Home uid={uid} me={me} tr={tr} setTr={setTr} tab={tab} setTab={setTab} group={group} setGroup={(id) => (id ? openGroup(id) : setGroup(null))} onOpen={openRoom} onJoin={setJoinCode} onFind={setFound} onReports={() => setReports(true)} onSettings={onSettings} create={intent === "create"} onCreateShown={clearIntent} />}
      {roomId && <RoomView key={roomId} id={roomId} uid={uid} me={me} tr={tr} setTr={setTr} mini={mini} onMini={() => setMini(true)} onOpen={() => setMini(false)} onLeave={() => openRoom(null)} onFollow={openAtlas} onGroup={(g) => { setRoomId(null); openGroup(g); }} />}
      {joinCode && (
        <JoinSheet code={joinCode} onClose={() => { setJoinCode(null); clearCode(); }} onIn={(id, g) => { setJoinCode(null); clearCode(); enter(id, g); }} />
      )}
      {reports && <Reports onClose={() => setReports(false)} />}
      {found && <JoinSheet found={found} onClose={() => setFound(null)} onIn={(id, g) => { setFound(null); enter(id, g); }} />}
    </>
  );
  // "Create a room" from a shortcut opens the room maker once you are signed in and have a character
  return (
    <div className="home" aria-label="Dwell">
      <Sky />
      <main className="page door">
        <header className="top"><Logo />{ready && signedIn && <button className="round card-btn" onClick={onSettings} aria-label="Settings"><SettingsIcon size={20} /></button>}</header>
        {!ready ? <WaitCards title /> : !signedIn ? <>
          <h1 className="say">{invited ? <>You’re invited <span className="em" aria-hidden>💌</span>{card && <><span> to </span>{card.name}<span>.</span></>}</> : <>Pray <span className="em" aria-hidden>🙏</span> and read the Bible <span className="em" aria-hidden>📖</span> together<span>, in live rooms with your church, small group or family.</span></>}</h1>
          {joinCode && !invited && <p className="card pad" role="status">{card ? `${card.name} isn’t taking new people right now. You can still look around Dwell.` : "This invite link doesn’t work any more. Ask for a new one, or look around Dwell."}</p>}
          <div className="deck">
            {invited && <section className="card">
              {card ? <div className="inv-from"><Avatar p={{ avatar: "dove", look: card.host_look }} size={64} /><p><strong>{card.host_name ?? "Someone"} {card.is_group ? "leads this community" : "hosts this room"}</strong><small>{card.is_group ? "Pray and read the Bible together, in live rooms" : KINDS[card.kind].label}</small></p></div> : <h2>Come in</h2>}
              <SignIn invited /><HomeScreenHint code={joinCode!} /></section>}
            <section className="card scene"><DoorPicture /><p><strong>Listen, or ask to speak</strong><small>Someone leads, others join in, and everyone follows the same verse.</small></p></section>
            {!invited && <section className="card"><h2>Come in</h2><SignIn /></section>}
            <section className="card wide"><ul className="rows">{([["🙏", "Pray for each other", "Share a request, and see when someone has prayed for you."], ["📖", "Read together", "The host leads, and the passage changes on every screen."], ["⛪", "Bring your community", "Invite people once, and they can join every room you open together. No private messages, links or money requests."]] as const).map(([e, t, x]) => (
              <li key={t} className="row"><span className="row-em em" aria-hidden>{e}</span><span className="row-main wrap"><strong>{t}</strong><small>{x}</small></span></li>))}</ul></section>
          </div>
        </> : <>
          <h1 className="say">Your name and character<span>. This is who people see in a room.</span></h1>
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
export function CreateSheet({ me, groups, first, onClose, onMade }: { me: Person; /** communities I can open a room in */ groups: Room[]; /** who it is for to begin with: a community's id, or */ first: string | "invite" | "anyone"; onClose: () => void; onMade: (r: Room) => void }) {
  const [name, setName] = useState("");
  const [to, setTo] = useState(first), pub = to === "anyone", group = groups.find((g) => g.id === to);
  const [kind, setKind] = useState<RoomKind>(pub ? "study" : "prayer");
  const [about, setAbout] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [made, setMade] = useState<Room | null>(null);
  const plain = `${KINDS[kind].label} with ${me.name}`, typed = name.trim();
  const go = async () => {
    setBusy(true); setErr("");
    try { const r = await createRoom(typed || plain, kind, pub, about, group?.id ?? null); if (group) onMade(r); else setMade(r); } catch (e) { setErr(why(e)); } finally { setBusy(false); }
  };
  if (made) return <Sheet title="Your room is ready" onClose={() => onMade(made)}><InviteBox room={made} /><button className="ss-primary" onClick={() => onMade(made)}>Go to the room</button></Sheet>;
  const who: [string, string, string, string][] = [...groups.map((g) => [g.id, GROUP_EM, g.name, "Everyone in it can join"] as [string, string, string, string]), ["invite", "💌", "People I invite", "With a link, or friends on Dwell"], ["anyone", "🌍", "Anyone on Dwell", "It shows on Discover"]];
  return (
    <Sheet title="Start a room" onClose={onClose}>
      <div className="rm-field"><span>Who is it for?</span>
        <div className="rm-kinds who" role="radiogroup" aria-label="Who is it for?">
          {who.map(([k, em, l, sub]) => <button key={k} role="radio" aria-checked={to === k} className={to === k ? "on" : ""} onClick={() => setTo(k)}><span className="em" aria-hidden>{em}</span><strong>{l}</strong><small>{sub}</small></button>)}
        </div>
        {(pub || group?.is_public) && <p className="ss-note">{pub ? "Your name and character show with it. Anyone can join and read what’s shared in it." : "This community is public, so anyone who joins it can come in and read what’s shared."}</p>}
      </div>
      <div className="rm-field"><span>What will you do?</span>
        <div className="picks in" role="group" aria-label="What will you do?">
          {(Object.keys(KINDS) as RoomKind[]).map((k) => { const I = KIND_ICON[k]; return <button key={k} className={`chip${kind === k ? " on" : ""}`} aria-pressed={kind === k} onClick={() => setKind(k)}><I size={16} />{KINDS[k].label}</button>; })}
        </div>
      </div>
      <label className="rm-field"><span>Name (optional)</span>
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={plain} /></label>
      {pub && <label className="rm-field"><span>About it (optional) <em>{about.length}/140</em></span>
        <textarea value={about} maxLength={140} rows={2} onChange={(e) => setAbout(e.target.value)} placeholder="e.g. A chapter of John. New readers welcome." /></label>}
      {err && <p className="rm-err" role="alert">{err}</p>}
      <button className="ss-primary" disabled={typed.length === 1 || busy} onClick={go}>{busy ? "Starting…" : "Start room"}</button>
      <p className="ss-note">The room closes by itself a few minutes after everyone has left.</p>
    </Sheet>
  );
}

function JoinSheet({ code, found, onClose, onIn }: { code?: string; /** a public room, instead of a link */ found?: PublicRoom; onClose: () => void; onIn: (id: string, isGroup?: boolean) => void }) {
  const [p, setP] = useState<Preview | null | undefined>(found ? { ...found, locked: false, ended: false } : undefined);
  const [reporting, setReporting] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { if (code) previewRoom(code).then(setP).catch(() => setP(null)); }, [code]);
  // already in it (for example, opened from a notification): go straight in
  useEffect(() => { if (p?.joined) onIn(p.id, p.is_group); }, [p]); // eslint-disable-line react-hooks/exhaustive-deps
  const join = async () => {
    if (p?.joined) { onIn(p.id, p.is_group); return; }
    setBusy(true); setErr("");
    try { onIn(await (found ? joinPublic(found.id) : joinRoom(code!)), p?.is_group); } catch (e) { setErr(why(e)); } finally { setBusy(false); }
  };
  const I = p ? KIND_ICON[p.kind] : HandsPraying, what = p?.is_group ? "community" : "room", into = p?.group_name && !p.in_group ? p.group_name : null;
  if (reporting && p) return <ReportSheet room={p.id} t={{ kind: "room" }} onClose={() => setReporting(false)} onSent={() => { setReporting(false); setSent(true); }} />;
  return (
    <Sheet title={!p ? "Invite" : found ? `Public ${what}` : `Join a ${what}`} onClose={onClose}>
      {p === undefined ? <Wait />
        : p === null ? <p className="rm-muted">This invite link doesn’t work any more. Ask for a new one.</p>
        : (
          <>
            <div className="rm-preview">
              {p.is_group ? <span className="row-pic em" aria-hidden>{GROUP_EM}</span> : <span className={`rm-kind big k-${p.kind}`}><I size={24} /></span>}
              <strong>{p.name}</strong>
              <small>{p.is_group ? "Community · led by" : `${KINDS[p.kind].label}${p.group_name ? ` in ${p.group_name}` : ""} · hosted by`} {p.host_name ?? "someone"} · {p.members} {p.members === 1 ? "person" : "people"}</small>
              {p.starts_at && new Date(p.starts_at) > new Date() && <small><CalendarBlank size={16} /> Starts {when(p.starts_at)}</small>}
              {p.about && <p>{p.about}</p>}
            </div>
            {p.ended ? <p className="rm-muted">This {what} has {p.is_group ? "closed" : "ended"}.</p>
              : p.locked && !p.joined ? <p className="rm-muted">{p.is_group ? "The leader" : "The host"} has locked this {what}. No one new can join right now.</p>
              : <p className="ss-note">{into ? `This room belongs to ${into}, so joining it adds you to the community too. ` : ""}People in the {into ? "community" : what} will see your name, character and short line.{found && ` It’s open to anyone, so be careful what you share.${p.is_group ? "" : " You join listening, and can ask to speak."}`}</p>}
            {err && <p className="rm-err" role="alert">{err}</p>}
            <button className="ss-primary" disabled={busy || p.ended || (p.locked && !p.joined)} onClick={join}>{p.joined ? `Open the ${what}` : busy ? "Joining…" : "Join"}</button>
            {code && !p.joined && <HomeScreenHint code={code} />}
            {found && (sent ? <p className="ss-note" role="status">Thank you. Your report was sent.</p> : <button className="link" onClick={() => setReporting(true)}>Report this {what}</button>)}
          </>
        )}
    </Sheet>
  );
}
