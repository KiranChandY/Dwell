/**
 * The toolkit the rooms are painted with (docs/animation-style.md): a fast pixel raster, colour ramps that
 * shift warm in the light and cool in the shade, ordered dithering, hard-edged shadows, and the ground
 * textures (grass, gravel, cut stone, brick rings, wood, tiles, carpet, water). All original art, drawn in code.
 * Light always comes from the top left.
 */
import { hash, vnoise, mk } from "./pixel";
export { hash, vnoise, mk };

export type C2 = CanvasRenderingContext2D;
export type Img = HTMLCanvasElement;

/* ───────────── colour ───────────── */
export const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const hex = (c: number[]) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
export const mix = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };
const WARM = "#fff1c4", COOL = "#20203f";
/** lighter toward a warm light (t > 0), darker toward a cool shade (t < 0) */
export const shade = (c: string, t: number) => (t >= 0 ? mix(c, WARM, t) : mix(c, COOL, -t));
export type Ramp = { o: string; d2: string; d: string; b: string; l: string; h: string };
/** five tones and an outline from one base colour */
export const ramp = (b: string, o?: string): Ramp => ({ o: o ?? mix(shade(b, -0.62), "#1a1022", 0.3), d2: shade(b, -0.36), d: shade(b, -0.18), b, l: shade(b, 0.2), h: shade(b, 0.42) });

const PK = new Map<string, number>();
/** a colour packed for the raster (little-endian RGBA) */
export function pk(c: string, a = 255) {
  const k = c + a; let v = PK.get(k);
  if (v === undefined) { const [r, g, b] = rgb(c); v = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0; PK.set(k, v); }
  return v;
}
const unpk = (v: number) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, v >>> 24];

/* ───────────── dithering ───────────── */
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** true where a blend of `t` (0..1) toward the second colour should show it, in a 4x4 ordered pattern */
export const dith = (i: number, j: number, t: number) => t * 16 > B4[(j & 3) * 4 + (i & 3)] + 0.5;

/* ───────────── the raster ───────────── */
export class Raster {
  d: Uint32Array; img: ImageData;
  constructor(public w: number, public h: number) { this.img = new ImageData(w, h); this.d = new Uint32Array(this.img.data.buffer); }
  in(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x: number, y: number, c: string | number) { x = Math.round(x); y = Math.round(y); if (this.in(x, y)) this.d[y * this.w + x] = typeof c === "number" ? c : pk(c); }
  get(x: number, y: number) { return this.in(x, y) ? this.d[y * this.w + x] : 0; }
  rect(x: number, y: number, w: number, h: number, c: string) { const v = pk(c); for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.d[j * this.w + i] = v; }
  /** mixes a colour over what is there */
  blend(x: number, y: number, c: string, a: number) {
    x = Math.round(x); y = Math.round(y); if (!this.in(x, y)) return;
    const k = y * this.w + x, v = this.d[k];
    if (!(v >>> 24)) { this.d[k] = pk(c, Math.round(a * 255)); return; }
    const [r, g, b, al] = unpk(v), [cr, cg, cb] = rgb(c);
    this.d[k] = ((al << 24) | (Math.round(b + (cb - b) * a) << 16) | (Math.round(g + (cg - g) * a) << 8) | Math.round(r + (cr - r) * a)) >>> 0;
  }
  /** a 1px outline round everything drawn, coloured from the pixel it borders */
  outline(col: (n: number) => string | number) {
    const out = this.d.slice();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.d[y * this.w + x] >>> 24) continue;
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const n = this.get(x + dx, y + dy);
        if (n >>> 24) { const c = col(n); out[y * this.w + x] = typeof c === "number" ? c : pk(c); break; }
      }
    }
    this.d = out; this.img = new ImageData(new Uint8ClampedArray(out.buffer), this.w, this.h);
  }
  canvas(): Img { const c = mk(this.w, this.h); c.getContext("2d")!.putImageData(this.img, 0, 0); return c; }
  /** draws onto a canvas, keeping what is under the transparent parts */
  paint(x: C2, ox = 0, oy = 0) { x.drawImage(this.canvas(), ox, oy); }
}
/** the outline colour for a packed pixel: a deep, cool version of it */
export const edgeFor = (n: number, deep = 0.56) => { const [r, g, b] = unpk(n); return mix(mix(hex([r, g, b]), "#1a1022", 0.25), COOL, deep); };

