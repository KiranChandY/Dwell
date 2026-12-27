/**
 * The rooms as places: three small top-down pixel-art worlds (a stone chapel, a prayer garden, a house church)
 * that people walk around in as their characters, sit down in, and use: the lectern or the open Bible on the
 * table opens the passage, the prayer wall opens the prayer list. Original art, drawn here pixel by pixel in
 * the style of docs/animation-style.md. God is never drawn; a plain cross on the wall is the only symbol.
 */
import { mk } from "./pixel";
import { Plan, type Thing, type Spot } from "./roomplan";
import { garden } from "./rooms/garden";
import { churchyard, seaside } from "./rooms/grounds";
import { frame, TIMING, FW, FH, FOOT, type Look, type Dir, type Act } from "./avatar";

export type Style = "chapel" | "garden" | "house";
export const STYLES: Record<Style, { label: string; sub: string }> = {
  chapel: { label: "Stone chapel", sub: "Pews, an altar and a lectern" },
  garden: { label: "Prayer garden", sub: "Olive trees, a pond and benches" },
  house: { label: "House church", sub: "A living room, sofa and kitchen table" },
};
export const T = 16; // a tile, in art pixels
/** each place's size, in tiles: the garden is an open park; the chapel and the house stand in their own grounds */
export const SIZE: Record<Style, [number, number]> = { chapel: [58, 52], house: [60, 58], garden: [48, 36] };
export type { SpotKind } from "./roomplan";
type C2 = CanvasRenderingContext2D;
type Img = HTMLCanvasElement;
type Seat = Dir;
export type Map = {
  style: Style; w: number; h: number; bg: Img; things: Thing[]; solid: Uint8Array; seats: Record<string, Seat>; spots: Spot[];
  spawn: [number, number]; outside: string; anim: (x: C2, t: number) => void; over: (x: C2, t: number) => void;
  /** lamplight and sunlight, drawn over everything with 'lighter'; the flickering layer breathes like a flame */
  light: (x: C2, t: number) => void;
};

/** builds a place from its plan (lib/rooms): the ground is painted once, the furniture is sorted with the people */
function build(style: Style): Map {
  const [w, h] = SIZE[style];
  const p = new Plan(w, h);
  ({ garden, chapel: churchyard, house: seaside })[style](p);
  const L = p.lights();
  return {
    style, w, h, bg: p.bg.canvas(), things: [...p.things].sort((a, b) => a.sortY - b.sortY), solid: p.solid, seats: p.seats, spots: p.spots,
    spawn: p.spawn, outside: p.outside,
    anim: (x, t) => p.anims.forEach((f) => f(x, t)),
    over: (x, t) => p.overs.forEach((f) => f(x, t)),
    light: (x, t) => {
      if (!L.still && !L.flick) return;
      const op = x.globalCompositeOperation, a = x.globalAlpha;
      x.globalCompositeOperation = "lighter";
      if (L.still) x.drawImage(L.still, 0, 0);
      if (L.flick) { x.globalAlpha = 0.82 + 0.18 * Math.sin(t / 170) * Math.sin(t / 61 + 1); x.drawImage(L.flick, 0, 0); }
      x.globalCompositeOperation = op; x.globalAlpha = a;
    },
  };
}
const MAPS = new Map<Style, Map>();
export function roomMap(style: Style) { let m = MAPS.get(style); if (!m) { m = build(style); MAPS.set(style, m); } return m; }

/** a small picture of a room, for choosing one */
export function preview(style: Style, w = 260) {
  const m = roomMap(style), s = w / (m.w * T);
  const c = mk(w, Math.round(m.h * T * s)), x = c.getContext("2d")!;
  x.imageSmoothingEnabled = false; x.scale(s, s); x.drawImage(m.bg, 0, 0); m.anim(x, 0);
  for (const t of m.things) if (!t.fg) x.drawImage(t.img, t.x, t.y);
  m.over(x, 0);
  for (const t of m.things) if (t.fg) x.drawImage(t.img, t.x, t.y);
  m.light(x, 0);
  return c.toDataURL();
}

