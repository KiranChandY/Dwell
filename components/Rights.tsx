"use client";
/** Who can do what, in a room or a community. The host (or leader) chooses here; everyone else can read it. The database keeps to it (dw_set_rights). */
import { useState } from "react";
import { Sheet } from "./Rooms";
import { setRights, why, type Room } from "@/lib/rooms";

type Change = Parameters<typeof setRights>[1];
type Line = { em: string; title: string; note: string; now: string; picks: [string, string, Change][] };

export function RightsSheet({ room, mine, onClose, onChanged }: { room: Room; /** I'm the host, or the leader */ mine: boolean; onClose: () => void; onChanged: () => void }) {
  const [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const group = !!room.is_group, head = group ? "leader" : "host", only = mine ? "Only me" : `Only the ${head}`, fun = room.fun ?? "all";
  const lines: Line[] = group ? [
    { em: "🏡", title: "Start rooms", note: "Open a live room here", now: room.opens ?? "all", picks: [["all", "Everyone", { opens: "all" }], ["host", only, { opens: "host" }]] },
    { em: "🎉", title: "Fun", note: "The garden here, and reactions and Amen together in its rooms", now: fun === "off" ? "off" : "on", picks: [["on", "On", { fun: "all" }], ["off", "Off", { fun: "off" }]] },
  ] : [
    { em: "🎉", title: "Fun", note: "Reactions and Amen together", now: fun, picks: [["all", "Everyone", { fun: "all" }], ["host", only, { fun: "host" }], ["off", "Off", { fun: "off" }]] },
    { em: "💬", title: "Write in the chat", note: "Everyone can read it", now: room.chat ?? "all", picks: [["all", "Everyone", { chat: "all" }], ["host", only, { chat: "host" }]] },
    { em: "✋", title: "Ask to speak", note: mine ? "You can always bring someone up" : "The host can always bring someone up", now: room.hands === false ? "off" : "on", picks: [["on", "On", { hands: true }], ["off", "Off", { hands: false }]] },
  ];
  const pick = async (k: string, v: Change) => {
    setBusy(k); setErr("");
    try { await setRights(room.id, v); onChanged(); } catch (e) { setErr(why(e)); } finally { setBusy(""); }
  };
  return (
    <Sheet title="Who can do what" onClose={onClose}>
      <ul className="rights">{lines.map((l) => (
        <li key={l.title}>
          <span className="row-pic em" aria-hidden>{l.em}</span><span className="row-main wrap"><strong>{l.title}</strong><small>{l.note}</small></span>
          {mine ? <div className="ss-seg" role="radiogroup" aria-label={l.title}>{l.picks.map(([k, t, v]) => <button key={k} role="radio" aria-checked={l.now === k} className={l.now === k ? "on" : ""} disabled={!!busy} onClick={() => l.now !== k && pick(l.title, v)}>{t}</button>)}</div>
            : <b>{l.picks.find(([k]) => k === l.now)?.[1]}</b>}
        </li>))}</ul>
      {err && <p className="rm-err" role="alert">{err}</p>}
      <dl className="rights-say">
        <div><dt>{mine ? "Only you can" : `Only the ${head} can`}</dt><dd>{group ? "Remove people and prayer requests, lock or close the community, and end any room in it." : "Let people speak, mute or remove them, take down messages, choose the passage, and lock or end the room."}</dd></div>
        <div><dt>Everyone can</dt><dd>{group ? "Join its rooms, share requests and pray for them, invite others, report or block someone, and leave." : "Listen, read, share requests and pray for them, invite others, report or block someone, and leave."}</dd></div>
      </dl>
    </Sheet>
  );
}
