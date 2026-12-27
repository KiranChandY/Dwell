/**
 * The rooms as places: three painted rooms (a courtyard chapel, a prayer garden, a living room) that people walk
 * around in as their characters, sit down in, and use: the open Bible opens the passage, the prayer corner opens
 * the prayer list.
 *
 * Each room is a picture (public/rooms/<style>.webp) and a plan (lib/rooms/<style>.json). The plan is a grid of
 * where feet can go, the seats, the two places to use, and the furniture: thin upright strips of the picture, each
 * with the line where it touches the floor. A strip is drawn again (from <style>-front.webp, the furniture cut out)
 * over anyone standing behind that line. God is never drawn; a plain cross is the only symbol.
 */
import chapel from "./rooms/chapel.json";
import garden from "./rooms/garden.json";
import house from "./rooms/house.json";
import { drawPerson, facing, FOOT, type Look, type Dir, type Act } from "./avatar";

export type Style = "chapel" | "garden" | "house";
export type SpotKind = "passage" | "prayer";
export const STYLES: Record<Style, { label: string; sub: string }> = {
  chapel: { label: "Courtyard chapel", sub: "Pews, an altar and olive trees" },
  garden: { label: "Prayer garden", sub: "A waterfall, bridges and benches" },
  house: { label: "Living room", sub: "Sofas, a round table and coffee" },
};
/** a step of the walking grid, in room units (a character is about 50 units tall) */
export const T = 8;
const PIC = 1254; // the pictures are this many pixels square
type C2 = CanvasRenderingContext2D;
type Pic = HTMLImageElement;
/** the grid step you stop on, and where you then sit: x, y, the line to sort by, and the way it faces */
type Seat = { tx: number; ty: number; x: number; y: number; z: number; dir: Dir };
type Spot = { kind: SpotKind; tx: number; ty: number; w: number; h: number; label: string };
type Plan = { solid: string[]; seats: number[][]; spots: (string | number)[][]; spawn: number[]; outside: string; strips: number[][] };
export type Map = {
  style: Style; w: number; h: number; solid: Uint8Array; seats: Record<string, Seat>; spots: Spot[];
  spawn: [number, number]; outside: string; strips: number[][]; px: number;
};
const PLANS: Record<Style, Plan> = { chapel, garden, house };
const LABEL: Record<SpotKind, string> = { passage: "Read the passage", prayer: "Open the prayer wall" };

function build(style: Style): Map {
  const p = PLANS[style], h = p.solid.length, w = p.solid[0].length;
  return {
    style, w, h, solid: Uint8Array.from(p.solid.join(""), Number),
    seats: Object.fromEntries(p.seats.map(([tx, ty, x, y, z, dir]) => [`${tx},${ty}`, { tx, ty, x, y, z, dir: dir as Dir }])),
    spots: p.spots.map(([kind, tx, ty, sw, sh]) => ({ kind, tx, ty, w: sw, h: sh, label: LABEL[kind as SpotKind] }) as Spot),
    spawn: [p.spawn[0], p.spawn[1]], outside: p.outside, strips: p.strips, px: PIC / (w * T),
  };
}
const MAPS = new Map<Style, Map>();
export function roomMap(style: Style) { let m = MAPS.get(style); if (!m) { m = build(style); MAPS.set(style, m); } return m; }

const PICS = new Map<string, Pic>();
/** a room's picture, or null while it is on its way */
function pic(name: string): Pic | null {
  let i = PICS.get(name);
  if (!i) {
    i = new Image(); PICS.set(name, i);
    // a dropped connection: try again in a moment
    i.onerror = () => { window.setTimeout(() => PICS.delete(name), 3000); };
    i.src = `/rooms/${name}.webp`;
  }
  return i.complete && i.naturalWidth ? i : null;
}
/** a small picture of a room, for choosing one */
export const preview = (style: Style) => `/rooms/${style}-small.webp`;