/* ───────────── people in the room ───────────── */
export type Body = { id: string; name: string; look: Look; x: number; y: number; dir: Dir; moving: boolean; tx?: number; ty?: number; say?: { text: string; until: number }; me?: boolean; voice?: { talking: boolean; mic: boolean; hand: boolean }; act?: Act | null; actAt?: number };
const blocked = (m: Map, tx: number, ty: number) => tx < 0 || ty < 0 || tx >= m.w || ty >= m.h || m.solid[ty * m.w + tx] === 1;
export const free = (m: Map, x: number, y: number) => !blocked(m, Math.floor(x / T), Math.floor(y / T));
/** the shortest way between two tiles, round furniture */
export function path(m: Map, from: [number, number], to: [number, number]): [number, number][] {
  if (blocked(m, to[0], to[1])) return [];
  const MW = m.w, key = (a: number, b: number) => b * MW + a, prev = new Int32Array(m.w * m.h).fill(-1);
  const q: number[] = [key(from[0], from[1])]; prev[q[0]] = q[0];
  while (q.length) {
    const k = q.shift()!, a = k % MW, b = Math.floor(k / MW);
    if (a === to[0] && b === to[1]) break;
    for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const na = a + da, nb = b + db, nk = key(na, nb);
      if (!blocked(m, na, nb) && prev[nk] === -1) { prev[nk] = k; q.push(nk); }
    }
  }
  const end = key(to[0], to[1]); if (prev[end] === -1) return [];
  const out: [number, number][] = []; let k = end;
  while (k !== prev[k]) { out.unshift([k % MW, Math.floor(k / MW)]); k = prev[k]; }
  return out;
}
/** the spot someone is standing next to, if any */
export function nearSpot(m: Map, x: number, y: number) {
  const tx = Math.floor(x / T), ty = Math.floor(y / T);
  return m.spots.find((s) => tx >= s.tx - 1 && tx <= s.tx + s.w && ty >= s.ty - 1 && ty <= s.ty + s.h) ?? null;
}
export const seatAt = (m: Map, x: number, y: number): Dir | null => { const s = m.seats[`${Math.floor(x / T)},${Math.floor(y / T)}`]; return s === undefined ? null : s; };

