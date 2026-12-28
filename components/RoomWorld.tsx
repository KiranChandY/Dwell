"use client";
/**
 * A room as a place: everyone here walks around as their character. Arrow keys or WASD to walk (or tap
 * where to go), walk onto a pew, bench or sofa to sit, and walk up to the lectern or the prayer wall to open
 * the passage or the prayer list. Positions go over a private live channel only members can join; messages
 * from the chat show for a moment over their writer's head.
 */
import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { roomMap, drawRoom, path, free, nearSpot, besideSpot, seatAt, tapped, heading, T, type Body, type Style, type SpotKind } from "@/lib/roomworld";
import { cleanLook, lookFor, EMOTES, type Dir, type Act } from "@/lib/avatar";
import type { Person, Message } from "@/lib/rooms";
import { PlusIcon, Minus, HandWaving } from "./icons";

type Remote = Body & { gx: number; gy: number; seen: number; /** still walking, as they last said */ on: boolean };
/** how fast people walk, in room units a second: a little over two strides */
const PACE = 50;

/** messages between people in the room that aren't positions: asking someone nearby to talk, and the answer */
export type Bus = { send: ((event: string, payload: Record<string, unknown>) => void) | null };

export default function RoomWorld({ roomId, style, uid, people, messages, blockedSet, voice, inset, onSpot, onNear, bus, onBus, solo }: {
  /** just you, trying things out: nothing is sent, and the Bible and prayer corner make you read and pray */
  solo?: boolean;
  roomId: string; style: Style; uid: string; people: Record<string, Person>; messages: Message[]; blockedSet: Set<string>;
  voice?: { present: Record<string, { mic: boolean; hand: boolean }>; talking: Set<string> } | null;
  /** the panel over the bottom of the room (a phone's bottom sheet): now, and at its middle height */
  inset?: { current: { now: number; mid: number } };
  onSpot: (k: SpotKind) => void;
  /** who is close (about a body length) and who is still around (about a third of the room), checked a few times a second */
  onNear?: (near: string[], around: string[]) => void;
  bus?: { current: Bus };
  onBus?: (event: string, payload: Record<string, unknown>) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const map = roomMap(style);
  const me = useRef<Body & { route: [number, number][]; goal: SpotKind | null; actUntil?: number }>({
    id: uid, name: "", look: lookFor(uid), x: (map.spawn[0] + 0.5) * T, y: (map.spawn[1] + 0.8) * T, dir: 0, moving: false, me: true, route: [], goal: null,
  });
  const others = useRef(new Map<string, Remote>());
  const keys = useRef(new Set<string>());
  const chan = useRef<RealtimeChannel | null>(null);
  const [spot, setSpot] = useState<{ kind: SpotKind; label: string } | null>(null);
  const [emotes, setEmotes] = useState(false);
  /** an emote: wave and clap last a moment, the others until you walk */
  const emote = (act: Act) => { const b = me.current, now = performance.now(); b.act = act; b.actAt = now; b.actUntil = act === "wave" || act === "clap" ? now + 2600 : 0; setEmotes(false); };
  const peopleRef = useRef(people); peopleRef.current = people;
  const voiceRef = useRef(voice); voiceRef.current = voice;
  const onSpotRef = useRef(onSpot); onSpotRef.current = solo ? (k) => emote(k === "passage" ? "read" : "pray") : onSpot;
  const onNearRef = useRef(onNear); onNearRef.current = onNear;
  const onBusRef = useRef(onBus); onBusRef.current = onBus;

  // a new room style: start again at the door
  useEffect(() => { const m = me.current; m.x = (map.spawn[0] + 0.5) * T; m.y = (map.spawn[1] + 0.8) * T; m.route = []; m.dir = 0; }, [map]);

  // speech bubbles from the chat
  const lastMsg = useRef<number | null>(null);
  useEffect(() => {
    const top = messages.length ? messages[messages.length - 1].id : 0;
    if (lastMsg.current === null) { lastMsg.current = top; return; }
    const now = performance.now();
    for (const m of messages) {
      if (m.id <= lastMsg.current || m.removed || blockedSet.has(m.user_id)) continue;
      const b = m.user_id === uid ? me.current : others.current.get(m.user_id);
      if (b) b.say = { text: m.body.length > 90 ? m.body.slice(0, 88) + "…" : m.body, until: now + 6500 };
    }
    lastMsg.current = top;
  }, [messages, uid, blockedSet]);

  // the live channel: where everyone is
  useEffect(() => {
    if (!supabase || solo) return;
    const s = supabase;
    let alive = true, last = "", lastAt = 0;
    const send = (force = false) => {
      const b = me.current, c = chan.current; if (!c) return;
      const msg = { u: uid, x: Math.round(b.x), y: Math.round(b.y), d: b.dir, m: b.moving ? 1 : 0, a: b.act ? EMOTES.findIndex((e) => e.act === b.act) + 1 : 0 };
      const k = JSON.stringify(msg), now = performance.now();
      if (!force && (k === last || now - lastAt < 90)) return;
      last = k; lastAt = now;
      c.send({ type: "broadcast", event: "pos", payload: msg });
    };
    (async () => {
      await s.realtime.setAuth().catch(() => {});
      if (!alive) return;
      // members only (see the rooms_world migration); if private channels can't be joined, a plain one keeps the room working
      const join = (priv: boolean) => {
      const c = s.channel(`world:${roomId}`, { config: { private: priv, broadcast: { self: false }, presence: { key: uid } } });
      for (const ev of ["ask", "ask-cancel", "reply"]) c.on("broadcast", { event: ev }, ({ payload }) => {
        const p = payload as Record<string, unknown>;
        if (p && p.to === uid && typeof p.from === "string" && p.from !== uid) onBusRef.current?.(ev, p);
      });
      if (bus) bus.current.send = (event, payload) => c.send({ type: "broadcast", event, payload: { ...payload, from: uid } });
      c.on("broadcast", { event: "pos" }, ({ payload }) => {
        const p = payload as { u: string; x: number; y: number; d: Dir; m: number; a?: number };
        if (!p || p.u === uid || typeof p.x !== "number") return;
        const x = Math.max(0, Math.min(map.w * T, p.x)), y = Math.max(0, Math.min(map.h * T, p.y));
        const r = others.current.get(p.u);
        const act = (typeof p.a === "number" && EMOTES[p.a - 1]?.act) || null;
        if (r) { r.gx = x; r.gy = y; r.dir = (p.d & 3) as Dir; r.on = !!p.m; r.seen = performance.now(); if (act !== (r.act ?? null)) { r.act = act; r.actAt = performance.now(); } }
        else others.current.set(p.u, { id: p.u, name: "", look: lookFor(p.u), x, y, gx: x, gy: y, dir: (p.d & 3) as Dir, moving: !!p.m, on: !!p.m, seen: performance.now(), act, actAt: performance.now() });
      })
        .on("presence", { event: "sync" }, () => {
          const here = new Set(Object.keys(c.presenceState()));
          for (const id of [...others.current.keys()]) if (!here.has(id)) others.current.delete(id);
        })
        .on("presence", { event: "join" }, () => window.setTimeout(() => send(true), 150))
        .subscribe((st) => {
          if (st === "SUBSCRIBED") { c.track({ at: Date.now() }); send(true); }
          else if (st === "CHANNEL_ERROR" && priv && alive) { s.removeChannel(c); join(false); }
        });
      chan.current = c;
      };
      join(true);
    })();
    const beat = window.setInterval(() => send(true), 4000);
    const tick = window.setInterval(() => send(), 100);
    return () => { alive = false; window.clearInterval(beat); window.clearInterval(tick); if (bus) bus.current.send = null; if (chan.current) s.removeChannel(chan.current); chan.current = null; others.current.clear(); };
  }, [roomId, uid, map, solo]);

  // the camera: it follows you, or stays where you dragged it until you walk again. The zoom is yours to set
  // (pinch, the wheel, the + and - buttons); null means the comfortable default for this screen
  const cam = useRef({ x: me.current.x, y: me.current.y, follow: true, zoom: null as number | null, min: 0.5, max: 4, def: 1 });
  const stick = useRef({ x: 0, y: 0 });
  const stickEl = useRef<HTMLDivElement>(null), knobEl = useRef<HTMLSpanElement>(null), ctlEl = useRef<HTMLDivElement>(null);
  const zoomBy = (d: number) => {
    const c = cam.current;
    c.zoom = Math.max(c.min, Math.min(c.max, (c.zoom ?? c.def) * (d > 0 ? 1.2 : 1 / 1.2)));
  };

  // keys: arrows or WASD to walk, X / E / Enter to use what you are next to
  useEffect(() => {
    const typing = (e: KeyboardEvent) => { const t = e.target as HTMLElement; return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable); };
    const MOVE: Record<string, string> = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r", w: "u", s: "d", a: "l", d: "r", W: "u", S: "d", A: "l", D: "r" };
    const down = (e: KeyboardEvent) => {
      if (typing(e) || document.querySelector(".ss-wrap")) return;
      if (MOVE[e.key]) { keys.current.add(MOVE[e.key]); me.current.route = []; me.current.goal = null; cam.current.follow = true; e.preventDefault(); }
      else if (/^[1-5]$/.test(e.key)) emote(EMOTES[Number(e.key) - 1].act);
      else if (e.key === "+" || e.key === "=") zoomBy(1); else if (e.key === "-" || e.key === "_") zoomBy(-1);
      else if (e.key === "x" || e.key === "X" || e.key === "e" || e.key === "E") { const s = nearSpot(map, me.current.x, me.current.y); if (s) { onSpotRef.current(s.kind); e.preventDefault(); } }
    };
    const up = (e: KeyboardEvent) => { if (MOVE[e.key]) keys.current.delete(MOVE[e.key]); };
    const blur = () => keys.current.clear();
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); };
  }, [map]);

  // the loop: move, then draw
  const view = useRef({ cx: 0, cy: 0, zoom: 2 });
  useEffect(() => { const c = cam.current; c.x = me.current.x; c.y = me.current.y; c.follow = true; c.zoom = null; }, [map]);
  useEffect(() => {
    let raf = 0, prev = performance.now(), lastSpot = "", lastNear = 0, lastNearKey = "";
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
      const b = me.current, sp = PACE * dt;
      const k = keys.current;
      let dx = (k.has("r") ? 1 : 0) - (k.has("l") ? 1 : 0), dy = (k.has("d") ? 1 : 0) - (k.has("u") ? 1 : 0);
      const st = stick.current, sm = Math.hypot(st.x, st.y);
      if (!dx && !dy && sm > 0.2) { dx = st.x; dy = st.y; }
      if (!dx && !dy && b.route.length) {
        const [tx, ty] = b.route[0], gx = (tx + 0.5) * T, gy = (ty + 0.8) * T;
        const ex = gx - b.x, ey = gy - b.y, d = Math.hypot(ex, ey);
        if (d <= sp) { b.x = gx; b.y = gy; b.route.shift(); if (!b.route.length && b.goal) { const g = b.goal; b.goal = null; onSpotRef.current(g); } }
        else { dx = ex / d; dy = ey / d; }
        if (d > sp) { b.x += dx * sp; b.y += dy * sp; }
        b.moving = b.route.length > 0;
        if (d > 0.5) b.dir = heading(ex, ey, b.dir);
      } else if (dx || dy) {
        const n = Math.hypot(dx, dy), pace = sm > 0.2 && !k.size ? Math.min(1, sm) : 1; dx = (dx / n) * pace; dy = (dy / n) * pace;
        const nx = b.x + dx * sp, ny = b.y + dy * sp, fw = 2.5;
        if (free(map, nx + Math.sign(dx) * fw, b.y) && free(map, nx + Math.sign(dx) * fw, b.y - 3)) b.x = nx;
        if (free(map, b.x - fw, ny + (dy > 0 ? 1 : -3)) && free(map, b.x + fw, ny + (dy > 0 ? 1 : -3))) b.y = ny;
        b.dir = heading(dx, dy, b.dir);
        b.moving = true;
      } else {
        b.moving = false;
        if (b.actUntil && now > b.actUntil) { b.act = null; b.actUntil = 0; }
        // settle onto a seat, facing the way it faces
        const sd = seatAt(map, b.x, b.y);
        if (sd) { b.x += ((Math.floor(b.x / T) + 0.5) * T - b.x) * 0.3; b.y += ((Math.floor(b.y / T) + 0.8) * T - b.y) * 0.3; b.dir = sd.dir; }
      }
      if (b.moving && b.act) { b.act = null; b.actUntil = 0; }
      for (const r of others.current.values()) {
        const ex = r.gx - r.x, ey = r.gy - r.y, d = Math.hypot(ex, ey);
        if (d > 64) { r.x = r.gx; r.y = r.gy; } else if (d > 0.5) { const st = Math.min(d, Math.max(PACE, d * 6) * dt); r.x += (ex / d) * st; r.y += (ey / d) * st; }
        r.moving = r.on || (d > 1.5 && d <= 64);
        const p = peopleRef.current[r.id]; r.name = p?.name ?? "Someone"; r.look = cleanLook(p?.look) ?? lookFor(r.id);
      }
      const mp = peopleRef.current[uid]; b.name = mp?.name ?? "You"; b.look = cleanLook(mp?.look) ?? lookFor(uid);

      const s = nearSpot(map, b.x, b.y), key = s ? s.kind + s.label : "";
      if (key !== lastSpot) { lastSpot = key; setSpot(s ? { kind: s.kind, label: s.label } : null); }
      // who is close enough to talk to
      if (now - lastNear > 250) {
        lastNear = now;
        const near: string[] = [], around: string[] = [];
        for (const r of others.current.values()) {
          if (blockedSet.has(r.id)) continue;
          const d = Math.hypot(r.x - b.x, r.y - b.y);
          if (d < 51) near.push(r.id);
          if (d < 112) around.push(r.id);
        }
        const k = near.sort().join() + "|" + around.sort().join();
        if (k !== lastNearKey) { lastNearKey = k; onNearRef.current?.(near, around); }
      }

      const c = cv.current, w = wrap.current;
      if (c && w) {
        const dpr = Math.min(3, window.devicePixelRatio || 1), cw = w.clientWidth, ch = w.clientHeight;
        if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
        // the zoom: by default about two thirds of the room across on a phone, all of it on a wide screen; out until
        // the whole room is in view, in to 4x
        const cover = inset?.current ?? { now: 0, mid: 0 };
        const W = map.w * T, H = map.h * T, visH = Math.max(ch * 0.35, ch - cover.mid);
        const C = cam.current;
        C.min = Math.max(1 / dpr, Math.min(cw / W, visH / H));
        C.def = Math.max(C.min, Math.min(cw / (cw < 600 ? 230 : W), visH / (cw < 600 ? 170 : H), 3));
        const zoom = Math.max(C.min, Math.min(C.max, C.zoom ?? C.def));
        if (C.follow) { const f = Math.min(1, dt * 10); C.x += (b.x - C.x) * f; C.y += (b.y - C.y) * f; }
        // the joystick and zoom buttons sit just above the panel, and hide when it covers most of the room
        const lift = Math.min(ch * 0.85, cover.now), hide = ch - lift < 190;
        for (const el of [stickEl.current, ctlEl.current]) if (el) { el.style.transform = `translateY(${-lift}px)`; el.style.opacity = hide ? "0" : "1"; el.style.pointerEvents = hide ? "none" : ""; }
        const bodies: Body[] = [...others.current.values()].filter((r) => !blockedSet.has(r.id)); bodies.push(b);
        const vo = voiceRef.current;
        for (const x of bodies) { const m = vo?.present[x.id]; x.voice = m ? { talking: vo!.talking.has(x.id), mic: m.mic, hand: m.hand } : undefined; }
        const v = drawRoom(c.getContext("2d")!, map, bodies, C, still ? 0 : now, cw, ch, zoom, dpr, lift);
        view.current = { cx: v.cx, cy: v.cy, zoom };
        C.x = v.cx + v.vw / 2; C.y = v.cy + v.vh / 2; // kept inside the place
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [map, uid, blockedSet]);

  // tap or click: walk there (to a lectern or wall: walk up to it, then open it)
  // on the map: tap to walk, drag to look around, pinch (or the wheel) to zoom
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gest = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean; pinch: number; z: number } | null>(null);
  const curZoom = () => view.current.zoom;
  const down = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const C = cam.current;
    if (ptrs.current.size === 1) gest.current = { x: e.clientX, y: e.clientY, cx: C.x, cy: C.y, moved: false, pinch: 0, z: curZoom() };
    else if (ptrs.current.size === 2 && gest.current) { const [a, b] = [...ptrs.current.values()]; gest.current.pinch = Math.hypot(a.x - b.x, a.y - b.y); gest.current.z = curZoom(); gest.current.moved = true; }
  };
  const move = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId)) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gest.current, C = cam.current; if (!g) return;
    if (ptrs.current.size >= 2 && g.pinch) {
      const [a, b] = [...ptrs.current.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      C.zoom = Math.max(C.min, Math.min(C.max, g.z * (d / g.pinch)));
      return;
    }
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.moved && Math.hypot(dx, dy) > 8) g.moved = true;
    if (g.moved && !g.pinch) { C.follow = false; const z = curZoom(); C.x = g.cx - dx / z; C.y = g.cy - dy / z; }
  };
  const up = (e: React.PointerEvent) => {
    const had = ptrs.current.delete(e.pointerId), g = gest.current;
    if (!ptrs.current.size) { gest.current = null; if (had && g && !g.moved) tap(e); }
  };
  useEffect(() => {
    const c = cv.current; if (!c) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const C = cam.current; C.zoom = Math.max(C.min, Math.min(C.max, curZoom() * Math.exp(-e.deltaY * 0.0015))); };
    c.addEventListener("wheel", wheel, { passive: false });
    return () => c.removeEventListener("wheel", wheel);
  }, []);

  // the joystick: drag the knob the way you want to walk
  const stickDown = (e: React.PointerEvent) => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture(e.pointerId); stickMove(e); };
  const stickMove = (e: React.PointerEvent) => {
    if (!(e.currentTarget as Element).hasPointerCapture?.(e.pointerId)) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), R = r.width / 2;
    let x = (e.clientX - r.left - R) / (R * 0.72), y = (e.clientY - r.top - R) / (R * 0.72);
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    stick.current = { x, y };
    me.current.route = []; me.current.goal = null; cam.current.follow = true;
    if (knobEl.current) knobEl.current.style.transform = `translate(${x * R * 0.72}px, ${y * R * 0.72}px)`;
  };
  const stickUp = () => { stick.current = { x: 0, y: 0 }; if (knobEl.current) knobEl.current.style.transform = ""; };

  const tap = (e: React.PointerEvent) => {
    const c = cv.current; if (!c) return;
    cam.current.follow = true;
    const r = c.getBoundingClientRect(), v = view.current;
    const wx = (e.clientX - r.left) / v.zoom + v.cx, wy = (e.clientY - r.top) / v.zoom + v.cy;
    const tx = Math.floor(wx / T), ty = Math.floor(wy / T), b = me.current;
    const from: [number, number] = [Math.floor(b.x / T), Math.floor(b.y / T)];
    const { seat, step } = tapped(map, wx, wy);
    const s = seat ? null : map.spots.find((p) => tx >= p.tx && tx < p.tx + p.w && ty >= p.ty && ty < p.ty + p.h);
    if (s) {
      if (nearSpot(map, b.x, b.y)?.kind === s.kind) { onSpotRef.current(s.kind); return; }
      const long = (p: [number, number][]) => p.reduce((n, q, i) => { const o = i ? p[i - 1] : from; return n + Math.hypot(q[0] - o[0], q[1] - o[1]); }, 0);
      const best = besideSpot(map, s).filter((t) => !map.seats[`${t[0]},${t[1]}`]).map((t) => path(map, from, t)).filter((p) => p.length).sort((p, q) => long(p) - long(q))[0];
      if (best) { b.route = best; b.goal = s.kind; }
      return;
    }
    const to = seat ? [seat.tx, seat.ty] as [number, number] : step;
    const route = to ? path(map, from, to) : [];
    if (route.length) { b.route = route; b.goal = null; }
  };

  return (
    <div className="rw" ref={wrap}>
      <canvas ref={cv} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        aria-label="The room. Use the arrow keys, the joystick or tap to walk; drag to look around, pinch to zoom." />
      <div className="rw-stick" ref={stickEl} onPointerDown={stickDown} onPointerMove={stickMove} onPointerUp={stickUp} onPointerCancel={stickUp}
        role="application" aria-label="Joystick: drag to walk">
        <span ref={knobEl} />
      </div>
      <div className="rw-zoom" ref={ctlEl}>
        <button onClick={() => setEmotes((o) => !o)} aria-label="Emotes" aria-expanded={emotes} className={`round glass${emotes ? " on" : ""}`}><HandWaving size={20} /></button>
        {emotes && (
          <div className="rw-emotes glass" role="menu">
            {EMOTES.map((e, i) => <button key={e.act} role="menuitem" onClick={() => emote(e.act)}><kbd>{i + 1}</kbd>{e.label}</button>)}
          </div>
        )}
        <button className="round glass" onClick={() => zoomBy(1)} aria-label="Zoom in"><PlusIcon size={18} /></button>
        <button className="round glass" onClick={() => zoomBy(-1)} aria-label="Zoom out"><Minus size={18} /></button>
      </div>
      {spot && (
        <button className="rw-prompt glass" onClick={() => onSpotRef.current(spot.kind)}>
          <kbd>X</kbd> {spot.label}
        </button>
      )}
    </div>
  );
}
