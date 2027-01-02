"use client";
/**
 * Saying Amen together. Someone who may speak starts it, and everyone in the room holds a button. When all of them are
 * holding, it is said on every phone at once. It travels on the room's live channel (lib/voice.ts) and nothing is kept.
 *
 * The phone that started it decides when it is said, so everyone sees the same thing. It waits for the people here, but not
 * for ever: whoever said "Not now" or is elsewhere in the app isn't waited for, and after WAIT two people holding are enough.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { mayPlay, type VoiceRules } from "./voice";

export type AmenMsg = { from: string; id: string; kind: "start" | "hold" | "let" | "skip" | "done" | "end"; who?: string[] };
export type Amen = { id: string; by: string; t: number; /** who is holding, and when we last heard so */ held: Record<string, number>; skip: Set<string>; /** who said it, once it is said */ said: string[] | null };
const WAIT = 15000, LONGEST = 40000, SHOWN = 4500, BEAT = 3000, LOST = 7500;
const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* not on this phone */ } };

export function useAmen({ uid, here, rules, on, away, send, listen }: { uid: string; /** who is connected to the room now */ here: string[]; rules: VoiceRules; on: boolean; /** I'm in another part of the app */ away: boolean; send: (m: AmenMsg) => void; listen: (f: (m: AmenMsg) => void) => void }) {
  const [a, set] = useState<Amen | null>(null), [holding, setHolding] = useState(false);
  const now = useRef(a); now.current = a;
  const env = useRef({ here, rules }); env.current = { here, rules };
  const put = useCallback((x: Amen | null) => { now.current = x; set(x); if (!x || x.said) setHolding(false); }, []);

  useEffect(() => listen((m) => {
    const { rules: r } = env.current, x = now.current;
    if (!m?.from || typeof m.id !== "string" || !r.members.has(m.from) || r.silenced.has(m.from)) return;
    if (m.kind === "start") {
      if (!r.speakers.has(m.from) || !mayPlay(r, m.from)) return;
      // two started at the same moment: everyone keeps the same one
      if (x && !x.said && !(Date.now() - x.t < 3000 && m.from < x.by)) return;
      setHolding(false); put({ id: m.id, by: m.from, t: Date.now(), held: {}, skip: new Set(), said: null }); buzz(40);
      return;
    }
    if (!x || x.id !== m.id || x.said) return;
    if (m.kind === "done") { if (m.from === x.by && Array.isArray(m.who)) { put({ ...x, said: m.who }); buzz([60, 80, 60, 80, 240]); } }
    else if (m.kind === "end") { if (m.from === x.by) put(null); }
    else {
      const held = { ...x.held }, skip = new Set(x.skip);
      if (m.kind === "hold") { held[m.from] = Date.now(); skip.delete(m.from); } else delete held[m.from];
      if (m.kind === "skip") skip.add(m.from);
      put({ ...x, held, skip });
    }
  }), [listen, put]);

  const start = useCallback(() => {
    if ((now.current && !now.current.said) || !mayPlay(env.current.rules, uid)) return;
    const id = `${uid.slice(0, 8)}-${Date.now()}`;
    put({ id, by: uid, t: Date.now(), held: {}, skip: new Set(), said: null }); send({ from: uid, id, kind: "start" });
  }, [uid, put, send]);
  const hold = useCallback((v: boolean) => {
    const x = now.current; if (!x || x.said) return;
    const held = { ...x.held }, skip = new Set(x.skip); if (v) { held[uid] = Date.now(); skip.delete(uid); buzz(20); } else delete held[uid];
    setHolding(v); put({ ...x, held, skip }); send({ from: uid, id: x.id, kind: v ? "hold" : "let" });
  }, [uid, put, send]);
  /** not now: whoever started it ends it for everyone */
  const leave = useCallback(() => {
    const x = now.current; if (!x) return;
    if (!x.said) send({ from: uid, id: x.id, kind: x.by === uid ? "end" : "skip" });
    put(null);
  }, [uid, put, send]);

  // a message can go missing, so say again now and then that I'm holding
  const id = a?.said ? undefined : a?.id;
  useEffect(() => { if (!id || !holding) return; const t = window.setInterval(() => send({ from: uid, id, kind: "hold" }), BEAT); return () => window.clearInterval(t); }, [id, holding, uid, send]);
  // elsewhere in the app: don't keep the room waiting
  useEffect(() => { if (id && away) { setHolding(false); if (now.current?.by === uid) leave(); else send({ from: uid, id, kind: "skip" }); } }, [id, away, uid, send, leave]);
  useEffect(() => { if (!on && now.current) put(null); }, [on, put]);

  useEffect(() => {
    if (!id) return;
    const t = window.setInterval(() => {
      const x = now.current; if (!x || x.said) return;
      const { here: h, rules: r } = env.current, old = Date.now() - x.t;
      const held = Object.fromEntries(Object.entries(x.held).filter(([u, at]) => h.includes(u) && (u === uid || Date.now() - at < LOST)));
      if (Object.keys(held).length !== Object.keys(x.held).length) put({ ...x, held });
      if (x.by !== uid) { if (old > LONGEST + 5000 || (old > 3000 && !h.includes(x.by))) put(null); return; }
      const who = Object.keys(held), need = h.filter((u) => !x.skip.has(u) && !r.silenced.has(u));
      if (who.length > 1 && (need.every((u) => held[u]) || old > WAIT)) { send({ from: uid, id: x.id, kind: "done", who }); put({ ...x, held, said: who }); buzz([60, 80, 60, 80, 240]); }
      else if (old > LONGEST) { send({ from: uid, id: x.id, kind: "end" }); put(null); }
    }, 250);
    return () => window.clearInterval(t);
  }, [id, uid, put, send]);
  useEffect(() => { if (!a?.said) return; const t = window.setTimeout(() => put(null), SHOWN); return () => window.clearTimeout(t); }, [a?.said, put]);

  return { a, holding, start, hold, leave };
}