/* ───────────── shapes ───────────── */
export type In = (i: number, j: number) => boolean;
export const rr = (w: number, h: number, r: number): In => (i, j) => {
  if (i < 0 || j < 0 || i >= w || j >= h) return false;
  const cx = i < r ? r : i > w - 1 - r ? w - 1 - r : i, cy = j < r ? r : j > h - 1 - r ? h - 1 - r : j;
  return Math.hypot(i - cx, j - cy) <= r + 0.25;
};
export const ell = (w: number, h: number): In => (i, j) => ((i + 0.5 - w / 2) / (w / 2)) ** 2 + ((j + 0.5 - h / 2) / (h / 2)) ** 2 <= 1;
/** fills a shape lit from the top left: an outline, a bright top edge, a shaded bottom and right */
export function fill(r: Raster, a: number, b: number, w: number, h: number, inside: In, R: Ramp, o: { line?: boolean; flat?: boolean; lip?: number } = {}) {
  const out = (i: number, j: number) => !inside(i, j);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!inside(i, j)) continue;
    let c = R.b;
    if (o.line !== false && (out(i - 1, j) || out(i + 1, j) || out(i, j - 1) || out(i, j + 1))) c = R.o;
    else if (out(i, j - 1 - (o.lip ?? 0)) || out(i - 1, j)) c = R.l;
    else if (!o.flat && (out(i, j + 1) || out(i + 1, j))) c = R.d;
    else if (!o.flat && out(i, j + 2)) c = R.d;
    r.set(a + i, b + j, c);
  }
}
/** a box seen from above with its front face showing: a top (lit) and a front (in shade), outlined */
export function box(r: Raster, a: number, b: number, w: number, top: number, front: number, R: Ramp, rad = 1) {
  fill(r, a, b + top - 1, w, front + 1, rr(w, front + 1, rad), ramp(R.d, R.o));
  fill(r, a, b, w, top, rr(w, top, rad), R);
  for (let i = a + 1; i < a + w - 1; i++) r.set(i, b + top - 1, R.o);
}
/** a hard-edged ground shadow, cool and translucent */
export function shadow(r: Raster, cx: number, cy: number, rx: number, ry: number, a = 0.3) {
  for (let j = Math.floor(cy - ry); j <= cy + ry; j++) for (let i = Math.floor(cx - rx); i <= cx + rx; i++) {
    if (((i + 0.5 - cx) / rx) ** 2 + ((j + 0.5 - cy) / ry) ** 2 <= 1) r.blend(i, j, "#141a30", a);
  }
}
export function shadowRect(r: Raster, x: number, y: number, w: number, h: number, a = 0.28) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!((i === x || i === x + w - 1) && (j === y || j === y + h - 1))) r.blend(i, j, "#141a30", a);
}

