"use client";
/** A community: a church, a small group or a family. Its live rooms, its prayer requests and its people. It has no voice or chat of its own. */
import { Wait } from "./Wait";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Avatar, Sheet } from "./Rooms";
import { RoomCard, cardOf } from "./RoomCard";
import { InviteBox } from "./Invite";
import { RightsSheet } from "./Rights";
import { Garden } from "./Garden";
import { Prayers, ReportSheet, type Target } from "./Room";
import { Bell, ChevronLeft, ChevronRight, DoorOpen, Flag, HandWaving, LockIcon, LockOpen, MoreHorizontal, PlusIcon, Prohibit, ShareIos, SignOut, Trash2, Users } from "./icons";
import type { Lately } from "@/lib/activity";
import { setReminders } from "@/lib/remind";
import { flame } from "@/lib/together";
import { cleanLook, freeLook, same } from "@/lib/avatar";
import { KINDS, block, blocked, createGroup, leaveRoom, removeMember, removePrayer, roomNotify, saveMe, setRoom, setRoomNotify, useRoom, why, type Room } from "@/lib/rooms";

export const GROUP_EM = "⛪";
const KEPT = "dw-same-look";   // where someone chose to go on looking like someone else
const keptLooks = (): string[] => { try { const x = JSON.parse(localStorage.getItem(KEPT) ?? "[]"); return Array.isArray(x) ? x : []; } catch { return []; } };
const keepLook = (k: string) => { const l = [...keptLooks(), k].slice(-50); try { localStorage.setItem(KEPT, JSON.stringify(l)); } catch { /* private mode */ } return l; };
const people = (x: number) => `${x} ${x === 1 ? "person" : "people"}`;

