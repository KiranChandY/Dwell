"use client";
/**
 * A live room. The host and the people the host brings up are on the stage and can speak; everyone else listens,
 * and can raise a hand to ask. Put the room away (the arrow) and you stay in it, with a small bar over the rest of the
 * app; Leave takes you out. What the host is reading is pinned at the top. The chat, the passage and the prayer
 * requests open over the room on a phone and beside it on a wide screen.
 * Who may speak is kept by the database (dw_set_speaker) and followed by every phone (lib/voice.ts).
 */
import { Wait } from "./Wait";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  HandsPraying, LockIcon, LockOpen, Prohibit, SignOut, ChatText, DoorOpen, SpeakerSlash, SpeakerHigh, CalendarBlank, MapTrifold, Send,
  Trash2, Flag, MoreHorizontal, ShareIos, Check, X, ChevronDown, ChevronLeft, ChevronRight, BookOpenText, Bell, Mic, MicOff, HandPalm, Headphones, Users,
} from "./icons";
import { Avatar, Sheet, label, when } from "./Rooms";
import { Reader, type SetTr } from "./Bible";
import { KIND_EM } from "./Discover";
import { InviteBox } from "./Invite";
import RoomSheet, { useNarrow, type Snap } from "./RoomSheet";
import { useVoice, mayPlay, MAX_LIVE, REACTIONS } from "@/lib/voice";
import { useAmen } from "@/lib/amen";
import { flame } from "@/lib/together";
import { AmenRing } from "./Amen";
import { RightsSheet } from "./Rights";
import { setReminders } from "@/lib/remind";
import { booksOf, getPassage, savedPlace, savePlace, type Translation } from "@/lib/passage";
import {
  KINDS, leaveRoom, setRoom, removeMember, muteMember, setSpeaker, roomHere, roomNotify, setRoomNotify, callRoom, endInGroup, makeGroup,
  sendMessage, removeMessage, addPrayer, removePrayer, setPrayed, report, blocked, block, useRoom, why,
  type Person, type Room, type Prayer, type Message,
} from "@/lib/rooms";

export const REASONS: [string, string][] = [
  ["harassment", "Harassment or bullying"], ["scam", "Scam, money or contact requests"], ["inappropriate", "Inappropriate content"],
  ["false-teaching", "Misleading or harmful teaching"], ["minor-safety", "A child may be at risk"], ["other", "Something else"],
];
export type Target = { kind: "message"; m: Message } | { kind: "prayer"; p: Prayer } | { kind: "person"; uid: string } | { kind: "room" };
type Tab = "passage" | "chat" | "prayer";

