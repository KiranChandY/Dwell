"use client";
/**
 * Voice controls in a room: join with the mic or listen only, mute, raise a hand, leave; who is in voice
 * and who is talking. The host can mute everyone and lower all hands. See lib/voice.ts.
 */
import { Avatar } from "./Rooms";
import { Mic, MicOff, HandPalm, Headphones, PhoneX } from "./icons";
import { MAX_VOICE, type useVoice } from "@/lib/voice";
import type { Person } from "@/lib/rooms";

type V = ReturnType<typeof useVoice>;

export default function VoiceBar({ v, uid, isHost, people, forceListen }: {
  v: V; uid: string; isHost: boolean; people: Record<string, Person>; forceListen: boolean;
}) {
  const ids = Object.keys(v.present);
  const others = ids.filter((id) => id !== uid);
  const name = (id: string) => (id === uid ? "You" : people[id]?.name ?? "Someone");
  const hands = ids.filter((id) => v.present[id].hand);

  if (v.status !== "on") {
    const busy = v.status === "joining";
    return (
      <section className="vc vc-off" aria-label="Voice">
        <div className="vc-join">
          {!forceListen && <button className="rm-small-btn vc-primary" disabled={busy} onClick={() => v.join(false)}><Mic size={20} /> {busy ? "Joining…" : "Join voice"}</button>}
          <button className="rm-small-btn" disabled={busy} onClick={() => v.join(true)}><Headphones size={20} /> Listen only</button>
        </div>
        <small className="vc-cap">{v.status === "denied" ? "Your microphone is blocked. Allow it in your browser’s settings, or listen only."
          : v.status === "full" ? `Voice is full (${MAX_VOICE} people). You can still use the chat.`
          : v.status === "unsupported" ? "Voice doesn’t work in this browser. Try Chrome or Safari."
          : v.status === "error" ? "Couldn’t start voice. Check your connection and try again."
          : "Talk together. Audio only, nothing is recorded."}</small>
      </section>
    );
  }

  return (
    <section className="vc vc-on" aria-label="Voice">
      <div className="vc-people" aria-label={`${ids.length} in voice`}>
        {ids.map((id) => {
          const m = v.present[id];
          return (
            <span key={id} className={`vc-person${v.talking.has(id) ? " talking" : ""}`} title={name(id)}>
              <span className="vc-av"><Avatar p={id === uid ? (people[uid] ?? null) : (people[id] ?? null)} size={34} />
                {!m.mic && <span className="vc-badge" aria-label={m.listen ? "Listening" : "Muted"}>{m.listen ? <Headphones size={10} /> : <MicOff size={10} />}</span>}
                {m.hand && <span className="vc-hand" aria-label="Hand raised"><HandPalm size={11} /></span>}
              </span>
              <small>{name(id)}</small>
            </span>
          );
        })}
      </div>
      {v.meta.group !== "all" && <p className="vc-note">A nearby talk: only the people in it hear you. <button className="vc-link" onClick={() => v.setGroup("all")}>Join the room’s voice instead</button></p>}
      {others.length === 0 && v.meta.group === "all" && <p className="vc-note">You’re the first one here. Others will hear you when they join.</p>}
      {v.failed.size > 0 && <p className="vc-note warn">Couldn’t connect to {[...v.failed].map(name).join(", ")}. Some networks block calls; try Wi-Fi.</p>}
      {forceListen && <p className="vc-note warn">The host has muted you. You can listen.</p>}
      {v.notice && <p className="vc-note" role="status">{v.notice}</p>}
      <div className="vc-controls">
        {v.meta.listen && !v.meta.mic
          ? <button className="rm-small-btn" disabled={forceListen} onClick={() => v.setMic(true)}><Mic size={20} /> Talk</button>
          : <button className={`rm-small-btn${v.meta.mic ? "" : " vc-muted"}`} onClick={() => v.setMic(!v.meta.mic)} aria-pressed={!v.meta.mic}>
              {v.meta.mic ? <><Mic size={20} /> Mute</> : <><MicOff size={20} /> Unmute</>}</button>}
        <button className={`rm-small-btn${v.meta.hand ? " on" : ""}`} onClick={() => v.setHand(!v.meta.hand)} aria-pressed={v.meta.hand} aria-label={v.meta.hand ? "Lower your hand" : "Raise your hand"}>
          <HandPalm size={20} /> {v.meta.hand ? "Lower" : "Hand"}</button>
        <button className="rm-small-btn vc-leave" onClick={v.leave} aria-label="Leave voice"><PhoneX size={20} /> Leave</button>
      </div>
      {isHost && others.length > 0 && v.meta.group === "all" && (
        <div className="vc-host">
          <button onClick={() => v.hostSend("muteall")}>Mute everyone</button>
          {hands.length > 0 && <button onClick={() => v.hostSend("lowerhands")}>Lower all hands ({hands.length})</button>}
        </div>
      )}
    </section>
  );
}