/** draws the room and everyone in it; the camera follows `focus` */
export function drawRoom(ctx: C2, m: Map, bodies: Body[], focus: { x: number; y: number } | null, t: number, cw: number, ch: number, zoom: number, dpr: number, inset = 0) {
  // the camera centres on the part of the room not covered by the panel (inset: screen pixels at the bottom)
  const W = m.w * T, H = m.h * T, vw = cw / zoom, vh = (ch - inset) / zoom;
  const fx = focus ? focus.x : W / 2, fy = focus ? focus.y : H / 2;
  const cx = vw >= W ? (W - vw) / 2 : Math.max(0, Math.min(W - vw, fx - vw / 2));
  const cy = vh >= H ? (H - vh) / 2 : Math.max(0, Math.min(H - vh, fy - vh / 2));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = m.outside;
  ctx.fillRect(0, 0, cw, ch);
  ctx.setTransform(zoom * dpr, 0, 0, zoom * dpr, -Math.round(cx * zoom) * dpr, -Math.round(cy * zoom) * dpr);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(m.bg, 0, 0);
  m.anim(ctx, t);
  // things and people, back to front
  type D = { y: number; f: () => void };
  const list: D[] = m.things.filter((s) => !s.fg).map((s) => ({ y: s.sortY, f: () => ctx.drawImage(s.img, s.x, s.y) }));
  for (const b of bodies) {
    const sitDir = !b.moving ? seatAt(m, b.x, b.y) : null;
    // walking, an emote, talking in voice, or standing (or sitting) still
    const act: Act = b.moving ? "walk" : b.act ? b.act : b.voice?.talking ? "talk" : "idle";
    const f = Math.floor((t - (b.act ? b.actAt ?? 0 : 0)) / TIMING[act][1]);
    const img = frame(b.look, sitDir ?? b.dir, act, f, sitDir !== null);
    const ox = Math.round(b.x - FW / 2), oy = Math.round(b.y - FOOT + 1 + (sitDir !== null ? 2 : 0));
    list.push({ y: b.y, f: () => {
      ctx.fillStyle = "rgba(20,12,10,.22)"; ctx.fillRect(ox + 9, oy + FOOT, FW - 18, 2); ctx.fillRect(ox + 8, oy + FOOT + 1, FW - 16, 1);
      ctx.drawImage(img, ox, oy, FW, FH);
    } });
  }
  list.sort((a, b) => a.y - b.y).forEach((d) => d.f());
  m.over(ctx, t);
  for (const s of m.things) if (s.fg) ctx.drawImage(s.img, s.x, s.y);
  m.light(ctx, t);

  // names and words, sharp, in screen space
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const toScreen = (x: number, y: number) => [(x - cx) * zoom, (y - cy) * zoom];
  ctx.textBaseline = "middle"; ctx.textAlign = "center";
  for (const b of bodies) {
    const [sx, sy] = toScreen(b.x, b.y - FOOT - 3);
    ctx.font = "600 11px Geist Variable, system-ui, sans-serif";
    const name = b.name.length > 16 ? b.name.slice(0, 15) + "…" : b.name;
    const tw = ctx.measureText(name).width + 22;
    ctx.fillStyle = "rgba(24,20,22,.78)"; roundRect(ctx, sx - tw / 2, sy - 9, tw, 18, 9); ctx.fill();
    ctx.fillStyle = b.me ? "#4FB8EA" : "#34d399"; ctx.beginPath(); ctx.arc(sx - tw / 2 + 9, sy, 3, 0, Math.PI * 2); ctx.fill();
    if (b.voice) {
      // in voice: a ring around the dot while talking, a grey dot while muted, a raised hand above the name
      if (b.voice.talking) { ctx.strokeStyle = "#34d399"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx - tw / 2 + 9, sy, 6 + Math.sin(t / 90) * 1, 0, Math.PI * 2); ctx.stroke(); }
      else if (!b.voice.mic) { ctx.fillStyle = "#9ca3af"; ctx.beginPath(); ctx.arc(sx - tw / 2 + 9, sy, 3, 0, Math.PI * 2); ctx.fill(); }
      if (b.voice.hand) {
        ctx.fillStyle = "#FBBF24"; roundRect(ctx, sx + tw / 2 - 2, sy - 20, 16, 16, 8); ctx.fill();
        ctx.fillStyle = "#3b2a05"; ctx.fillRect(sx + tw / 2 + 2, sy - 16, 2, 6); ctx.fillRect(sx + tw / 2 + 5, sy - 17, 2, 7); ctx.fillRect(sx + tw / 2 + 8, sy - 16, 2, 6); ctx.fillRect(sx + tw / 2 + 2, sy - 11, 8, 4);
      }
    }
    ctx.fillStyle = "#fff"; ctx.fillText(name, sx + 5, sy + 0.5);
    if (b.say && b.say.until > t) {
      ctx.font = "500 12px Geist Variable, system-ui, sans-serif";
      const lines = wrap(ctx, b.say.text, 160).slice(0, 3);
      const bw = Math.min(180, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18), bh = lines.length * 16 + 10;
      const by = sy - 14 - bh;
      ctx.fillStyle = "#fff"; roundRect(ctx, sx - bw / 2, by, bw, bh, 10); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx - 5, by + bh - 1); ctx.lineTo(sx + 5, by + bh - 1); ctx.lineTo(sx, by + bh + 5); ctx.fill();
      ctx.fillStyle = "#151515"; lines.forEach((l, i) => ctx.fillText(l, sx, by + 13 + i * 16));
    }
  }
  return { cx, cy, vw, vh };
}
function roundRect(x: C2, a: number, b: number, w: number, h: number, r: number) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function wrap(x: C2, s: string, max: number) {
  const words = s.split(/\s+/), out: string[] = []; let line = "";
  for (const w of words) { const t = line ? line + " " + w : w; if (x.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  if (out.length > 3) out[2] = out[2].replace(/.{0,2}$/, "…");
  return out;
}
