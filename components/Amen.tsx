"use client";
/** Everyone in a ring, lighting up as they hold the button. See lib/amen.ts. */
import { useEffect, useRef, type CSSProperties } from "react";
import { Avatar } from "./Rooms";
import { X } from "./icons";
import type { Amen } from "@/lib/amen";
import type { Person } from "@/lib/rooms";

export function AmenRing({ a, uid, here, people, holding, onHold, onLeave }: { a: Amen; uid: string; here: string[]; people: Record<string, Person>; holding: boolean; onHold: (v: boolean) => void; onLeave: () => void }) {
  const ring = a.said ?? here.filter((u) => !a.skip.has(u) || a.held[u]), lit = (u: string) => (a.said ? true : !!a.held[u]);
  const count = ring.filter(lit).length, size = Math.max(32, Math.min(80, Math.floor(600 / Math.max(ring.length, 1))));
  const btn = useRef<HTMLButtonElement>(null), down = useRef(0), was = useRef(false);
  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, []);
  const who = (u: string) => (u === uid ? "You" : people[u]?.name ?? "Someone");
  return (
    <section className={`amen${a.said ? " said" : ""}`} role="dialog" aria-modal="true" aria-label="Amen together" style={{ "--lit": a.said ? 1 : count / Math.max(ring.length, 2) } as CSSProperties}>
      <button className="round amen-x" onClick={onLeave} aria-label={a.said ? "Close" : a.by === uid ? "Stop" : "Not now"}><X size={24} /></button>
      <div className="amen-card"><div className="amen-ring" style={{ "--size": `min(${size}px, 18dvh)` } as CSSProperties}>
        <i className="amen-fill" aria-hidden />
        {ring.map((u, i) => <span key={u} className={`amen-one${lit(u) ? " lit" : ""}`} style={{ "--a": `${(360 / ring.length) * i - 90}deg` } as CSSProperties}><Avatar p={people[u]} size={size} /></span>)}
        <div className="amen-mid">{a.said ? <strong>Amen</strong> : <><span className="em" aria-hidden>🙏</span><small>{count} of {ring.length}</small></>}</div>
      </div></div>
      <p role="status">{a.said ? (a.said.length > 2 ? `${a.said.length} of you, together` : `${who(a.said.find((u) => u !== uid) ?? uid)} and ${a.said.includes(uid) ? "you" : who(a.said.filter((u) => u !== uid)[1])}, together`)
        : holding ? (count === ring.length ? "Everyone is holding" : "Waiting for the others…") : a.by === uid ? "Hold to say Amen with everyone" : `${who(a.by)} asks everyone to say Amen`}</p>
      <button ref={btn} disabled={!!a.said} className={`amen-hold${holding ? " on" : ""}`} aria-pressed={holding}
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); down.current = Date.now(); was.current = holding; if (!holding) onHold(true); }}
        // a quick tap keeps holding, for anyone who can't keep a finger down; a second tap lets go
        onPointerUp={() => { if (was.current || Date.now() - down.current > 350) onHold(false); }}
        onPointerCancel={() => onHold(false)} onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => { if (e.detail === 0) onHold(!holding); }}>{holding ? "Holding" : "Hold"}</button>
    </section>
  );
}
