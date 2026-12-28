"use client";
/**
 * A small room to try a character in: walk with WASD or the arrow keys (or tap where to go), sit on the bench,
 * read at the lectern, and meet Joe by the bench. Keys 1 to 5 wave, pray, worship, read and clap.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { drawPerson, facing, lookOf, EMOTES, FOOT, type Look, type Dir, type Act } from "@/lib/avatar";

const T = 16, W = 15, H = 10;
// the room, a character a tile: # wall, . floor, b bench (a seat facing you), t table, p plant, L lectern
const MAP = [
  "###############",
  "#p...........p#",
  "#.............#",
  "#..t.....bbb..#",
  "#.............#",
  "#.............#",
  "#.....L.......#",
  "#.............#",
  "#p...........p#",
  "#######..######",
];
const solid = (tx: number, ty: number) => { const r = MAP[ty]; if (!r) return true; const c = r[tx]; return c === undefined || c === "#" || c === "t" || c === "p" || c === "L"; };
const seat = (tx: number, ty: number) => MAP[ty]?.[tx] === "b";
const LECTERN = { x: 6.5 * T, y: 6.5 * T };
const JOE = { x: 12.7 * T, y: 4.9 * T, look: lookOf(5), name: "Joe" };

function drawRoom(x: CanvasRenderingContext2D) {
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const c = MAP[ty][tx], X = tx * T, Y = ty * T;
    if (c === "#") {
      x.fillStyle = ty === 0 ? "#cdbfa8" : "#8a6b4a"; x.fillRect(X, Y, T, T);
      if (ty === 0) { x.fillStyle = "#b8a88e"; x.fillRect(X, Y + T - 3, T, 3); }
      continue;
    }
    x.fillStyle = (tx + ty) % 2 ? "#c99a62" : "#c49458"; x.fillRect(X, Y, T, T);
    x.fillStyle = "#b5854d"; x.fillRect(X, Y + 7, T, 1); x.fillRect(X + ((ty % 2) ? 4 : 11), Y, 1, 7); x.fillRect(X + ((ty % 2) ? 10 : 3), Y + 8, 1, 8);
  }
  // a window on the back wall, a rug
  x.fillStyle = "#6b4f33"; x.fillRect(9 * T + 2, 0, 3 * T - 4, T - 2); x.fillStyle = "#9fd3ef"; x.fillRect(9 * T + 4, 2, 3 * T - 8, T - 6); x.fillStyle = "#6b4f33"; x.fillRect(10.5 * T - 1, 2, 2, T - 6);
  x.fillStyle = "#7d3b3b"; x.fillRect(4 * T, 5 * T + 4, 6 * T, 3 * T); x.fillStyle = "#a35252"; x.fillRect(4 * T + 3, 5 * T + 7, 6 * T - 6, 3 * T - 6); x.fillStyle = "#e1b85c"; x.fillRect(4 * T + 6, 5 * T + 10, 6 * T - 12, 1); x.fillRect(4 * T + 6, 8 * T - 5, 6 * T - 12, 1);
  // the door's mat
  x.fillStyle = "#6e5a3e"; x.fillRect(7 * T + 2, 9 * T, 2 * T - 4, T);
}
function drawProps(x: CanvasRenderingContext2D, add: (y: number, f: () => void) => void) {
  // the bench
  add(3 * T + 12, () => { x.fillStyle = "#5a3a22"; x.fillRect(9 * T, 3 * T - 6, 3 * T, 5); x.fillStyle = "#8a5a34"; x.fillRect(9 * T + 1, 3 * T - 5, 3 * T - 2, 3); x.fillStyle = "#6b4426"; x.fillRect(9 * T, 3 * T + 6, 3 * T, 5); x.fillStyle = "#9a693e"; x.fillRect(9 * T + 1, 3 * T + 6, 3 * T - 2, 2); x.fillRect(9 * T + 2, 3 * T + 11, 2, 4); x.fillRect(12 * T - 4, 3 * T + 11, 2, 4); });
  // the table with a lamp
  add(4 * T, () => { x.fillStyle = "#5a3a22"; x.fillRect(3 * T - 1, 3 * T + 1, T + 2, T - 1); x.fillStyle = "#8a5a34"; x.fillRect(3 * T, 3 * T + 2, T, 7); x.fillStyle = "#f2d38a"; x.fillRect(3 * T + 5, 3 * T - 6, 6, 6); x.fillStyle = "#6b4426"; x.fillRect(3 * T + 7, 3 * T, 2, 3); });
  // the lectern with an open Bible
  add(7 * T, () => { x.fillStyle = "#4a2f1c"; x.fillRect(6 * T + 2, 6 * T + 2, T - 4, T - 2); x.fillStyle = "#7a4c2b"; x.fillRect(6 * T + 3, 6 * T + 3, T - 6, T - 4); x.fillStyle = "#4a2f1c"; x.fillRect(6 * T - 1, 6 * T - 3, T + 2, 6); x.fillStyle = "#f6f1e3"; x.fillRect(6 * T, 6 * T - 2, 7, 4); x.fillRect(6 * T + 8, 6 * T - 2, 7, 4); x.fillStyle = "#c8402f"; x.fillRect(6 * T + 7, 6 * T + 2, 1, 3); });
  // plants
  for (const [tx, ty] of [[1, 1], [13, 1], [1, 8], [13, 8]]) add((ty + 1) * T, () => { const X = tx * T, Y = ty * T; x.fillStyle = "#a8582e"; x.fillRect(X + 4, Y + 8, 8, 7); x.fillStyle = "#4c9a5c"; x.fillRect(X + 2, Y - 2, 12, 10); x.fillStyle = "#6bbf72"; x.fillRect(X + 4, Y - 1, 5, 4); x.fillStyle = "#2f6b3a"; x.fillRect(X + 9, Y + 4, 5, 4); });
}

export default function AvatarPlayground({ look, name = "You", onClose }: { look: Look; name?: string; onClose: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const me = useRef({ x: 7.5 * T, y: 8.5 * T, dir: 0 as Dir, moving: false, act: "idle" as Act, actUntil: 0, actStart: 0, talk: false, goal: null as null | { x: number; y: number } });
  const keys = useRef(new Set<string>());
  const [hint, setHint] = useState<string | null>(null);
  const [talking, setTalking] = useState(false);
  const view = useRef({ x: 0, y: 0, z: 1 });
  const joe = useRef({ act: "idle" as Act, until: 0, start: 0 });
  const emote = (act: Act) => { const m = me.current; m.act = act; m.actStart = performance.now(); m.actUntil = performance.now() + (act === "wave" || act === "clap" ? 2400 : 60000); m.goal = null; };
  useEffect(() => { me.current.talk = talking; }, [talking]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) { keys.current.add(k); e.preventDefault(); }
      const n = Number(e.key); if (n >= 1 && n <= EMOTES.length) emote(EMOTES[n - 1].act);
      if (k === "e") interact();
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const near = (p: { x: number; y: number }, r: number) => Math.hypot(me.current.x - p.x, me.current.y - p.y) < r * T;
  const interact = () => {
    if (near(LECTERN, 1.8)) { me.current.dir = 1; emote("read"); }
    else if (near(JOE, 2.6)) { emote("wave"); joe.current = { act: "wave", until: performance.now() + 2400, start: performance.now() }; }
  };

  useEffect(() => {
    const c = cv.current!; const x = c.getContext("2d")!;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, last = performance.now(), lastHint = "";
    // big enough to read on a phone: at least 3 screen pixels an art pixel, following you when the room is wider
    const fit = () => {
      const dpr = Math.min(3, window.devicePixelRatio || 1), box = c.parentElement!.getBoundingClientRect();
      const z = Math.max(Math.round(2.5 * dpr), Math.floor(Math.min(box.width / (W * T), box.height / (H * T)) * dpr));
      const cw = Math.min(W * T * z, Math.floor(box.width * dpr)), ch = Math.min(H * T * z, Math.floor(box.height * dpr));
      c.width = cw; c.height = ch; c.style.width = `${cw / dpr}px`; c.style.height = `${ch / dpr}px`;
      view.current.z = z;
      return z;
    };
    let z = fit();
    const onResize = () => { z = fit(); };
    window.addEventListener("resize", onResize);
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const m = me.current, k = keys.current;
      let vx = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0);
      let vy = (k.has("s") || k.has("arrowdown") ? 1 : 0) - (k.has("w") || k.has("arrowup") ? 1 : 0);
      if (vx || vy) m.goal = null;
      else if (m.goal) { const dx = m.goal.x - m.x, dy = m.goal.y - m.y; if (Math.hypot(dx, dy) < 2) m.goal = null; else { vx = Math.abs(dx) > 1.5 ? Math.sign(dx) : 0; vy = Math.abs(dy) > 1.5 ? Math.sign(dy) : 0; } }
      m.moving = !!(vx || vy);
      if (m.moving) {
        if (m.act !== "idle" && m.act !== "talk") m.act = "idle";
        const sp = 48 * dt / (vx && vy ? Math.SQRT2 : 1);
        const nx = m.x + vx * sp, ny = m.y + vy * sp;
        const ok = (px: number, py: number) => !solid(Math.floor((px - 5) / T), Math.floor(py / T)) && !solid(Math.floor((px + 5) / T), Math.floor(py / T)) && !solid(Math.floor((px - 5) / T), Math.floor((py - 4) / T)) && !solid(Math.floor((px + 5) / T), Math.floor((py - 4) / T));
        let moved = false;
        if (ok(nx, m.y)) { m.x = nx; moved = true; }
        if (ok(m.x, ny)) { m.y = ny; moved = true; }
        if (!moved && m.goal) m.goal = null;
        m.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 3 : 2) : vy > 0 ? 0 : 1;
      }
      if (m.actUntil && now > m.actUntil) { m.act = "idle"; m.actUntil = 0; }
      const sitting = !m.moving && seat(Math.floor(m.x / T), Math.floor(m.y / T));
      const hintNow = near(LECTERN, 1.8) ? "Press E or tap Read the Bible" : near(JOE, 2.6) ? "Press E or tap Say hi to Joe" : "";
      if (hintNow !== lastHint) { lastHint = hintNow; setHint(hintNow || null); }

      const vw = c.width / z, vh = c.height / z;
      const camX = Math.round(Math.max(0, Math.min(W * T - vw, m.x - vw / 2))), camY = Math.round(Math.max(0, Math.min(H * T - vh, m.y - 20 - vh / 2)));
      view.current.x = camX; view.current.y = camY;
      x.setTransform(z, 0, 0, z, -camX * z, -camY * z); x.imageSmoothingEnabled = false;
      drawRoom(x);
      const list: { y: number; f: () => void }[] = [];
      drawProps(x, (y, f) => list.push({ y, f }));
      const person = (px: number, py: number, draw: () => void, label: string, ring: boolean, mine: boolean) => {
        list.push({ y: py, f: () => {
          x.fillStyle = "rgba(20,12,10,.25)"; x.beginPath(); x.ellipse(px, py + 1, 7, 2, 0, 0, Math.PI * 2); x.fill();
          draw();
          // the name, with a dot that rings while talking
          x.font = "600 6px Geist Variable, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
          const tw = x.measureText(label).width + 12, ny = py - FOOT - 5;
          x.fillStyle = "rgba(24,20,22,.8)"; x.beginPath(); x.roundRect(px - tw / 2, ny - 5, tw, 9, 4.5); x.fill();
          x.fillStyle = mine ? "#4FB8EA" : "#34d399"; x.beginPath(); x.arc(px - tw / 2 + 5, ny - 0.5, 1.6, 0, Math.PI * 2); x.fill();
          if (ring) { x.strokeStyle = "#34d399"; x.lineWidth = 0.8; x.beginPath(); x.arc(px - tw / 2 + 5, ny - 0.5, 3 + Math.sin(now / 90) * 0.5, 0, Math.PI * 2); x.stroke(); }
          x.fillStyle = "#fff"; x.fillText(label, px + 2, ny);
        } });
      };
      const act: Act = m.moving ? "walk" : m.talk && m.act === "idle" ? "talk" : m.act;
      const t = (ms: number) => (still ? 0 : ms), my = m.y + (sitting ? 2 : 0);
      person(m.x, my, () => drawPerson(x, look, m.x, my + 1, { face: facing("try", m.dir), act, t: t(now), sit: sitting, pose: !sitting && m.dir === 1 && (m.moving || act === "idle") ? "back" : m.moving && m.dir === 0 ? "front" : undefined }), name, m.talk, true);
      const j = joe.current; if (j.until && now > j.until) j.act = "idle";
      person(JOE.x, JOE.y, () => drawPerson(x, JOE.look, JOE.x, JOE.y + 1, { face: -1, act: j.act, t: t(now) }), JOE.name, false, false);
      list.sort((a, b) => a.y - b.y).forEach((d) => d.f());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, [look, name]); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const v = view.current, k = e.currentTarget.width / r.width / v.z;
    const gx = v.x + (e.clientX - r.left) * k, gy = v.y + (e.clientY - r.top) * k;
    if (solid(Math.floor(gx / T), Math.floor(gy / T))) return;
    me.current.goal = { x: gx, y: gy };
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="ap" role="dialog" aria-modal="true" aria-label="Try your character">
      <header className="ap-top">
        <strong>Try your character</strong>
        <button className="ap-x" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>
      </header>
      <div className="ap-room"><canvas ref={cv} onPointerDown={tap} /></div>
      <p className="ap-hint" aria-live="polite">{hint ?? "WASD or arrow keys to walk. On a phone, tap where to go. Sit on the bench."}</p>
      <div className="ap-acts">
        {hint && <button className="go" onClick={interact}>{hint.includes("Joe") ? "Say hi" : "Read the Bible"}</button>}
        {EMOTES.map((e, i) => <button key={e.act} onClick={() => emote(e.act)} title={`Key ${i + 1}`}>{e.label}</button>)}
        <button className={talking ? "on" : ""} aria-pressed={talking} onClick={() => setTalking((t) => !t)}>{talking ? "Talking" : "Talk"}</button>
      </div>
    </div>,
    document.body,
  );
}