export default function RoomView({ id, uid, me, tr, setTr, mini, onMini, onOpen, onLeave, onFollow, onGroup }: {
  id: string; uid: string; me: Person | null; tr: Translation; setTr: SetTr;
  /** put away: only the small bar shows, and you are still in the room */
  mini: boolean;
  onMini: () => void; onOpen: () => void; onLeave: () => void; onFollow: (ref: string) => void;
  /** this turned out to be a community, not a room */
  onGroup: (id: string) => void;
}) {
  const R = useRoom(id, uid);
  const narrow = useNarrow();
  const [tab, setTab] = useState<Tab>("chat");
  const [panel, setPanel] = useState(false);
  const [snap, setSnap] = useState<Snap>("mid");
  const [menu, setMenu] = useState(false);
  const [invite, setInvite] = useState(false);
  const [fun, setFun] = useState(false), [rights, setRights] = useState(false);
  const [seen, setSeen] = useState(0);                              // chat read so far
  const [notifyOn, setNotifyOn] = useState<boolean | null>(null);
  const [act, setAct] = useState<Target | null>(null);
  const [reporting, setReporting] = useState<Target | null>(null);
  const [toast, setToast] = useState("");
  const toastT = useRef(0);
  const say = (s: string) => { setToast(s); window.clearTimeout(toastT.current); toastT.current = window.setTimeout(() => setToast(""), 3600); };
  useEffect(() => () => window.clearTimeout(toastT.current), []);
  const [, bump] = useState(0);
  const blockedSet = useMemo(() => blocked(), [act, reporting]); // eslint-disable-line react-hooks/exhaustive-deps

  const room = R.room, ended = !!room?.ended;
  const isHost = !!room && room.host === uid;
  const leader = R.group?.host === uid, keepsList = R.group ? leader : isHost; // who may remove a prayer request
  const isGroup = !!room?.is_group;
  useEffect(() => { if (isGroup) onGroup(id); }, [isGroup]); // eslint-disable-line react-hooks/exhaustive-deps
  const myRow = R.members.find((m) => m.user_id === uid);
  // only what matters for the sound, so a message or a new profile doesn't disturb it
  const key = R.members.map((m) => `${m.user_id}${m.role === "host" || m.speaker ? "s" : ""}${m.muted ? "m" : ""}`).sort().join() + "|" + [...blockedSet].join();
  const rules = useMemo(() => ({
    host: room?.host ?? null,
    members: new Set(R.members.map((m) => m.user_id)),
    speakers: new Set(R.members.filter((m) => m.role === "host" || m.speaker).map((m) => m.user_id)),
    silenced: new Set([...blockedSet, ...R.members.filter((m) => m.muted).map((m) => m.user_id)]),
    fun: room?.fun ?? "all",
  }), [key, room?.host, room?.fun]); // eslint-disable-line react-hooks/exhaustive-deps
  const V = useVoice(id, uid, rules);
  const round = Object.keys(V.present).filter((u) => rules.members.has(u) && !blockedSet.has(u)).sort();
  const M = useAmen({ uid, here: round, rules, on: V.status === "on", away: !!mini, send: V.amenSend, listen: V.amenListen });

  // opening a room puts you in it, listening; when it ends, or you are removed, you are out
  const ready = !!room && !!myRow && !ended && !R.gone && !isGroup;
  useEffect(() => { if (ready) V.join(); else V.leave(); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (V.notice) say(V.notice); }, [V.notice]);
  // Today shows people in this room who is here; Discover only counts them, and only for public rooms
  useEffect(() => {
    if (!ready) return;
    const beat = () => roomHere(id, true), t = window.setInterval(beat, 60000);
    beat();
    return () => { window.clearInterval(t); roomHere(id, false); };
  }, [ready, id]);
  // tell me when the host moves me
  const was = useRef<boolean | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (was.current === false && V.canSpeak) say("You can speak now. Turn on your microphone when you’re ready.");
    if (was.current === true && !V.canSpeak) say(myRow?.muted ? "The host has muted you. You can still listen." : "You’re listening now.");
    was.current = V.canSpeak;
  }, [V.canSpeak, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const mayAsk = isHost || room?.hands !== false, play = mayPlay(rules, uid);
  useEffect(() => { if (!mayAsk && V.meta.hand) V.setHand(false); }, [mayAsk, V.meta.hand]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!play) setFun(false); }, [play]);

  // in a quick room the next person takes over when the host leaves
  const led = useRef<boolean | null>(null);
  useEffect(() => { if (!ready) return; if (led.current === false && isHost) say("You’re the host now, because the last one left."); led.current = isHost; }, [isHost, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const tryDo = async (f: () => Promise<unknown>, ok?: string) => { try { await f(); if (ok) say(ok); R.refresh(); } catch (e) { say(why(e)); } };
  useEffect(() => { roomNotify(id).then(setNotifyOn).catch(() => {}); }, [id]);
  // a host who opens a study room with no passage yet starts at John 1:1
  useEffect(() => {
    if (room && isHost && room.kind !== "prayer" && !room.passage && !room.ended) setRoom(room.id, { passage: "John.1.1" }).catch(() => {});
  }, [room, isHost]);
  useEffect(() => { if (room) setTab(room.kind === "prayer" ? "prayer" : "passage"); }, [room?.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  // on a wide screen the panel starts open beside the room
  useEffect(() => { setPanel(!narrow); }, [narrow]);
  const lastId = R.messages.reduce((m, x) => Math.max(m, x.id), 0);
  const reading = panel && tab === "chat" && !mini;
  useEffect(() => { if (reading) setSeen(lastId); }, [reading, lastId]);
  useEffect(() => { if (lastId && !seen) setSeen(lastId); }, [lastId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (R.gone && mini) onLeave(); }, [R.gone, mini]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = (u: string | null) => (u ? R.people[u]?.name ?? "Someone" : "Anonymous");
  const toasts = toast && createPortal(<div className={`rm-toast${mini ? " high" : ""}`} role="status">{toast}</div>, document.body);

  if (R.gone) {
    return mini ? null : (
      <div className="home"><main className="page">
        <header className="top"><button className="round card-btn" onClick={onLeave} aria-label="Back"><ChevronLeft size={20} /></button></header>
        <p className="none">You are no longer in this room.</p>
      </main></div>
    );
  }
  if (!room) return mini ? null : <div className="live"><Wait /></div>;

  /* who is where: on the stage, listening, or not here now */
  const hereNow = new Set([...R.here, ...Object.keys(V.present), uid]);
  const order = [...R.members].sort((a, b) => Number(b.role === "host") - Number(a.role === "host") || a.joined_at.localeCompare(b.joined_at)).map((m) => m.user_id);
  const here = ended ? [] : order.filter((u) => hereNow.has(u)), away = order.filter((u) => ended || !hereNow.has(u));
  const stage = here.filter((u) => rules.speakers.has(u)), crowd = here.filter((u) => !rules.speakers.has(u));
  const hands = isHost && mayAsk ? crowd.filter((u) => V.present[u]?.hand && !rules.silenced.has(u)) : [];
  const unread = R.messages.some((m) => m.id > seen && m.user_id !== uid && !m.removed && !blockedSet.has(m.user_id));
  const latest = [...R.messages].reverse().find((m) => !m.removed && !blockedSet.has(m.user_id));
  const soon = !ended && room.starts_at && new Date(room.starts_at) > new Date() ? room.starts_at : null;
  const open = (t: Tab) => { setTab(t); setPanel(true); };
  const close = () => { setPanel(false); setSnap("mid"); };
  const bringUp = (u: string) => tryDo(() => setSpeaker(id, u, true), `${name(u)} can speak now`);
  const moveDown = (u: string) => tryDo(() => setSpeaker(id, u, false), u === uid ? undefined : `${name(u)} is listening now`);

  if (mini) {
    const loud = stage.find((u) => V.talking.has(u)), status = hands[0] ? `${name(hands[0])} asks to speak` : V.status === "error" ? "Sound is not connected" : loud ? `${loud === uid ? "You are" : `${name(loud)} is`} speaking` : V.canSpeak ? (V.meta.mic ? "Your microphone is on" : "Your microphone is off") : V.meta.hand ? "You asked to speak" : ended ? "This room has ended" : "Listening";
    return (
      <>
        <section className="mini glass" aria-label={`In ${room.name}`}>
          <button className="mini-main" onClick={onOpen} aria-label={`Back to ${room.name}`}>
            <span className="faces">{(stage.length ? stage : here).slice(0, 2).map((u) => <Avatar key={u} p={R.people[u]} size={40} />)}</span>
            <span><strong>{room.name}</strong><small>{status}</small></span>
          </button>
          {!ended && V.status === "on" && (V.canSpeak
            ? <button className={`round inner${V.meta.mic ? " mic-on" : ""}`} onClick={() => V.setMic(!V.meta.mic)} aria-label={V.meta.mic ? "Mute" : "Unmute"}>{V.meta.mic ? <Mic size={20} /> : <MicOff size={20} />}</button>
            : !myRow?.muted && mayAsk && <button className={`round inner${V.meta.hand ? " hand-up" : ""}`} onClick={() => V.setHand(!V.meta.hand)} aria-pressed={V.meta.hand} aria-label={V.meta.hand ? "Lower your hand" : "Ask to speak"}><HandPalm size={20} /></button>)}
          <button className="round inner" onClick={onLeave} aria-label="Leave"><X size={20} /></button>
        </section>
        {toasts}
      </>
    );
  }

  const seat = (u: string, big = false) => {
    const v = V.present[u], r = V.reacts[u], host = u === room.host, onStage = rules.speakers.has(u), hush = rules.silenced.has(u);
    const state = [host && "host", onStage && big && (hush ? "muted" : v?.mic ? "microphone on" : "microphone off"), V.talking.has(u) && "speaking", v?.hand && "asks to speak", blockedSet.has(u) && "blocked"].filter(Boolean).join(", ");
    return (
      <li key={u}><button className={`seat${V.talking.has(u) ? " talking" : ""}`} onClick={() => setAct({ kind: "person", uid: u })} aria-label={`${u === uid ? "You" : name(u)}${state ? `, ${state}` : ""}`}>
        <span className="seat-av"><Avatar p={R.people[u]} size={big ? 96 : 64} />
          {big && (!v?.mic || hush) && <i className="seat-mic"><MicOff size={16} /></i>}
          {v?.hand && !onStage && <i className="seat-hand em">✋</i>}
          {r && <i className="seat-react em" key={r.n}>{r.r}</i>}
        </span>
        <strong>{host && <i className="seat-host" aria-hidden>✱</i>}<span>{u === uid ? "You" : name(u)}</span></strong>
      </button></li>
    );
  };

  /* the one big button: my microphone if I can speak, or asking to */
  const main = V.status === "error" ? <button className="ss-primary" onClick={V.join}>Connect again</button>
    : V.status === "full" ? <button className="ss-secondary" onClick={V.join}>Try again</button>
    : V.status === "unsupported" ? null
    : V.status !== "on" ? <button className="ss-primary" disabled>Joining…</button>
    : myRow?.muted ? <button className="ss-secondary" disabled><MicOff size={20} /> Muted</button>
    : V.canSpeak ? <button className={V.meta.mic ? "ss-primary mic-on" : "ss-primary"} onClick={() => V.setMic(!V.meta.mic)} aria-pressed={V.meta.mic}>{V.meta.mic ? <><Mic size={20} /> Mute</> : <><MicOff size={20} /> Unmute</>}</button>
    : !mayAsk ? <button className="ss-secondary" disabled><Headphones size={20} /> Listening</button>
    : <button className={V.meta.hand ? "ss-secondary hand-up" : "ss-primary"} onClick={() => V.setHand(!V.meta.hand)} aria-pressed={V.meta.hand}><HandPalm size={20} fill="currentColor" /> {V.meta.hand ? "Asked" : "Ask to speak"}</button>;

  const notes: ReactNode[] = [];
  if (ended) notes.push(<p className="rm-banner" key="e">This room has ended. You can still read what was shared.</p>);
  if (soon) notes.push(<p className="rm-banner" key="s"><CalendarBlank size={16} /> Starts {when(soon)}. You can share requests now.</p>);
  if (myRow?.muted) notes.push(<p className="rm-banner warn" key="m">The host has muted you. You can still listen, read and pray.</p>);
  if (V.needTap) notes.push(<button className="rm-banner" key="t"><SpeakerHigh size={16} /> Tap to hear the room</button>);
  if (V.status === "error") notes.push(<p className="rm-banner warn" key="x">Couldn’t connect the sound. Check your connection and try again.</p>);
  if (V.status === "full") notes.push(<p className="rm-banner" key="f">{MAX_LIVE} people are listening already, so you can’t hear the room right now. You can still read, chat and pray.</p>);
  if (V.status === "unsupported") notes.push(<p className="rm-banner" key="u">Sound doesn’t work in this browser. Try Chrome or Safari.</p>);
  const lost = [...V.failed].filter((u) => rules.speakers.has(u));
  if (lost.length) notes.push(<p className="rm-banner warn" key="l">Couldn’t connect to {lost.map(name).join(", ")}. Some networks block calls; try Wi-Fi.</p>);

  return (
    <div className={`live${panel && !narrow ? " beside" : ""}`} aria-label={room.name}>
      <header className="live-top">
        <button className="round glass" onClick={onMini} aria-label="Put the room away and stay in it"><ChevronDown size={24} /></button>
        <span />
        <button className="round glass" onClick={() => setInvite(true)} aria-label="Share the room"><ShareIos size={20} /></button>
        <button className="live-leave glass" onClick={onLeave}><span className="em" aria-hidden>✌️</span> Leave</button>
      </header>

      <main className="live-scroll">
        <div className="live-in">
          <div className="live-title">
            <p><span className="em" aria-hidden>{KIND_EM[room.kind]}</span> {R.group?.name ?? KINDS[room.kind].label}{room.is_public && <> · Public</>}{room.locked && <> · <LockIcon size={16} /> Locked</>}</p>
            <button className="round" onClick={() => setMenu(true)} aria-label="Room menu"><MoreHorizontal size={24} /></button>
            <h1>{room.name}</h1>
            <small>{ended ? `${order.length} ${order.length === 1 ? "person" : "people"}` : `${here.length} here now · Nothing is recorded`}</small>
          </div>
          {notes}
          {!ended && !soon && here.length < 2 && (V.status === "on" || V.status === "error") && <section className="card now"><strong className="big">It’s just you so far</strong><p>{R.group ? `People in ${R.group.name} can see this room and join. You can also send someone the link.` : room.is_public ? "This room shows on Discover. You can also send someone the link." : "Send someone the link, and they can come straight in."}</p><button className="ss-primary" onClick={() => setInvite(true)}><ShareIos size={20} /> Invite someone</button></section>}
          {room.kind !== "prayer" || room.passage || isHost ? <Pinned room={room} tr={tr} isHost={isHost} host={R.people[room.host]} onOpen={() => open("passage")} /> : null}

          {stage.length > 0 && <ul className="stage" aria-label="Speaking">{stage.map((u) => seat(u, true))}</ul>}
          {stage.length === 0 && !ended && <p className="none">No one is up to speak yet.</p>}
          {crowd.length > 0 && <><h2>Listening</h2><ul className="crowd">{crowd.map((u) => seat(u))}</ul></>}
          {away.length > 0 && <><h2>{ended ? "Who was in it" : "Not here now"}</h2><ul className="crowd away">{away.map((u) => seat(u))}</ul></>}
        </div>
      </main>

      <footer className="live-bar">
        {hands[0] && (
          <div className="live-hand" role="status">
            <Avatar p={R.people[hands[0]]} size={40} />
            <span><strong>{name(hands[0])}</strong><small>Asks to speak{hands.length > 1 ? ` · ${hands.length - 1} more` : ""}</small></span>
            <button className="rm-small-btn ghost" onClick={() => V.hostSend("lower", hands[0])}>Not now</button>
            <button className="rm-small-btn" onClick={() => bringUp(hands[0])}>Let speak</button>
          </div>
        )}
        <button className="live-last" onClick={() => open("chat")}>
          {latest ? <><Avatar p={R.people[latest.user_id]} size={24} /><span><strong>{latest.user_id === uid ? "You" : name(latest.user_id)}</strong> {latest.body}</span></>
            : <><ChatText size={20} /><span>{ended || (room.chat === "host" && !isHost) ? "No messages yet" : "Say hello"}</span></>}
        </button>
        <div className="live-do">
          {!ended && main}
          <span className="gap" />
          <button className="round inner" onClick={() => open("prayer")} aria-label={`Prayer requests, ${R.prayers.length}`}><HandsPraying size={24} />{R.prayers.length > 0 && <b>{R.prayers.length > 99 ? "99+" : R.prayers.length}</b>}</button>
          <button className="round inner" onClick={() => open("chat")} aria-label={unread ? "Chat, new messages" : "Chat"}><ChatText size={24} />{unread && <i />}</button>
          {!ended && V.status === "on" && play && <button className="round inner em" onClick={() => setFun(true)} aria-haspopup="dialog" aria-label="Fun: reactions and Amen together">🎉</button>}
        </div>
      </footer>

      {M.a && <AmenRing a={M.a} uid={uid} here={round} people={R.people} holding={M.holding} onHold={M.hold} onLeave={M.leave} />}
      {panel && narrow && <button className="live-veil" onClick={close} aria-label="Back to the room" />}
      {panel && (
        <RoomSheet tab={tab} snap={snap} setSnap={setSnap} onClose={close} top={
          <div className="rm-panel-head">
            <div className="rm-panel-tabs" role="tablist">
              {([["passage", "Passage"], ["chat", "Chat"], ["prayer", "Prayer"]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
            </div>
            <button className="rm-panel-x round" onClick={close} aria-label="Close the panel"><X size={20} /></button>
          </div>
        }>
          {tab === "passage" ? <Passage room={room} isHost={isHost} tr={tr} setTr={setTr} onFollow={() => room.passage && onFollow(room.passage)} say={say} />
            : tab === "chat" ? <Chat R={R} uid={uid} me={me} room={room} blockedSet={blockedSet} name={name} onAct={setAct} say={say} />
            : <Prayers R={R} uid={uid} room={room} group={R.group?.name} blockedSet={blockedSet} name={name} onAct={setAct} say={say} />}
        </RoomSheet>
      )}

      {fun && V.status === "on" && play && (
        <Sheet title="Fun" onClose={() => setFun(false)}>
          <div className="fun-reacts" role="group" aria-label="Reactions">{REACTIONS.map((r, i) => { const l = ["Praying", "Love", "Praise", "Applause"][i]; return <button key={r} onClick={() => { V.react(r); setFun(false); }}><span className="em" aria-hidden>{r}</span>{l}</button>; })}</div>
          <ul className="rows"><li><button className="row" disabled={!V.canSpeak || round.length < 2} onClick={() => { setFun(false); M.start(); }}><span className="row-pic em" aria-hidden>🙏</span><span className="row-main wrap"><strong>Amen together</strong><small>{!V.canSpeak ? "Someone who can speak starts it, and you join in" : round.length < 2 ? "For when someone else is here" : "Everyone holds a button to end a prayer as one"}</small></span>{V.canSpeak && round.length > 1 && <ChevronRight size={20} />}</button></li></ul>
          {isHost && <button className="link" onClick={() => { setFun(false); setRights(true); }}>Choose who can use these</button>}
        </Sheet>
      )}
      {rights && <RightsSheet room={room} mine={isHost && !ended} onClose={() => setRights(false)} onChanged={R.refresh} />}
      {invite && <Sheet title="Share the room" onClose={() => setInvite(false)}><InviteBox room={room} /></Sheet>}

      {menu && (
        <Sheet title={room.name} onClose={() => setMenu(false)}>
          <div className="rm-menu">
            {!ended && !room.quick && notifyOn !== null && (
              <label className="toggle rm-notify">
                <Bell size={20} />
                <span className="toggle-text"><strong>Notifications for this room</strong><small>When the host says you’re starting</small></span>
                <input type="checkbox" checked={notifyOn} onChange={(e) => { const v = e.target.checked; setNotifyOn(v); setRoomNotify(room.id, v).catch((er) => { setNotifyOn(!v); say(why(er)); }); }} />
                <span className="switch" aria-hidden />
              </label>
            )}
            <button className="pf-row" onClick={() => { setMenu(false); setRights(true); }}><Users size={20} /><span><strong>Who can do what</strong><small>{isHost ? "Fun, chat and asking to speak" : "What the host and you can do here"}</small></span></button>
            {isHost && !ended && <>
              {!room.quick && <button className="pf-row" onClick={() => { setMenu(false); tryDo(() => callRoom(room.id), "Sent to everyone who has notifications on"); }}>
                <Bell size={20} /><span><strong>Let everyone know we’re starting</strong><small>A notification to the people in this room</small></span></button>}
              {!room.quick && <button className="pf-row" onClick={() => { if (confirm("Turn this room into a community? Its people, prayer requests and link stay. Its chat goes away, and you meet in live rooms inside it. This can’t be undone.")) { setMenu(false); makeGroup(room.id).then(() => onGroup(room.id)).catch((e) => say(why(e))); } }}>
                <Users size={20} /><span><strong>Turn into a community</strong><small>Keeps its people and prayer requests</small></span></button>}
              {stage.length > 1 && <button className="pf-row" onClick={() => { setMenu(false); V.hostSend("muteall"); say("All other microphones are off. They can unmute when it’s their turn."); }}>
                <MicOff size={20} /><span><strong>Turn off all microphones</strong><small>Except yours</small></span></button>}
              <button className="pf-row" onClick={() => { setMenu(false); tryDo(() => setRoom(room.id, { locked: !room.locked }), room.locked ? "Room unlocked" : "Room locked: no one new can join"); }}>
                {room.locked ? <LockOpen size={20} /> : <LockIcon size={20} />}<span><strong>{room.locked ? "Unlock the room" : "Lock the room"}</strong><small>{room.locked ? "Let new people join again" : "Stop anyone new from joining"}</small></span></button>
              <button className="pf-row danger" onClick={() => { if (confirm("End this room for everyone? No one can speak or post after it ends.")) { setMenu(false); tryDo(() => setRoom(room.id, { ended: true }), "Room ended"); } }}>
                <DoorOpen size={20} /><span><strong>End the room</strong><small>For everyone</small></span></button>
            </>}
            {!isHost && leader && !ended && <button className="pf-row danger" onClick={() => { if (confirm("End this room for everyone? No one can speak or post after it ends.")) { setMenu(false); tryDo(() => endInGroup(room.id), "Room ended"); } }}>
              <DoorOpen size={20} /><span><strong>End the room</strong><small>As leader of {R.group?.name}</small></span></button>}
            {!isHost && <button className="pf-row" onClick={() => { setMenu(false); setReporting({ kind: "room" }); }}><Flag size={20} /><span><strong>Report this room</strong><small>Our team reviews every report</small></span></button>}
            {room.quick && !ended && <p className="ss-note">This room closes by itself a few minutes after everyone has left.</p>}
            {!room.quick && <button className="pf-row danger" onClick={() => { if (confirm(isHost ? "Give up your place in this room? Another person will become the host, or the room ends if you are the last one." : "Give up your place in this room? You’ll need an invite to come back.")) { setMenu(false); leaveRoom(room.id).then(onLeave).catch((e) => say(why(e))); } }}>
              <SignOut size={20} /><span><strong>Give up my place</strong><small>Takes the room off your list</small></span></button>}
          </div>
        </Sheet>
      )}

      {act && act.kind !== "room" && (() => {
        const target = act;
        const who = target.kind === "person" ? target.uid : target.kind === "message" ? target.m.user_id : target.p.author;
        const mine = target.kind === "message" ? target.m.user_id === uid : target.kind === "prayer" ? R.mine.has(target.p.id) : who === uid;
        const member = who ? R.members.find((m) => m.user_id === who) : undefined;
        const p = who ? R.people[who] : null;
        const title = target.kind === "person" ? name(who) : target.kind === "message" ? "Message" : "Prayer request";
        const remove = () => { setAct(null); tryDo(() => target.kind === "message" ? removeMessage(target.m.id) : removePrayer((target as { p: Prayer }).p.id), "Removed"); };
        const up = !!who && rules.speakers.has(who), isHere = !!who && here.includes(who);
        return (
          <Sheet title={title} onClose={() => setAct(null)}>
            {target.kind === "person" && <div className="live-who"><Avatar p={p} size={80} /><p>{who === room.host ? "Host" : !isHere ? "Not here now" : up ? "Can speak" : "Listening"}{p?.bio && <small>{p.bio}</small>}</p></div>}
            <div className="rm-menu">
              {target.kind === "person" && !ended && member && member.role !== "host" && (isHost ? <>
                {up ? <>
                  {V.present[member.user_id]?.mic && <button className="pf-row" onClick={() => { setAct(null); V.hostSend("mute", member.user_id); say(`${name(who)}’s microphone is off`); }}>
                    <MicOff size={20} /><span><strong>Turn off their microphone</strong><small>They can turn it on again</small></span></button>}
                  <button className="pf-row" onClick={() => { setAct(null); moveDown(member.user_id); }}><Headphones size={20} /><span><strong>Move to listening</strong><small>They can ask to speak again</small></span></button>
                </> : !member.muted && isHere && <button className="pf-row" onClick={() => { setAct(null); bringUp(member.user_id); }}><Mic size={20} /><span><strong>Let {name(who)} speak</strong><small>Their microphone stays off until they turn it on</small></span></button>}
              </> : mine && up && <button className="pf-row" onClick={() => { setAct(null); moveDown(uid); }}><Headphones size={20} /><span><strong>Go back to listening</strong><small>You can ask to speak again</small></span></button>)}
              {mine && target.kind !== "person" && <button className="pf-row danger" onClick={remove}><Trash2 size={20} /><span><strong>Remove</strong></span></button>}
              {!mine && (target.kind === "prayer" ? keepsList : isHost) && target.kind !== "person" && <button className="pf-row danger" onClick={remove}><Trash2 size={20} /><span><strong>Remove for everyone</strong><small>{target.kind === "prayer" && R.group ? "As leader" : "As host"}</small></span></button>}
              {!mine && <button className="pf-row" onClick={() => { setAct(null); setReporting(target); }}><Flag size={20} /><span><strong>Report</strong><small>Our team reviews every report</small></span></button>}
              {!mine && who && <button className="pf-row" onClick={() => { block(who); setReminders(who, false).catch(() => {}); flame(who, "stop").catch(() => {}); setAct(null); bump((n) => n + 1); say(`${name(who)} is blocked. You won’t hear them or see their messages.`); }}><Prohibit size={20} /><span><strong>Block {name(who)}</strong><small>Hide their voice, messages and requests on this device</small></span></button>}
              {isHost && member && member.role !== "host" && <>
                <button className="pf-row" onClick={() => { setAct(null); tryDo(() => muteMember(room.id, member.user_id, !member.muted), member.muted ? "Unmuted" : "Muted"); }}>
                  {member.muted ? <SpeakerHigh size={20} /> : <SpeakerSlash size={20} />}<span><strong>{member.muted ? "Unmute" : "Mute"} {name(who)}</strong><small>{member.muted ? "Let them post, and ask to speak" : "They can listen and read, but not speak or post"}</small></span></button>
                <button className="pf-row danger" onClick={() => { if (confirm(`Remove ${name(who)} from the room? They won’t be able to rejoin.`)) { setAct(null); tryDo(() => removeMember(room.id, member.user_id), "Removed from the room"); } }}>
                  <SignOut size={20} /><span><strong>Remove from the room</strong><small>They can’t rejoin</small></span></button>
              </>}
              {target.kind === "prayer" && !who && !mine && <p className="ss-note">This request was shared anonymously.</p>}
            </div>
          </Sheet>
        );
      })()}

      {reporting && <ReportSheet room={reporting.kind === "prayer" ? reporting.p.room_id : room.id} t={reporting} onClose={() => setReporting(null)} onSent={() => { setReporting(null); say("Thank you. We’ll look at it."); }} />}
      {toasts}
    </div>
  );
}

/** pinned at the top: the verse the host is on */
function Pinned({ room, tr, isHost, host, onOpen }: { room: Room; tr: Translation; isHost: boolean; host?: Person; onOpen: () => void }) {
  const [text, setText] = useState("");
  const at = room.passage;
  useEffect(() => {
    let live = true; setText("");
    if (at) { const [b, c, v] = at.split("."); getPassage(`${b}.${c}`, tr).then((l) => { if (live) setText(l.find((x) => x.verse === Number(v || 1))?.text ?? ""); }).catch(() => {}); }
    return () => { live = false; };
  }, [at, tr]);
  if (!at && room.ended) return null;
  return (
    <div className="pin">
      <button className="card" onClick={onOpen}>
        <span className="pin-pic em" aria-hidden>📖</span>
        <span><strong>{at ? label(at) : isHost ? "Choose a passage" : "No passage yet"}</strong><small>{at ? text || "Open the passage" : isHost ? "Everyone sees the verse you are on" : "The host can share one here"}</small></span>
      </button>
      {at && <p><Avatar p={host} size={24} /> Shared by {isHost ? "you" : host?.name ?? "the host"}</p>}
    </div>
  );
}

export function ReportSheet({ room, t, onClose, onSent }: { room: string; t: Target; onClose: () => void; onSent: () => void }) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const send = async () => {
    setBusy(true); setErr("");
    try {
      await report({
        room, reason, note,
        target: t.kind === "person" ? t.uid : t.kind === "message" ? t.m.user_id : t.kind === "prayer" ? t.p.author : null,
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
      <p className="ss-note">This goes to the people who look after Dwell, with your name{t.kind === "message" || t.kind === "prayer" ? " and a copy of what was written" : ""}. The person you report isn’t told.</p>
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
      {shown.length === 0 ? <p className="rm-muted">{room.chat === "host" && room.host !== uid ? "No messages yet." : "No messages yet. Say hello, or share what you are reading."}</p> : (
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
      {!room.ended && room.chat === "host" && room.host !== uid ? <p className="ss-note">Only the host can write here. You can read along.</p> : !room.ended && me && (
        <form className="rm-compose" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="Write a message" aria-label="Message" />
          <button type="submit" disabled={!text.trim() || busy} aria-label="Send"><Send size={20} /></button>
        </form>
      )}
    </section>
  );
}

export function Prayers({ R, uid, room, group, blockedSet, name, onAct, say }: {
  R: RoomState; uid: string; room: Room; /** the community whose list this is, when it isn't the room's own */ group?: string; blockedSet: Set<string>; name: (u: string | null) => string; onAct: (t: Target) => void; say: (s: string) => void;
}) {
  const to = room.group_id ?? room.id, whose = group ?? (room.is_group ? room.name : null);
  const [text, setText] = useState("");
  const [anon, setAnon] = useState(false);
  const [busy, setBusy] = useState(false);
  const count = (id: number) => R.prayed.filter((x) => x.prayer_id === id).length;
  const did = (id: number) => R.prayed.some((x) => x.prayer_id === id && x.user_id === uid);
  const list = R.prayers.filter((p) => !p.author || !blockedSet.has(p.author));
  const add = async () => {
    setBusy(true);
    try { await addPrayer(to, text.trim(), anon); setText(""); setAnon(false); R.refresh(); } catch (e) { say(why(e)); } finally { setBusy(false); }
  };
  const tap = async (p: Prayer) => {
    try { await setPrayed(p, uid, !did(p.id)); } catch (e) { say(why(e)); }
  };
  return (
    <section className="rm-prayers">
      {!room.ended && (
        <div className="rm-add-prayer">
          <textarea value={text} maxLength={500} rows={2} onChange={(e) => setText(e.target.value)} placeholder={whose ? `Share a prayer request with ${whose}` : "Share a prayer request with this room"} aria-label="Prayer request" />
          {room.is_public && <small>This {room.is_group || group ? "community" : "room"} is public. Anyone on Dwell can join and read this.</small>}
          <div className="rm-add-row">
            <label className="rm-check small"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /><span>Share without my name</span></label>
            <button className="rm-small-btn" disabled={text.trim().length < 3 || busy} onClick={add}>{busy ? "Sharing…" : "Share"}</button>
          </div>
        </div>
      )}
      {list.length === 0 ? <p className="rm-muted">No requests yet. Share one, and others {whose ? "" : "in the room "}can pray with you.</p> : (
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
      <p className="ss-note">{whose ? `Requests are seen by everyone in ${whose}, stay when a room closes, and disappear after 30 days.` : "Requests are seen only by people in this room and disappear after 30 days."}</p>
    </section>
  );
}

/* ───────────── Bible study: the host picks a verse and everyone sees it. Anyone can read around it on their own. ───────────── */
function Passage({ room, isHost, tr, setTr, onFollow, say }: { room: Room; isHost: boolean; tr: Translation; setTr: SetTr; onFollow: () => void; say: (s: string) => void }) {
  const on = room.passage, [book, c, v] = (() => { const [b, cc, vv] = (on ?? savedPlace()).split("."); return [b, Number(cc), Number(vv || 1)] as const; })(), there = `${book}.${c}`;
  const [at, setAt] = useState(there), leads = isHost && !room.ended;
  useEffect(() => { if (on) setAt(there); }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const away = !on || at !== there;
  const show = (ref: string) => setRoom(room.id, { passage: ref }).catch((e) => say(why(e)));
  const step = async (d: 1 | -1) => {
    if (d === -1 && v > 1) return show(`${there}.${v - 1}`);
    const l = await getPassage(there, tr).catch(() => []), after = l.find((x) => x.verse > v);
    if (d === 1 && after) return show(`${there}.${after.verse}`);
    const books = await booksOf(tr).catch(() => []), n = books.find((b) => b.osis === book)?.chapters ?? c;
    if (d === 1 ? c < n : c > 1) show(`${book}.${c + d}.1`); else say(d === 1 ? "That’s the end of the book" : "That’s the start of the book");
  };
  return (
    <section className="rm-passage bb">
      <Reader at={at} onAt={(r) => { setAt(r); if (!on) savePlace(r); }} tr={tr} setTr={setTr} mark={on && !away ? v : undefined}
        extra={leads ? (x) => (away || x !== v) && <button className="rm-small-btn" onClick={() => show(`${at}.${x}`)}>Show everyone</button> : undefined}
        head={<><header>
          <span><small>{!on ? (leads ? "Choose what to read together" : "Read on your own until the host shares a passage") : room.ended ? "Read together" : isHost ? "Everyone sees" : "The host is on"}</small>
            {on && <strong>{label(on)}</strong>}</span>
          {leads && on && !away && <><button className="round inner" onClick={() => step(-1)} disabled={v === 1 && c === 1} aria-label="Previous verse"><ChevronLeft size={20} /></button>
            <button className="round inner" onClick={() => step(1)} aria-label="Next verse"><ChevronRight size={20} /></button></>}
          {on && away && <button className="rm-small-btn ghost" onClick={() => setAt(there)}>Go back there</button>}
        </header>
        {leads && away && <button className="rm-small-btn" onClick={() => show(`${at}.1`)}>Show everyone {label(at)}</button>}</>}
        foot={on && !away && <button className="rm-small-btn ghost bb-map" onClick={onFollow}><MapTrifold size={20} /> See {label(on)} on the map</button>} />
    </section>
  );
}