export default function Community({ id, uid, d, onBack, onEnter, onStart, onFun }: { id: string; uid: string; d: Lately; onBack: () => void; onEnter: (id: string) => void; onStart: () => void; onFun: (who: string) => void }) {
  const R = useRoom(id, uid), room = R.room;
  const [sheet, setSheet] = useState<null | "share" | "menu" | "rights">(null);
  const [act, setAct] = useState<Target | null>(null), [reporting, setReporting] = useState<Target | null>(null);
  const [all, setAll] = useState(false), [kept, setKept] = useState(keptLooks), [saving, setSaving] = useState(false);
  const [notify, setNotify] = useState<boolean | null>(null);
  const [toast, say] = useState("");
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => say(""), 3600); return () => window.clearTimeout(t); }, [toast]);
  useEffect(() => { roomNotify(id).then(setNotify).catch(() => {}); }, [id]);
  const no = useMemo(() => blocked(), [act, reporting]); // eslint-disable-line react-hooks/exhaustive-deps
  const back = <button className="round card-btn" onClick={onBack} aria-label="Back to communities"><ChevronLeft size={20} /></button>;
  if (R.gone) return <><header className="top">{back}</header><section className="card"><p className="none">You are no longer in this community.</p></section></>;
  if (!room) return <><header className="top">{back}</header><Wait /></>;

  const isHost = room.host === uid, name = (u: string | null) => (u === uid ? "You" : u ? R.people[u]?.name ?? "Someone" : "Anonymous");
  const tryDo = async (f: () => Promise<unknown>, ok: string) => { try { await f(); say(ok); R.refresh(); } catch (e) { say(why(e)); } };
  const live = d.live.filter((r) => r.group_id === id).map((r) => ({ ...cardOf(r, d, uid), from: KINDS[r.kind].label })).sort((a, b) => b.here - a.here);
  const folk = [...R.members].sort((a, b) => Number(b.role === "host") - Number(a.role === "host") || name(a.user_id).localeCompare(name(b.user_id)));
  const who = act?.kind === "person" ? act.uid : act?.kind === "prayer" ? act.p.author : null;
  // two people who look the same: the one who came later is offered a colour of their own
  const me = R.people[uid], look = cleanLook(me?.look), when = (u: string) => R.members.find((m) => m.user_id === u)?.joined_at ?? "";
  const others = R.members.filter((m) => m.user_id !== uid && !no.has(m.user_id));
  const twin = look && !room.ended && when(uid) ? others.find((m) => same(cleanLook(R.people[m.user_id]?.look), look) && (m.joined_at < when(uid) || (m.joined_at === when(uid) && m.user_id < uid))) : undefined;
  const free = look && twin ? freeLook(look, others.map((m) => cleanLook(R.people[m.user_id]?.look))) : null, twinKey = look ? `${id}:${look.c}:${look.b}` : "";
  const mine = act?.kind === "person" ? who === uid : act?.kind === "prayer" && R.mine.has(act.p.id);
  const close = () => { setSheet(null); setAct(null); };
  return (
    <>
      <header className="top">{back}<span className="top-do">
        <button className="round card-btn" onClick={() => setSheet("share")} aria-label="Share the community"><ShareIos size={20} /></button>
        <button className="round card-btn" onClick={() => setSheet("menu")} aria-label="Community menu"><MoreHorizontal size={20} /></button></span></header>
      <section className="grp">
        <span className="row-pic em" aria-hidden>{GROUP_EM}</span>
        <h1>{room.name}</h1>
        {room.about && <p>{room.about}</p>}
        <small>{people(R.members.length)}{room.is_public ? " · Public" : " · Invite only"}{room.locked && !room.ended ? " · Locked" : ""}</small>
      </section>
      {room.ended && <p className="rm-banner">This community has closed. You can still read its requests.</p>}
      <div className="deck">
        {twin && free && !kept.includes(twinKey) && <section className="ask" aria-label="You look the same as someone">
          <Avatar p={{ avatar: me.avatar, look: free }} size={40} />
          <div><small>You and {name(twin.user_id)} look the same</small><p>Change your colour to this one?</p></div>
          <div className="ask-do"><button className="ask-yes" disabled={saving} onClick={() => { setSaving(true); tryDo(() => saveMe({ name: me.name, avatar: me.avatar, bio: me.bio ?? "", look: free }), "Your colour is changed").finally(() => setSaving(false)); }}>Change it</button>
            <button className="ask-no" onClick={() => setKept(keepLook(twinKey))}>Keep mine</button></div>
        </section>}
        {!room.ended && <section className="grp-live" aria-label="Live rooms">
          {live.map((x) => <RoomCard key={x.id} x={x} onTap={() => onEnter(x.id)} />)}
          <div className="card">{!live.length && <p className="none">No one is in a room right now.</p>}
            {room.opens === "host" && !isHost ? <small>{name(room.host)} starts the rooms here. You can join them without an invite.</small>
              : <><button className="ss-primary" onClick={onStart}><PlusIcon size={20} /> Start a room</button><small>Everyone here can join it without an invite.</small></>}</div>
        </section>}
        {!room.ended && room.fun !== "off" && <Garden prayed={R.prayed} name={(u) => (no.has(u) ? null : u === uid ? "you" : R.people[u]?.name ?? null)} />}
        <section className="card"><header className="card-head"><h2><span className="em" aria-hidden>🙏</span>Prayer requests</h2></header>
          <Prayers R={R} uid={uid} room={room} blockedSet={no} name={(u) => name(u)} onAct={setAct} say={say} /></section>
        <section className="card"><header className="card-head"><h2><span className="em" aria-hidden>🤝</span>People</h2>{folk.length > 6 && <button className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `See all ${folk.length}`}</button>}</header>
          <ul className="rows">{folk.slice(0, all ? undefined : 6).map((m) => <li key={m.user_id}><button className="row" onClick={() => setAct({ kind: "person", uid: m.user_id })}><Avatar p={R.people[m.user_id]} size={40} />
            <span className="row-main"><strong>{name(m.user_id)}</strong>{m.role === "host" && <small>Leader</small>}</span><ChevronRight size={16} /></button></li>)}</ul></section>
      </div>

      {sheet === "share" && <Sheet title="Share the community" onClose={close}><InviteBox room={room} /></Sheet>}
      {sheet === "rights" && <RightsSheet room={room} mine={isHost && !room.ended} onClose={close} onChanged={R.refresh} />}
      {sheet === "menu" && <Sheet title={room.name} onClose={close}><div className="rm-menu">
        {!room.ended && notify !== null && <label className="toggle rm-notify"><Bell size={20} /><span className="toggle-text"><strong>Notifications</strong><small>When someone opens a room here</small></span>
          <input type="checkbox" checked={notify} onChange={(e) => { const v = e.target.checked; setNotify(v); setRoomNotify(id, v).catch((er) => { setNotify(!v); say(why(er)); }); }} /><span className="switch" aria-hidden /></label>}
        <button className="pf-row" onClick={() => setSheet("rights")}><Users size={20} /><span><strong>Who can do what</strong><small>{isHost ? "Starting rooms, and fun" : "What the leader and you can do here"}</small></span></button>
        {isHost && !room.ended && <>
          <button className="pf-row" onClick={() => { close(); tryDo(() => setRoom(id, { locked: !room.locked }), room.locked ? "Unlocked" : "Locked: no one new can join"); }}>{room.locked ? <LockOpen size={20} /> : <LockIcon size={20} />}<span><strong>{room.locked ? "Unlock the community" : "Lock the community"}</strong><small>{room.locked ? "Let new people join again" : "Stop anyone new from joining"}</small></span></button>
          <button className="pf-row danger" onClick={() => { if (confirm("Close this community for everyone? Its live rooms end too, and it can’t be opened again.")) { close(); tryDo(() => setRoom(id, { ended: true }), "Community closed"); } }}><DoorOpen size={20} /><span><strong>Close the community</strong><small>For everyone</small></span></button></>}
        {!isHost && <button className="pf-row" onClick={() => { close(); setReporting({ kind: "room" }); }}><Flag size={20} /><span><strong>Report this community</strong><small>Our team reviews every report</small></span></button>}
        <button className="pf-row danger" onClick={() => { if (confirm(isHost && !room.ended ? "Leave this community? Another person becomes the leader, or it closes if you are the last one." : "Leave this community and its rooms? You’ll need an invite to come back.")) leaveRoom(id).then(onBack).catch((e) => { close(); say(why(e)); }); }}><SignOut size={20} /><span><strong>Leave the community</strong><small>And its rooms</small></span></button>
      </div></Sheet>}
      {act && <Sheet title={act.kind === "person" ? name(who) : "Prayer request"} onClose={close}>
        {act.kind === "person" && <div className="live-who"><Avatar p={who ? R.people[who] : null} size={80} /><p>{who === room.host ? "Leader" : "Member"}{who && R.people[who]?.bio && <small>{R.people[who].bio}</small>}</p></div>}
        <div className="rm-menu">
          {act.kind === "person" && who && d.friends.has(who) && room.fun !== "off" && <button className="pf-row" onClick={() => { close(); onFun(who); }}><HandWaving size={20} /><span><strong>Fun with {name(who)}</strong><small>Nudge, flame, reading or a verse</small></span></button>}
          {act.kind === "prayer" && (mine || isHost) && <button className="pf-row danger" onClick={() => { const p = act.p.id; close(); tryDo(() => removePrayer(p), "Removed"); }}><Trash2 size={20} /><span><strong>{mine ? "Remove" : "Remove for everyone"}</strong>{!mine && <small>As leader</small>}</span></button>}
          {!mine && <button className="pf-row" onClick={() => { setReporting(act); close(); }}><Flag size={20} /><span><strong>Report</strong><small>Our team reviews every report</small></span></button>}
          {!mine && who && <button className="pf-row" onClick={() => { block(who); setReminders(who, false).catch(() => {}); flame(who, "stop").catch(() => {}); close(); say(`${name(who)} is blocked. You won’t hear them or see their messages.`); }}><Prohibit size={20} /><span><strong>Block {name(who)}</strong><small>Hide their voice, messages and requests on this device</small></span></button>}
          {act.kind === "person" && isHost && !mine && !room.ended && <button className="pf-row danger" onClick={() => { if (who && confirm(`Remove ${name(who)} from the community and its rooms? They won’t be able to come back.`)) { close(); tryDo(() => removeMember(id, who), "Removed from the community"); } }}><SignOut size={20} /><span><strong>Remove from the community</strong><small>They can’t come back</small></span></button>}
        </div>
      </Sheet>}
      {reporting && <ReportSheet room={id} t={reporting} onClose={() => setReporting(null)} onSent={() => { setReporting(null); say("Thank you. We’ll look at it."); }} />}
      {toast && createPortal(<div className="rm-toast high" role="status">{toast}</div>, document.body)}
    </>
  );
}

