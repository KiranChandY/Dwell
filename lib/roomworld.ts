/**
 * The rooms as places: three painted rooms (a courtyard chapel, a prayer garden, a living room) that people walk
 * around in as their characters, sit down in, and use: the open Bible opens the passage, the prayer corner opens
 * the prayer list.
 *
 * Each room is a picture (public/rooms/<style>.webp) and a plan (lib/rooms/<style>.json). The plan is a grid of
 * where feet can go, the seats, the two places to use, and the furniture: each piece cut out whole, with the line
 * where it touches the floor. A piece hides (using <style>-furniture.webp, all the cut-outs) whoever stands behind
 * that line. People in the pews and round the near side of the table face away from you, towards
 * the altar and the table. God is never drawn; a plain cross is the only symbol.
 */
import chapel from "./rooms/chapel.json";
import garden from "./rooms/garden.json";
import house from "./rooms/house.json";
import { drawPerson, facing, FOOT, STRIDE, SET_OFF, type Look, type Dir, type Act } from "./avatar";
import { isNight } from "./light";

export type Style = "chapel" | "garden" | "house";
export type SpotKind = "passage" | "prayer";
export const STYLES: Record<Style, { label: string; short: string; sub: string }> = {
  chapel: { label: "Courtyard chapel", short: "Chapel", sub: "Pews, an altar and olive trees" },
  garden: { label: "Prayer garden", short: "Garden", sub: "A waterfall, bridges and benches" },
  house: { label: "Living room", short: "Living room", sub: "Sofas, a round table and coffee" },
};
/** a step of the walking grid, in room units (a character is about 50 units tall) */
export const T = 8;
const PIC = 1254; // the pictures are this many pixels square
type C2 = CanvasRenderingContext2D;
type Pic = HTMLImageElement;
/** the grid step you stop on, and where you then sit: x, y, the line to sort by, the way it faces, whether you kneel
 *  there, and a piece of furniture that is always in front of you (the back of your chair) */
type Seat = { tx: number; ty: number; x: number; y: number; z: number; dir: Dir; kneel: boolean; over: number };
/** a piece of furniture: where it is in the cut-outs, its size, where it stands in the room, and its line on the floor
 *  as points from left to right (all in picture pixels) */
type Thing = { u: number; v: number; w: number; h: number; x: number; y: number; line: number[] };
type Spot = { kind: SpotKind; tx: number; ty: number; w: number; h: number; label: string };
type Plan = { solid: string[]; seats: number[][]; spots: (string | number)[][]; spawn: number[]; outside: string; things: number[][] };
export type Map = {
  style: Style; w: number; h: number; solid: Uint8Array; seats: Record<string, Seat>; spots: Spot[];
  spawn: [number, number]; outside: string; things: Thing[]; px: number;
};
const PLANS: Record<Style, Plan> = { chapel, garden, house };
const LABEL: Record<SpotKind, string> = { passage: "Read the passage", prayer: "Open the prayer wall" };

