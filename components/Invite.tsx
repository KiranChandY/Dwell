"use client";
/** Sharing a room: through other apps, by copying its link, or by inviting friends already on Dwell. */
import { useEffect, useState } from "react";
import { Avatar } from "./Rooms";
import { Check, ChevronLeft, LinkIcon, ShareIos, Users } from "./icons";
import { friendsOutside, invite, inviteLink } from "@/lib/invite";
import { needsHomeScreen } from "@/lib/notify";
import { why, type Person, type Room } from "@/lib/rooms";

function useCopy(url: string) {
  const [state, set] = useState<"" | "copied" | "failed">("");
  const copy = async () => { try { await navigator.clipboard.writeText(url); set("copied"); } catch { set("failed"); } window.setTimeout(() => set(""), 2500); };
  return [state, copy] as const;
}

export function InviteBox({ room }: { room: Room }) {
  const url = inviteLink(room.code), what = room.is_group ? "community" : "room";
  const [state, copy] = useCopy(url);
  const [canShare, setCanShare] = useState(false);
  const [picking, setPicking] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);
  const share = () => navigator.share({ title: room.name, text: `Join “${room.name}” on Dwell`, url }).catch((e) => { if (e?.name !== "AbortError") copy(); }); // closing the share sheet isn't a failure
  if (picking) return <Friends room={room} onBack={() => setPicking(false)} />;
  return (
    <div className="inv">
      {canShare && <button onClick={share}><span><strong>Share via…</strong><small>Messages, WhatsApp and more</small></span><i><ShareIos size={24} /></i></button>}
      <button onClick={copy}><span><strong>{state === "copied" ? "Link copied" : "Copy link"}</strong><small aria-live="polite">{state === "copied" ? "Paste it anywhere you like" : state === "failed" ? "It couldn’t be copied. Try Share instead." : `Get the ${what} link`}</small></span><i>{state === "copied" ? <Check size={24} /> : <LinkIcon size={24} />}</i></button>
      <button onClick={() => setPicking(true)}><span><strong>Invite people</strong><small>Friends already on Dwell</small></span><i><Users size={24} /></i></button>
      <p className="ss-note">{room.locked ? `The ${what} is locked, so no one new can join until ${room.is_group ? "its leader" : "the host"} unlocks it.` : room.group_id ? "People in your community can already join. Anyone else who uses this link joins the community too." : room.is_public ? `This ${what} is public. Anyone can join with the link, or from Discover.` : "Anyone with the link can join, so share it with people you know."}</p>
    </div>
  );
}

function Friends({ room, onBack }: { room: Room; onBack: () => void }) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [to, setTo] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState<string[] | null>(null);
  useEffect(() => { let on = true; friendsOutside(room.id).then((p) => on && setPeople(p), (e) => { if (on) { setPeople([]); setErr(why(e)); } }); return () => { on = false; }; }, [room.id]);
  const names = (ids: string[]) => new Intl.ListFormat("en").format(ids.map((i) => people?.find((p) => p.user_id === i)?.name ?? "Someone"));
  const pick = (id: string) => setTo((s) => { const x = new Set(s); if (!x.delete(id)) x.add(id); return x; });
  const send = async () => { setBusy(true); setErr(""); try { setSent(await invite(room.id, [...to])); } catch (e) { setErr(why(e)); } setBusy(false); };
  const left = sent ? [...to].filter((i) => !sent.includes(i)) : [];
  return (
    <>
      <button className="link inv-back" onClick={onBack}><ChevronLeft size={16} /> Other ways to share</button>
      {sent ? <div className="rm-preview" role="status"><span className="row-em em" aria-hidden>{sent.length ? "💌" : "⏳"}</span>
        {sent.length > 0 && <p>{names(sent)} will see your invite on their Today page, and as a notification if they have those on.</p>}
        {left.length > 0 && <p className="ss-note">{sent.length ? "It didn’t go to" : "It couldn’t go to"} {names(left)}. You may have invited them in the last 3 hours, or invites may be off. You can send them the link instead.</p>}
      </div> : !people ? <div className="rm-empty"><span className="rm-dot-pulse" /></div> : <>
        {people.length ? <ul className="rows">{people.map((p) => { const on = to.has(p.user_id); return (
          <li key={p.user_id}><button className="row" role="checkbox" aria-checked={on} onClick={() => pick(p.user_id)}><Avatar p={p} size={40} /><span className="row-main"><strong>{p.name}</strong></span><i className={`pick${on ? " on" : ""}`} aria-hidden>{on && <Check size={16} />}</i></button></li>); })}</ul>
          : !err && <p className="none">No one to invite yet. People you share a private room or community with show here. For anyone else, send the link.</p>}
        {err && <p className="rm-err" role="alert">{err}</p>}
        {people.length > 0 && <button className="ss-primary" disabled={!to.size || busy} onClick={send}>{busy ? "Sending…" : to.size ? `Invite ${to.size === 1 ? names([...to]) : `${to.size} people`}` : "Choose who to invite"}</button>}
      </>}
    </>
  );
}

/** On iPhone a tapped link always opens in the browser, which doesn't know who you are in the Home Screen app. */
export function HomeScreenHint({ code }: { code: string }) {
  const [show, setShow] = useState(false);
  const [state, copy] = useCopy(inviteLink(code));
  useEffect(() => setShow(needsHomeScreen()), []);
  if (!show) return null;
  return <p className="ss-note">Already use Dwell from your Home Screen? <button className="link" onClick={copy}>{state === "copied" ? "Link copied" : state === "failed" ? "Couldn’t copy" : "Copy the link"}</button>, then open Dwell there and paste it under Communities.</p>;
}