export function CreateGroupSheet({ onClose, onMade }: { onClose: () => void; onMade: (r: Room) => void }) {
  const [name, setName] = useState(""), [about, setAbout] = useState(""), [pub, setPub] = useState(false);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [made, setMade] = useState<Room | null>(null);
  const go = async () => { setBusy(true); setErr(""); try { setMade(await createGroup(name.trim(), pub, about)); } catch (e) { setErr(why(e)); } setBusy(false); };
  if (made) return <Sheet title="Now bring people in" onClose={() => onMade(made)}><InviteBox room={made} /><button className="ss-primary" onClick={() => onMade(made)}>Go to the community</button></Sheet>;
  return (
    <Sheet title="Create a community" onClose={onClose}>
      <p className="ss-note">For your church, small group or family. Invite people once, and they can join every room you open together.</p>
      <label className="rm-field"><span>Name</span><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Grace Church youth" autoFocus /></label>
      <div className="rm-field"><span>Who can join</span>
        <div className="ss-seg"><button className={pub ? "" : "on"} aria-pressed={!pub} onClick={() => setPub(false)}>People I invite</button><button className={pub ? "on" : ""} aria-pressed={pub} onClick={() => setPub(true)}>Anyone on Dwell</button></div>
        {pub && <p className="ss-note">It shows on Discover with your name and character. Anyone can join, enter its rooms and read its requests. You can’t change this later, but you can lock or close it.</p>}</div>
      <label className="rm-field"><span>About it (optional) <em>{about.length}/140</em></span><textarea value={about} maxLength={140} rows={2} onChange={(e) => setAbout(e.target.value)} placeholder="e.g. We pray together on weekday mornings." /></label>
      {err && <p className="rm-err" role="alert">{err}</p>}
      <button className="ss-primary" disabled={name.trim().length < 2 || busy} onClick={go}>{busy ? "Creating…" : "Create community"}</button>
    </Sheet>
  );
}