/* ───────────── ground ───────────── */
export type Mask = (i: number, j: number) => boolean;
/** soft painterly grass: big patches of three greens meeting in dithered bands, and tufts of blades */
export function grass(r: Raster, m: Mask, seed = 1, pal = ["#4f8f3a", "#5c9c40", "#6aa947", "#447f34", "#7dba52"]) {
  const P = pal.map((c) => pk(c));
  for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
    if (!m(i, j)) continue;
    const t = vnoise(i / 46, j / 46, seed) * 0.62 + vnoise(i / 13, j / 13, seed + 1) * 0.38;
    const k = t < 0.36 ? 3 : t < 0.5 ? (dith(i, j, (t - 0.36) / 0.14) ? 0 : 3) : t < 0.62 ? 0 : t < 0.7 ? (dith(i, j, (t - 0.62) / 0.08) ? 1 : 0) : 1;
    r.d[j * r.w + i] = P[k];
  }
  // tufts on a loose grid: dark roots, lit tips
  for (let gy = 0; gy < r.h; gy += 7) for (let gx = 0; gx < r.w; gx += 7) {
    const h0 = hash(gx, gy, seed + 7); if (h0 > 0.2) continue;
    const x = gx + Math.floor(hash(gx, gy, seed + 8) * 6), y = gy + Math.floor(hash(gx, gy, seed + 9) * 6);
    if (!m(x, y) || !m(x + 3, y) || !m(x, y - 3)) continue;
    const big = h0 < 0.05;
    r.set(x, y, P[3]); r.set(x + 2, y, P[3]); r.set(x + 1, y, P[3]);
    r.set(x, y - 1, P[2]); r.set(x + 2, y - 1, P[2]); r.set(x + 1, y - 2, P[4]);
    if (big) { r.set(x + 3, y, P[3]); r.set(x + 3, y - 1, P[2]); r.set(x - 1, y - 1, P[2]); r.set(x + 2, y - 2, P[4]); }
  }
}
/** clusters of small flowers on the grass */
export function flowers(r: Raster, m: Mask, n: number, seed: number, cols = ["#f4f1e6", "#f2cf4a", "#e98aa8", "#b89be6"]) {
  for (let k = 0; k < n; k++) {
    const cx = hash(k, 1, seed) * r.w, cy = hash(k, 2, seed) * r.h, col = cols[Math.floor(hash(k, 3, seed) * cols.length)];
    for (let q = 0; q < 7; q++) {
      const x = Math.round(cx + (hash(k, q, seed + 4) - 0.5) * 16), y = Math.round(cy + (hash(k, q, seed + 5) - 0.5) * 10);
      if (!m(x, y) || !m(x + 1, y + 1)) continue;
      r.set(x, y + 1, "#3f7a30"); r.set(x, y, col); r.set(x + 1, y, shade(col, -0.2)); r.set(x - 1, y, shade(col, -0.1)); r.set(x, y - 1, shade(col, 0.3));
    }
  }
}
/** warm gravel with scattered pebbles; where grass meets it, the grass overhangs and shades its edge */
export function gravel(r: Raster, m: Mask, seed = 3, pal = ["#cdb48a", "#c2a87e", "#d8c39b", "#a98e66"]) {
  for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
    if (!m(i, j)) continue;
    const t = vnoise(i / 9, j / 9, seed);
    let c = t > 0.62 ? pal[2] : t < 0.36 ? pal[1] : pal[0];
    if (!m(i, j - 1) || !m(i, j - 2)) c = pal[3];
    else if (!m(i - 1, j)) c = mix(pal[0], pal[3], 0.5);
    r.set(i, j, c);
  }
  for (let k = 0; k < (r.w * r.h) / 70; k++) {
    const x = Math.floor(hash(k, 1, seed) * r.w), y = Math.floor(hash(k, 2, seed) * r.h);
    if (!m(x, y) || !m(x + 1, y + 1) || !m(x, y - 2)) continue;
    const c = hash(k, 3, seed) > 0.5 ? "#e8dcc2" : "#b8a07a";
    r.set(x, y, c); r.set(x + 1, y, shade(c, -0.15)); r.set(x, y + 1, "#8f7553");
  }
}
/** cut stone slabs in a running bond: a light top edge, a dark joint, the odd crack or chip */
export function slabs(r: Raster, m: Mask, sw: number, sh: number, pal = ["#cbc2b0", "#c2b8a5", "#d4ccbb"], joint = "#8b8170", seed = 5) {
  for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
    if (!m(i, j)) continue;
    const row = Math.floor(j / sh), off = (row % 2) * Math.floor(sw / 2), col = Math.floor((i + off) / sw);
    const ox = (i + off) % sw, oy = j % sh, n = hash(col, row, seed), base = pal[Math.floor(n * pal.length)];
    let c = base;
    if (ox === 0 || oy === 0) c = joint;
    else if (oy === 1 || ox === 1) c = shade(base, 0.18);
    else if (oy === sh - 1 || ox === sw - 1) c = shade(base, -0.1);
    else if (hash(i, j, seed + 1) > 0.97) c = shade(base, -0.07);
    if (n > 0.9 && ox > 2 && oy > 2 && (ox + oy * 2) % 9 === 0) c = shade(base, -0.25); // a hairline crack
    r.set(i, j, c);
  }
}
/** brick paving in rings round a centre, like a laid courtyard */
export function rings(r: Raster, m: Mask, cx: number, cy: number, sq: number, pal = ["#c9a27a", "#bf9670", "#d3ae86"], joint = "#8c6b4c", core?: string) {
  for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
    if (!m(i, j)) continue;
    const dx = i + 0.5 - cx, dy = (j + 0.5 - cy) / sq, d = Math.hypot(dx, dy);
    if (core && d < 10) { r.set(i, j, d > 8.8 ? joint : core); continue; }
    const ring = Math.floor(d / 7), a = Math.atan2(dy, dx) + Math.PI, seg = Math.floor((a * (ring * 7 + 4)) / 11 + ring * 0.5);
    const inR = d - ring * 7, n = hash(ring, seg, 9), base = pal[Math.floor(n * pal.length)];
    const segPos = (a * (ring * 7 + 4)) / 11 + ring * 0.5 - seg;
    let c = base;
    if (inR < 1 || segPos < 0.1) c = joint;
    else if (inR < 2) c = shade(base, 0.16);
    else if (inR > 6) c = shade(base, -0.1);
    r.set(i, j, c);
  }
}
/** wooden boards running across, with staggered ends and a little grain */
export function boards(r: Raster, m: Mask, bh = 6, pal = ["#b98656", "#ad7b4d", "#c39062"], seam = "#7a5233", seed = 2) {
  for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
    if (!m(i, j)) continue;
    const row = Math.floor(j / bh), y = j % bh, off = Math.floor(hash(row, 1, seed) * 64), k = i + off, plank = Math.floor(k / 64), x = k % 64;
    const base = pal[Math.floor(hash(plank, row, seed) * pal.length)];
    let c = base;
    if (y === bh - 1 || x === 0) c = seam;
    else if (y === 0) c = shade(base, 0.14);
    else if (vnoise(k / 9, row * 3 + y * 0.4, seed) > 0.72) c = shade(base, -0.08);
    r.set(i, j, c);
  }
}
/** a herringbone parquet */
export function herringbone(r: Raster, m: Mask, pal = ["#c08b57", "#b47f4e", "#ca9764"], seam = "#7d5434") {
  const L = 16, Wd = 4;
  for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
    if (!m(i, j)) continue;
    const u = i + j, v = i - j, bu = Math.floor(u / (L + Wd)), bv = Math.floor(v / Wd);
    const horiz = (bu + bv) % 2 === 0;
    const a = horiz ? i : j, b = horiz ? j : i, cell = Math.floor((a + Math.floor(b / Wd) * 8) / L), lane = Math.floor(b / Wd);
    const base = pal[Math.floor(hash(cell, lane + (horiz ? 0 : 999), 4) * pal.length)];
    let c = base;
    if (b % Wd === 0 || (a + Math.floor(b / Wd) * 8) % L === 0) c = seam;
    else if (b % Wd === 1) c = shade(base, 0.12);
    r.set(i, j, c);
  }
}
/** a diagonal chequer of two marbles with faint veins */
export function marble(r: Raster, m: Mask, s = 16, a = "#e9e2d3", b = "#b8ae9d", joint = "#9b9282") {
  for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
    if (!m(i, j)) continue;
    const u = i + j, v = i - j + 4096, cu = Math.floor(u / s), cv = Math.floor(v / s), base = (cu + cv) % 2 ? a : b;
    let c = base;
    if (u % s === 0 || v % s === 0) c = joint;
    else if (Math.abs(Math.sin(i * 0.21 + vnoise(i / 7, j / 7, cu * 31 + cv) * 5)) < 0.06) c = shade(base, -0.12);
    else if (u % s === 1) c = shade(base, 0.14);
    r.set(i, j, c);
  }
}
/** square tiles with grout */
export function tiles(r: Raster, m: Mask, s = 8, pal = ["#e7e1d4", "#ddd6c7"], grout = "#b9b0a0") {
  for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
    if (!m(i, j)) continue;
    const cx = Math.floor(i / s), cy = Math.floor(j / s), base = pal[(cx + cy) % pal.length];
    let c = base;
    if (i % s === 0 || j % s === 0) c = grout; else if (j % s === 1) c = shade(base, 0.12);
    r.set(i, j, c);
  }
}
/** a woven carpet or rug: a field with a fine weave, a patterned border and a fringe */
export function rug(r: Raster, a: number, b: number, w: number, h: number, field: string, border: string, motif: string, round = 3) {
  const inside = rr(w, h, round);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!inside(i, j)) continue;
    const e = Math.min(i, j, w - 1 - i, h - 1 - j);
    let c = field;
    if (e === 0) c = shade(border, -0.4);
    else if (e < 5) c = e === 1 || e === 4 ? shade(border, -0.15) : (i + j) % 4 < 2 ? border : shade(border, 0.2);
    else if (e === 5) c = shade(field, -0.2);
    else {
      if ((i + j) % 2 === 0) c = shade(field, 0.05);
      const cxp = Math.abs(i - w / 2), cyp = Math.abs(j - h / 2);
      if (Math.abs(cxp / (w / 2) + cyp / (h / 2) - 0.55) < 0.035) c = motif;
      if ((cxp + cyp) % 14 === 0 && e > 8) c = shade(motif, 0.15);
    }
    r.set(a + i, b + j, c);
  }
  for (let j = b + 2; j < b + h - 2; j += 2) { r.set(a - 1, j, shade(border, 0.3)); r.set(a + w, j, shade(border, 0.3)); }
}