/* ───────────── people in the room ───────────── */
export type Body = { id: string; name: string; look: Look; x: number; y: number; dir: Dir; moving: boolean; tx?: number; ty?: number; say?: { text: string; until: number }; me?: boolean; voice?: { talking: boolean; mic: boolean; hand: boolean }; act?: Act | null; actAt?: number };
const blocked = (m: Map, tx: number, ty: number) => tx < 0 || ty < 0 || tx >= m.w || ty >= m.h || m.solid[ty * m.w + tx] === 1;
export const free = (m: Map, x: number, y: number) => !blocked(m, Math.floor(x / T), Math.floor(y / T));
/** whether you can walk straight from one point to another */
function clear(m: Map, ax: number, ay: number, bx: number, by: number) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 2);
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / (n || 1), y = ay + ((by - ay) * i) / (n || 1);
    if (!free(m, x - 2.5, y) || !free(m, x + 2.5, y) || !free(m, x, y - 3)) return false;
  }
  return true;
}
/** the shortest way between two steps of the grid, round furniture, with the corners smoothed off */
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
  const all: [number, number][] = []; let k = end;
  for (;;) { all.unshift([k % MW, Math.floor(k / MW)]); if (k === prev[k]) break; k = prev[k]; }
  const at = (p: [number, number]) => [(p[0] + 0.5) * T, (p[1] + 0.8) * T] as const;
  const out: [number, number][] = []; let i = 0;
  while (i < all.length - 1) {
    let j = all.length - 1;
    while (j > i + 1 && !clear(m, ...at(all[i]), ...at(all[j]))) j--;
    out.push(all[j]); i = j;
  }
  return out.length ? out : [to];
}
const NEAR = 2;
/** the spot someone is standing next to, if any */
export function nearSpot(m: Map, x: number, y: number) {
  const tx = Math.floor(x / T), ty = Math.floor(y / T);
  return m.spots.find((s) => tx >= s.tx - NEAR && tx < s.tx + s.w + NEAR && ty >= s.ty - NEAR && ty < s.ty + s.h + NEAR) ?? null;
}
/** the steps you can use a spot from */
export function besideSpot(m: Map, s: Spot) {
  const out: [number, number][] = [];
  for (let j = s.ty - NEAR; j < s.ty + s.h + NEAR; j++) for (let i = s.tx - NEAR; i < s.tx + s.w + NEAR; i++) if (!blocked(m, i, j)) out.push([i, j]);
  return out;
}
export const seatAt = (m: Map, x: number, y: number): Seat | null => m.seats[`${Math.floor(x / T)},${Math.floor(y / T)}`] ?? null;
/** what a tap on furniture means: the seat under it, or the nearest place to stand */
export function tapped(m: Map, x: number, y: number): { seat: Seat | null; step: [number, number] | null } {
  const tx = Math.floor(x / T), ty = Math.floor(y / T);
  if (!blocked(m, tx, ty)) return { seat: null, step: [tx, ty] };
  let seat: Seat | null = null, best = 13;
  for (const s of Object.values(m.seats)) { const d = Math.hypot(x - s.x, (y - (s.y - 11)) * 0.8); if (d < best) { best = d; seat = s; } }
  let step: [number, number] | null = null, bd = 3.7;
  for (let j = ty - 3; j <= ty + 3; j++) for (let i = tx - 3; i <= tx + 3; i++) { const d = Math.hypot(i + 0.5 - x / T, j + 0.5 - y / T); if (d < bd && !blocked(m, i, j)) { bd = d; step = [i, j]; } }
  return { seat, step };
}

const STRIP = 6; // how wide a strip of furniture is, in picture pixels
const SAT = FOOT - 9; // how tall someone sitting is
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
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  const back = pic(m.style), front = pic(`${m.style}-front`), k = m.px;
  if (back) ctx.drawImage(back, 0, 0, W, H);
  // people, back to front; after each one, the furniture that stands in front of them
  const at = (b: Body) => (b.moving ? null : seatAt(m, b.x, b.y));
  const spot = bodies.map((b) => { const s = at(b); return { b, s, x: s ? s.x : b.x, y: s ? s.y : b.y, z: s ? s.z : b.y }; });
  for (const { b, s, x, y, z } of [...spot].sort((p, q) => p.z - q.z)) {
    // walking, an emote, talking in voice, or standing (or sitting) still
    const act: Act = b.moving ? "walk" : b.act ? b.act : b.voice?.talking ? "talk" : "idle";
    if (!s) { ctx.fillStyle = "rgba(60,30,14,.24)"; ctx.beginPath(); ctx.ellipse(x, y + 0.5, 11, 2.6, 0, 0, Math.PI * 2); ctx.fill(); }
    drawPerson(ctx, b.look, x, y + 1, { face: facing(b.id, s ? s.dir : b.dir), act, t, sit: !!s });
    if (!front) continue;
    const x0 = (x - 32) * k, x1 = (x + 32) * k, y0 = (y - FOOT - 14) * k, y1 = (y + 5) * k, line = z * k;
    for (const [sx, sy, sh, foot] of m.strips) {
      if (foot <= line || sx > x1 || sx + STRIP < x0 || sy > y1 || sy + sh < y0) continue;
      const a = Math.max(sy, Math.floor(y0)), e = Math.min(sy + sh, Math.ceil(y1)), w = Math.min(STRIP + 1, PIC - sx); // one pixel over, so no seam shows
      ctx.drawImage(front, sx, a, w, e - a, sx / k, a / k, w / k, (e - a) / k);
    }
  }

  // names and words, sharp, in screen space
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const toScreen = (x: number, y: number) => [(x - cx) * zoom, (y - cy) * zoom];
  ctx.textBaseline = "middle"; ctx.textAlign = "center";
  for (const { b, s, x, y } of spot) {
    const [sx, sy] = toScreen(x, y - (s ? SAT : FOOT) - 3);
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