function build(style: Style): Map {
  const p = PLANS[style], h = p.solid.length, w = p.solid[0].length;
  return {
    style, w, h, solid: Uint8Array.from(p.solid.join(""), Number),
    seats: Object.fromEntries(p.seats.map(([tx, ty, x, y, z, dir, kneel, over]) => [`${tx},${ty}`, { tx, ty, x, y, z, dir: dir as Dir, kneel: !!kneel, over: over ?? -1 }])),
    spots: p.spots.map(([kind, tx, ty, sw, sh]) => ({ kind, tx, ty, w: sw, h: sh, label: LABEL[kind as SpotKind] }) as Spot),
    spawn: [p.spawn[0], p.spawn[1]], outside: p.outside, things: p.things.map(([u, v, w, h, x, y, ...line]) => ({ u, v, w, h, x, y, line })), px: PIC / (w * T),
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
const GLOWS = new Map<string, HTMLCanvasElement>();
/** a room as sixteen by sixteen soft spots of colour, by day or by lamplight */
function glow(style: Style) {
  const k = style + isNight(), was = GLOWS.get(k), p = was ? null : pic(`${style}-small`); if (was || !p) return was ?? null;
  const c = document.createElement("canvas"); c.width = c.height = 16; const x = c.getContext("2d")!;
  x.imageSmoothingQuality = "high"; x.filter = "blur(1px)"; x.drawImage(p, 0, 0, 16, 16); x.filter = "none";
  x.globalCompositeOperation = "multiply"; if (isNight()) x.drawImage(nightMap(style), 0, 0, 16, 16);
  x.fillStyle = "#e6cfc0"; x.fillRect(0, 0, 16, 16); GLOWS.set(k, c); return c;
}
/** whether a room's picture is here yet */
export const ready = (style: Style) => !!pic(style);
/** the lamps, candles and fires in each picture: across, down, and how far they shine, as parts of its size */
const LAMPS: Record<Style, [number, number, number][]> = {
  chapel: [[0.5, 0.13, 0.26], [0.86, 0.16, 0.2], [0.035, 0.26, 0.13], [0.965, 0.26, 0.13], [0.017, 0.6, 0.13], [0.983, 0.6, 0.13], [0.5, 0.45, 0.4]],
  garden: [[0.81, 0.07, 0.18], [0.145, 0.74, 0.18], [0.53, 0.36, 0.15], [0.35, 0.44, 0.15], [0.505, 0.62, 0.16], [0.24, 0.12, 0.16], [0.5, 0.48, 0.36]],
  house: [[0.515, 0.11, 0.24], [0.19, 0.09, 0.2], [0.86, 0.08, 0.2], [0.9, 0.17, 0.14], [0.95, 0.61, 0.18], [0.41, 0.83, 0.2], [0.48, 0.44, 0.38]],
};
const NIGHTS = new Map<Style, HTMLCanvasElement>();
/** the room by lamplight, as a small picture to multiply the room by: dusk blue, warm round each lamp */
function nightMap(style: Style) {
  let c = NIGHTS.get(style); if (c) return c;
  c = document.createElement("canvas"); c.width = c.height = 256; NIGHTS.set(style, c);
  const x = c.getContext("2d")!; x.fillStyle = "#6e74a4"; x.fillRect(0, 0, 256, 256); x.globalCompositeOperation = "lighter";
  for (const [a, b, r] of LAMPS[style]) { const g = x.createRadialGradient(a * 256, b * 256, 0, a * 256, b * 256, r * 256); g.addColorStop(0, "rgba(190,120,48,.9)"); g.addColorStop(0.45, "rgba(150,86,34,.42)"); g.addColorStop(1, "rgba(120,60,20,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  return c;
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
  const open = !blocked(m, tx, ty);
  // on open floor only a tap right on a seat means sitting; on furniture, the nearest seat does
  let seat: Seat | null = null, best = open ? 6 : 16;
  // facing you, the seat is above where the feet are; facing away or kneeling, it is where you rest
  for (const s of Object.values(m.seats)) { const d = Math.hypot(x - s.x, (y - (s.dir === 1 || s.kneel ? s.y - 2 : s.y - 11)) * 0.8); if (d < best) { best = d; seat = s; } }
  if (open) return { seat, step: seat ? null : [tx, ty] };
  let step: [number, number] | null = null, bd = 3.7;
  for (let j = ty - 3; j <= ty + 3; j++) for (let i = tx - 3; i <= tx + 3; i++) { const d = Math.hypot(i + 0.5 - x / T, j + 0.5 - y / T); if (d < bd && !blocked(m, i, j)) { bd = d; step = [i, j]; } }
  return { seat, step };
}

/** how tall someone is: standing, sitting, kneeling, or sitting facing away (from the seat up) */
/** how far through a stride each person is: it goes by the ground they cover, so their feet don't slide */
const GONE = new WeakMap<Body, { x: number; y: number; at: number }>();
function stride(b: Body) {
  const g = GONE.get(b), d = g ? Math.hypot(b.x - g.x, b.y - g.y) : 0, at = !b.moving || !g ? SET_OFF : g.at + (d < 20 ? d / STRIDE : 0);
  GONE.set(b, { x: b.x, y: b.y, at }); return at;
}
/** which way someone turns to walk: along the way they mostly go, without flickering between two on a slant */
export function heading(dx: number, dy: number, was: Dir): Dir {
  const side = Math.abs(dx) * (was >= 2 ? 1.25 : 0.8) > Math.abs(dy);
  return side ? (dx > 0 ? 3 : 2) : dy > 0 ? 0 : 1;
}
const tall = (s: Seat | null) => (!s ? FOOT : s.dir === 1 ? 39 : s.kneel ? 43 : FOOT - 3);
/** where a piece of furniture meets the floor, straight below or above x */
function floorLine(line: number[], x: number) {
  if (x <= line[0]) return line[1];
  for (let i = 2; i < line.length; i += 2) if (x <= line[i]) { const f = (x - line[i - 2]) / (line[i] - line[i - 2] || 1); return line[i - 1] + (line[i + 1] - line[i - 1]) * f; }
  return line[line.length - 1];
}
/** one person at a time is drawn here first, so furniture hides only the person behind it */
let sheet: HTMLCanvasElement | null = null;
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
  // past the room's edges: its own colours, out of focus, so its light carries to the edge of the screen
  if (cx < 0 || cy < 0 || cy + ch / zoom > H) { const g = glow(m.style); if (g) { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(g, 1, 1, 14, 14, 0, 0, cw, ch); } }
  ctx.setTransform(zoom * dpr, 0, 0, zoom * dpr, -Math.round(cx * zoom) * dpr, -Math.round(cy * zoom) * dpr);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  const back = pic(m.style), front = pic(`${m.style}-furniture`), k = m.px;
  if (back) ctx.drawImage(back, 0, 0, W, H);
  // people, back to front, each without the parts that furniture in front of them hides
  const at = (b: Body) => (b.moving ? null : seatAt(m, b.x, b.y));
  const spot = bodies.map((b) => { const s = at(b); return { b, s, x: s ? s.x : b.x, y: s ? s.y : b.y, z: s ? s.z : b.y }; });
  for (const { b, s, x, y, z } of [...spot].sort((p, q) => p.z - q.z)) {
    // walking, an emote, talking in voice, or standing (or sitting) still
    const act: Act = b.moving ? "walk" : b.act ? b.act : b.voice?.talking ? "talk" : "idle";
    const step = stride(b), away = s ? s.dir === 1 : b.dir === 1 && (b.moving || act === "idle");
    const figure = (c: C2) => {
      if (!s || s.kneel) { c.fillStyle = "rgba(60,30,14,.24)"; c.beginPath(); c.ellipse(x, y + 0.5, 11, 2.6, 0, 0, Math.PI * 2); c.fill(); }
      drawPerson(c, b.look, x, y + 1, { plain: !b.name, face: facing(b.id, s ? s.dir : b.dir), act, t, stride: step, sit: !!s, pose: away ? "back" : s?.kneel ? "kneel" : b.moving && b.dir === 0 ? "front" : undefined });
    };
    const x0 = Math.floor((x - 32) * k), x1 = Math.ceil((x + 32) * k), y0 = Math.floor((y - FOOT - 14) * k), y1 = Math.ceil((y + 5) * k), line = z * k;
    const hides = m.things.filter((o, i) => (i === s?.over || floorLine(o.line, x * k) > line) && o.x < x1 && o.x + o.w > x0 && o.y < y1 && o.y + o.h > y0);
    if (!front || !hides.length) { figure(ctx); continue; }
    const on = ctx.getTransform(), left = Math.floor((x0 / k) * on.a + on.e), top = Math.floor((y0 / k) * on.d + on.f);
    const w = Math.ceil(((x1 - x0) / k) * on.a) + 2, h = Math.ceil(((y1 - y0) / k) * on.d) + 2;
    if (left > cw * dpr || top > ch * dpr || left + w < 0 || top + h < 0) continue;
    sheet ??= document.createElement("canvas");
    if (sheet.width < w || sheet.height < h) { sheet.width = Math.max(sheet.width, w); sheet.height = Math.max(sheet.height, h); }
    const c = sheet.getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, sheet.width, sheet.height);
    c.setTransform(on.a, 0, 0, on.d, on.e - left, on.f - top); figure(c);
    c.globalCompositeOperation = "destination-out"; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    for (const o of hides) c.drawImage(front, o.u, o.v, o.w, o.h, o.x / k, o.y / k, o.w / k, o.h / k);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sheet, 0, 0, w, h, left, top, w, h); ctx.setTransform(on);
  }

  if (isNight()) { ctx.globalCompositeOperation = "multiply"; ctx.drawImage(nightMap(m.style), 0, 0, W, H); ctx.globalCompositeOperation = "source-over"; }

  // names and words, sharp, in screen space
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const toScreen = (x: number, y: number) => [(x - cx) * zoom, (y - cy) * zoom];
  ctx.textBaseline = "middle"; ctx.textAlign = "center";
  for (const { b, s, x, y } of spot) {
    if (!b.name) continue;
    const [sx, sy] = toScreen(x, y - tall(s) - 3);
    ctx.font = "600 12px -apple-system, Inter Variable, system-ui, sans-serif";
    const name = b.name.length > 16 ? b.name.slice(0, 15) + "…" : b.name;
    const tw = ctx.measureText(name).width + 22;
    ctx.fillStyle = "rgba(42,25,22,.82)"; roundRect(ctx, sx - tw / 2, sy - 10, tw, 20, 10); ctx.fill();
    ctx.fillStyle = b.me ? "#FFC65C" : "#34d399"; ctx.beginPath(); ctx.arc(sx - tw / 2 + 9, sy, 3, 0, Math.PI * 2); ctx.fill();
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
      ctx.font = "500 14px -apple-system, Inter Variable, system-ui, sans-serif";
      const lines = wrap(ctx, b.say.text, 184).slice(0, 3);
      const bw = Math.min(208, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 24), bh = lines.length * 20 + 12;
      const by = sy - 14 - bh;
      ctx.fillStyle = "#fff"; roundRect(ctx, sx - bw / 2, by, bw, bh, 12); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx - 5, by + bh - 1); ctx.lineTo(sx + 5, by + bh - 1); ctx.lineTo(sx, by + bh + 5); ctx.fill();
      ctx.fillStyle = "#2A1916"; lines.forEach((l, i) => ctx.fillText(l, sx, by + 16 + i * 20));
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