/* ───────────── water ───────────── */
/** distance (in pixels, up to max) from each pixel inside a mask to the nearest pixel outside it */
export function distIn(w: number, h: number, m: Mask, max = 16) {
  const d = new Uint8Array(w * h);
  let edge: number[] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!m(i, j)) continue;
    d[j * w + i] = max;
    if (!m(i - 1, j) || !m(i + 1, j) || !m(i, j - 1) || !m(i, j + 1)) { d[j * w + i] = 1; edge.push(j * w + i); }
  }
  for (let k = 1; k < max && edge.length; k++) {
    const next: number[] = [];
    for (const p of edge) { const i = p % w, j = (p - i) / w; for (const q of [p - 1, p + 1, p - w, p + w]) { if (q < 0 || q >= w * h || (Math.abs((q % w) - i) > 1)) continue; if (d[q] > k + 1) { d[q] = k + 1; next.push(q); } } void j; }
    edge = next;
  }
  return d;
}
/**
 * water seen from above: a bank of earth and stone along the far (top) shore where the land drops to it,
 * a pale wet line along the near shore, shallows to deeps in dithered steps, and still reflections.
 * Returns the pixels that can sparkle.
 */
export function water(r: Raster, m: Mask, o: { bank?: number; deep?: string; seed?: number } = {}) {
  const bank = o.bank ?? 4, seed = o.seed ?? 1;
  const D = distIn(r.w, r.h, m, 20);
  const W = ["#78c0c9", "#4a9cb3", "#337f9f", "#266887", "#1d5370"];
  const glints: number[] = [];
  for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
    if (!m(i, j)) continue;
    // how far below the far shore: the first rows are the bank's face
    let up = 0; while (up <= bank && m(i, j - up - 1)) up++;
    if (up < bank) {
      const n = hash(i, j, seed), stone = vnoise(i / 3.5, (j - up) / 3, seed) > 0.58;
      let c = up === 0 ? "#6b5136" : stone ? (up === 1 ? "#a39e92" : up === bank - 1 ? "#5e5a52" : "#86827a") : up === bank - 1 ? "#3e2f22" : n > 0.6 ? "#5c4430" : "#54402c";
      if (stone && up === 1 && n > 0.3) c = "#bab6ab";
      r.set(i, j, c); continue;
    }
    const d = D[j * r.w + i] - (up < bank + 3 ? 2 : 0);
    const t = Math.min(1, Math.max(0, (d - 1) / 9));
    const k = t * 4, lo = Math.floor(k), f = k - lo;
    let c = W[Math.min(4, dith(i, j, f) ? lo + 1 : lo)];
    if (up === bank) c = "#1d4660"; // the shadow under the bank
    else if (up === bank + 1) c = mix("#1d4660", W[2], 0.5);
    if (D[j * r.w + i] === 1 && up > bank + 1) c = "#cfe8e8"; // wet edge
    // still reflections: short pale strokes
    if (up > bank + 2 && d > 3 && hash(Math.floor(i / 5), j, seed + 2) > 0.93 && (i % 5) < 3) c = shade(c, 0.32);
    r.set(i, j, c);
    if (up > bank + 2 && d > 2 && hash(i, j, seed + 3) > 0.985) glints.push(j * r.w + i);
  }
  return glints;
}
/** the near shore's lip of grass and the odd reed, drawn after water so they overlap it */
export function shoreline(r: Raster, m: Mask, seed = 4) {
  for (let j = 1; j < r.h; j++) for (let i = 0; i < r.w; i++) {
    if (!m(i, j) || m(i, j - 1)) continue;
    // land just above water (far shore) is handled by the bank; this is land just below water: the near shore
  }
  for (let j = 0; j < r.h - 1; j++) for (let i = 0; i < r.w; i++) {
    if (!m(i, j) || m(i, j + 1)) continue;
    if (hash(i, j, seed) > 0.55) r.set(i, j, "#4f8f3a");
    if (hash(i, j, seed + 1) > 0.9) { r.set(i, j - 1, "#3f7a30"); r.set(i, j - 2, "#5f9c42"); }
  }
}
