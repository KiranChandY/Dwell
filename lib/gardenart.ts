/**
 * The prayer garden's plants and water, drawn pixel by pixel (original art, docs/animation-style.md):
 * round trees built from overlapping leaf clumps with a cast shadow, an almond tree in blossom (Jeremiah 1:11),
 * olive trees, cypresses, ferns, hedges, lilies in pots (Matthew 6:28), stones, a stream with banks and a
 * stone-ringed pond. Lit from the top left; each clump outlined in a deep version of its own colour.
 */
import { hash, mk } from "./pixel";

type C2 = CanvasRenderingContext2D;
export type Pal = { edge: string; dark: string; base: string; light: string; hi: string };
export const GREEN: Pal = { edge: "#17331f", dark: "#2a5a2c", base: "#3a7a36", light: "#519a44", hi: "#78bf5c" };
export const DEEP: Pal = { edge: "#122a1a", dark: "#224b27", base: "#2f6a30", light: "#438a3c", hi: "#62aa4e" };
export const OLIVE: Pal = { edge: "#26301f", dark: "#566a42", base: "#6f8556", light: "#8ca26f", hi: "#b1c493" };
export const BLOSSOM: Pal = { edge: "#4a2f55", dark: "#9269b4", base: "#b18bd2", light: "#cdaee8", hi: "#efdcff" };

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hex = (c: number[]) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };

/** a small pixel buffer: draw into it, outline what is there, then paint it onto a canvas */
class Buf {
  c: (string | null)[];
  constructor(public w: number, public h: number) { this.c = new Array(w * h).fill(null); }
  set(x: number, y: number, col: string) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = col; }
  get(x: number, y: number) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.c[y * this.w + x]; }
  outline(col: (n: string) => string) {
    const out = this.c.slice();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const n = this.get(x + dx, y + dy); if (n) { out[y * this.w + x] = col(n); break; } }
    }
    this.c = out;
  }
  paint(x: C2, ox = 0, oy = 0) { for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const v = this.c[j * this.w + i]; if (v) { x.fillStyle = v; x.fillRect(ox + i, oy + j, 1, 1); } } }
}
/** a hard-edged shadow on the ground, offset down and to the right */
function groundShadow(x: C2, cx: number, cy: number, rx: number, ry: number, a = 0.3) {
  x.fillStyle = `rgba(16,36,20,${a})`;
  for (let j = Math.floor(cy - ry); j <= cy + ry; j++) for (let i = Math.floor(cx - rx); i <= cx + rx; i++) {
    if (((i + 0.5 - cx) / rx) ** 2 + ((j + 0.5 - cy) / ry) ** 2 <= 1) x.fillRect(i, j, 1, 1);
  }
}

type Clump = [number, number, number];
/** leaf clumps for a dome: an outer ring, an inner ring, a crown; outer ones first so the top sits in front */
function domeClumps(R: number, seed: number, squash = 0.92): Clump[] {
  const out: Clump[] = [];
  const ring = (n: number, d: number, r: number, k: number) => {
    const ring: Clump[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash(i, seed, k) * 0.5;
      const dd = d * (0.9 + hash(i, seed, k + 1) * 0.2);
      ring.push([Math.cos(a) * dd, Math.sin(a) * dd * squash, r * (0.88 + hash(i, seed, k + 2) * 0.24)]);
    }
    return ring.sort((p, q) => p[1] - q[1]);
  };
  out.push(...ring(11, R * 0.72, R * 0.32, 10), ...ring(6, R * 0.4, R * 0.36, 20), [R * -0.05, R * -0.12, R * 0.38]);
  return out;
}
function drawClumps(b: Buf, cx: number, cy: number, R: number, clumps: Clump[], pal: Pal, seed: number) {
  const tones = [pal.dark, pal.base, pal.light, pal.hi];
  for (const [ox, oy, r] of clumps) {
    const kx = cx + ox, ky = cy + oy;
    for (let y = Math.floor(ky - r - 1); y <= ky + r + 1; y++) for (let x = Math.floor(kx - r - 1); x <= kx + r + 1; x++) {
      const lx = (x + 0.5 - kx) / r, ly = (y + 0.5 - ky) / r, d = Math.hypot(lx, ly);
      if (d > 1) continue;
      const lit = -(lx * 0.6 + ly * 0.8), g = -(((x - cx) / R) * 0.45 + ((y - cy) / R) * 0.75);
      const v = lit * 0.55 + g * 0.65;
      let k = v > 0.62 ? 3 : v > 0.18 ? 2 : v > -0.3 ? 1 : 0;
      const n = hash(x, y, seed);
      if (n > 0.84 && k < 3 && v > -0.25) k++;
      else if (n > 0.8 && n <= 0.84 && k > 0 && v < 0.3) k--;
      if (n < 0.07 && k > 0) k--;
      // a dark seam under each clump, where it sits over the one behind
      if (d > 0.84 && ly > 0.05) k = 0;
      b.set(x, y, tones[k]);
    }
  }
}

/** a big round tree: clumps of leaves, a trunk and roots below, a shadow cast down and to the right */
export function roundTree(R: number, pal: Pal = GREEN, seed = 1, trunk = "#6b4426") {
  const pad = 3, w = Math.ceil(R * 2 + pad * 2 + 8), h = Math.ceil(R * 2 + pad + 16);
  const cx = pad + R, cy = pad + R;
  const c = mk(w, h), x = c.getContext("2d")!;
  groundShadow(x, cx + 5, cy + R * 0.78, R * 0.98, R * 0.42);
  const b = new Buf(w, h);
  const bark = new Set([trunk, mix(trunk, "#ffffff", 0.18), mix(trunk, "#000000", 0.3), mix(trunk, "#000000", 0.15), mix(trunk, "#000000", 0.35)]);
  // trunk, with roots at the foot
  const ty = Math.round(cy + R * 0.45), by = Math.round(cy + R + 9);
  for (let y = ty; y < by; y++) for (let i = -3; i <= 3; i++) b.set(cx + i, y, i <= -2 ? mix(trunk, "#ffffff", 0.18) : i >= 2 ? mix(trunk, "#000000", 0.3) : trunk);
  for (const [dx, len] of [[-5, 2], [4, 2], [-4, 1], [5, 1]]) for (let k = 0; k < len; k++) b.set(cx + dx, by - 1 - k, mix(trunk, "#000000", 0.15));
  b.set(cx - 1, by - 5, mix(trunk, "#000000", 0.35)); b.set(cx + 1, by - 3, mix(trunk, "#000000", 0.35));
  drawClumps(b, cx, cy, R, domeClumps(R, seed), pal, seed);
  b.outline((n) => (bark.has(n) ? mix(trunk, "#1b1020", 0.6) : pal.edge));
  b.paint(x);
  return { img: c, ox: cx, oy: by };
}

/** an olive tree: silver green, a lower crown and a twisting trunk */
export function oliveTree(R: number, seed = 1) {
  const pad = 3, w = Math.ceil(R * 2 + pad * 2 + 8), h = Math.ceil(R * 1.7 + pad + 20);
  const cx = pad + R, cy = pad + R * 0.85;
  const c = mk(w, h), x = c.getContext("2d")!;
  groundShadow(x, cx + 5, cy + R * 0.95, R * 0.9, R * 0.36);
  const b = new Buf(w, h), tr = "#5e4a36";
  const by = Math.round(cy + R + 11);
  for (let y = Math.round(cy + R * 0.2); y < by; y++) {
    const sw = Math.round(Math.sin((y - cy) / 4 + seed) * 1.5);
    for (let i = -2; i <= 2; i++) b.set(cx + i + sw, y, i === -2 ? "#7d6a52" : i === 2 ? "#42331f" : (hash(i, y, seed) > 0.8 ? "#4b3a28" : tr));
  }
  for (const dx of [-4, -3, 3, 4]) b.set(cx + dx, by - 1, "#4b3a28");
  drawClumps(b, cx, cy, R, domeClumps(R, seed, 0.78), OLIVE, seed + 3);
  b.outline(() => OLIVE.edge);
  b.paint(x);
  return { img: c, ox: cx, oy: by };
}

/** a tall cypress */
export function cypress(seed = 1) {
  const w = 22, h = 46, cx = 10, cy = 20, rx = 7, ry = 19;
  const c = mk(w, h), x = c.getContext("2d")!;
  groundShadow(x, cx + 5, 41, 9, 3.5);
  const b = new Buf(w, h);
  for (let y = 38; y < 43; y++) for (let i = -1; i <= 1; i++) b.set(cx + i, y, i < 0 ? "#86582f" : "#5e3c20");
  const tones = [DEEP.dark, DEEP.base, DEEP.light, DEEP.hi];
  for (let y = 0; y < 40; y++) for (let i = 0; i < w; i++) {
    const lx = (i + 0.5 - cx) / rx, ly = (y + 0.5 - cy) / ry;
    const taper = ly < 0 ? 1 - ly * ly * 0.15 : 1;
    if (lx * lx * taper + ly * ly > 1) continue;
    const lit = -lx * 0.8 - ly * 0.3;
    let k = lit > 0.45 ? 3 : lit > 0 ? 2 : lit > -0.45 ? 1 : 0;
    // scalloped tiers of needles
    const row = Math.floor(y / 3), m = (i + (row % 2) * 2) % 4;
    if (y % 3 === 2 && m < 2) k = Math.max(0, k - 1);
    if (y % 3 === 0 && m === 2 && k < 3) k++;
    if (hash(i, y, seed) < 0.06) k = 0;
    b.set(i, y, tones[k]);
  }
  b.outline((n) => (n.startsWith("#86") || n.startsWith("#5e3") ? "#2b1a10" : DEEP.edge));
  b.paint(x);
  return { img: c, ox: cx, oy: 42 };
}

/** a fern: fronds spreading from the middle, leaflets along each */
export function fern(seed = 1) {
  const w = 30, h = 24, cx = 15, cy = 14;
  const c = mk(w, h), x = c.getContext("2d")!;
  groundShadow(x, cx + 3, cy + 5, 11, 3.5, 0.26);
  const b = new Buf(w, h);
  const n = 9;
  const fronds: [number, number][] = [];
  for (let k = 0; k < n; k++) fronds.push([(k / n) * Math.PI * 2 + hash(k, seed, 2) * 0.4, 9 + hash(k, seed, 3) * 4]);
  fronds.sort((p, q) => Math.sin(p[0]) - Math.sin(q[0]));
  for (const [a, len] of fronds) {
    const ca = Math.cos(a), sa = Math.sin(a) * 0.62, front = Math.sin(a) > 0.2;
    for (let t = 0; t <= len; t += 0.5) {
      const fx = cx + ca * t, fy = cy + sa * t - Math.sin((t / len) * Math.PI) * 2.2;
      b.set(fx, fy, front ? GREEN.base : GREEN.dark);
      const leaf = Math.max(0, Math.round((1 - t / len) * 3));
      if (Math.round(t * 2) % 2 === 0) for (let s = 1; s <= leaf; s++) {
        const col = t / len > 0.6 ? GREEN.hi : s === 1 ? GREEN.light : GREEN.base;
        b.set(fx - sa * s, fy + ca * s * 0.6, col); b.set(fx + sa * s, fy - ca * s * 0.6, col);
      }
    }
  }
  b.set(cx, cy, GREEN.dark); b.set(cx - 1, cy, GREEN.dark);
  b.outline(() => GREEN.edge);
  b.paint(x);
  return { img: c, ox: cx, oy: cy + 4 };
}

/** a round bush, with flowers if asked */
export function bush(seed = 1, flower?: string, R = 9, pal: Pal = GREEN) {
  const w = R * 2 + 10, h = R * 2 + 8, cx = R + 3, cy = R + 3;
  const c = mk(w, h), x = c.getContext("2d")!;
  groundShadow(x, cx + 3, cy + R * 0.7, R * 1.05, R * 0.45, 0.28);
  const b = new Buf(w, h);
  const cl: Clump[] = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + hash(i, seed, 1); cl.push([Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.42, R * 0.52]); }
  cl.sort((p, q) => p[1] - q[1]); cl.push([0, -R * 0.15, R * 0.55]);
  drawClumps(b, cx, cy, R, cl, pal, seed);
  if (flower) for (let k = 0; k < Math.round(R * 1.2); k++) {
    const a = hash(k, seed, 7) * Math.PI * 2, d = Math.sqrt(hash(k, seed, 8)) * (R - 2);
    const fx = Math.round(cx + Math.cos(a) * d), fy = Math.round(cy + Math.sin(a) * d * 0.85);
    b.set(fx, fy, flower); b.set(fx + 1, fy, flower); b.set(fx, fy + 1, mix(flower, "#000000", 0.25)); b.set(fx + 1, fy + 1, flower); b.set(fx, fy, mix(flower, "#ffffff", 0.5));
  }
  b.outline(() => pal.edge);
  b.paint(x);
  return { img: c, ox: cx, oy: cy + R };
}

/** a hedge, as long as asked, two rows of clumps */
export function hedge(len: number, seed = 1) {
  const h = 26, w = len + 4;
  const c = mk(w, h), x = c.getContext("2d")!;
  x.fillStyle = "rgba(16,36,20,.3)"; x.fillRect(3, h - 6, w - 4, 4);
  const b = new Buf(w, h);
  const cl: Clump[] = [];
  for (let i = 0; i * 7 < len; i++) cl.push([4 + i * 7 + hash(i, seed, 1) * 2, 8 + hash(i, seed, 2) * 2, 6.2]);
  for (let i = 0; i * 7 < len; i++) cl.push([7 + i * 7 + hash(i, seed, 3) * 2, 14 + hash(i, seed, 4) * 1.5, 6.4]);
  // the face of the hedge, then the clumps on top
  for (let y = 12; y < h - 5; y++) for (let i = 1; i < w - 2; i++) b.set(i, y, hash(i, y, seed) > 0.85 ? DEEP.base : DEEP.dark);
  drawClumps(b, w / 2, h / 2, Math.max(w, h) / 2, cl.map(([cx, cy, r]) => [cx - w / 2, cy - h / 2, r]), DEEP, seed);
  b.outline(() => DEEP.edge);
  b.paint(x);
  return c;
}

/** white lilies in a stone pot */
export function lilies(seed = 1) {
  const w = 20, h = 30;
  const c = mk(w, h), x = c.getContext("2d")!;
  groundShadow(x, 12, 27, 8, 2.5, 0.28);
  const b = new Buf(w, h);
  // leaves: long blades
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (k / 6 - 0.5) * 2.2, len = 9 + hash(k, seed, 1) * 4;
    for (let t = 0; t < len; t += 0.5) b.set(10 + Math.cos(a) * t, 19 + Math.sin(a) * t * 0.9, t > len * 0.6 ? GREEN.light : k % 2 ? GREEN.base : GREEN.dark);
  }
  // flowers
  for (const [fx, fy] of [[6, 6], [13, 4], [10, 9], [15, 10]] as [number, number][]) {
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1]]) b.set(fx + dx, fy + dy, "#f7f4ec");
    b.set(fx, fy, "#f2c14e"); b.set(fx + 1, fy + 1, "#d9d3c4");
  }
  // the pot
  for (let y = 19; y < 28; y++) { const inset = y > 24 ? y - 24 : 0; for (let i = 4 + inset; i < 16 - inset; i++) b.set(i, y, y === 19 ? "#e9e4d8" : i < 7 ? "#d9d3c4" : i > 13 ? "#a9a294" : "#c4bdae"); }
  for (let i = 3; i < 17; i++) b.set(i, 20, i < 6 ? "#f4f1ea" : "#d2ccbe");
  b.outline((n) => (n.startsWith("#f") || n.startsWith("#e") || n.startsWith("#d") || n.startsWith("#c") || n.startsWith("#a") ? "#4f4a42" : GREEN.edge));
  b.paint(x);
  return { img: c, ox: 10, oy: 27 };
}

/** a rounded stone, lit from the top left, sometimes with moss */
export function stone(w = 12, h = 9, seed = 1, moss = false) {
  const c = mk(w + 3, h + 3), x = c.getContext("2d")!;
  x.fillStyle = "rgba(16,36,20,.28)"; x.fillRect(2, h - 1, w, 3);
  const b = new Buf(w + 2, h + 2);
  for (let y = 1; y <= h; y++) for (let i = 1; i <= w; i++) {
    const lx = (i - 0.5 - w / 2) / (w / 2), ly = (y - 0.5 - h / 2) / (h / 2);
    if (lx * lx + ly * ly > 1 + hash(i, y, seed) * 0.12) continue;
    const lit = -lx * 0.6 - ly * 0.8;
    let col = lit > 0.5 ? "#d4d6da" : lit > 0 ? "#b2b6bd" : lit > -0.5 ? "#9298a2" : "#767c87";
    if (moss && ly < -0.2 && hash(i, y, seed + 9) > 0.5) col = lit > 0.3 ? "#7fae55" : "#5f8f42";
    b.set(i, y, col);
  }
  b.outline(() => "#3a3d48");
  b.paint(x);
  return c;
}

/** a pond with a ring of stones, lily pads, dark deep water */
export function stonePond(w: number, h: number, seed = 3) {
  const c = mk(w, h), x = c.getContext("2d")!;
  const cx = w / 2, cy = h / 2, rx = w / 2 - 6, ry = h / 2 - 6;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const d = Math.hypot((i + 0.5 - cx) / rx, (j + 0.5 - cy) / ry);
    if (d > 1.02) continue;
    const depth = d < 0.55 ? "#1f4b63" : d < 0.8 ? "#28607c" : "#336f8c";
    let col = depth;
    if (j < cy && d > 0.84) col = "#173a4d"; // the shadow under the near-top stones
    if (hash(i, j, seed) > 0.985) col = "#6fa9c8";
    x.fillStyle = col; x.fillRect(i, j, 1, 1);
  }
  // lily pads
  for (let k = 0; k < 5; k++) {
    const a = hash(k, seed, 4) * Math.PI * 2, d = 0.35 + hash(k, seed, 5) * 0.4;
    const lx = Math.round(cx + Math.cos(a) * rx * d), ly = Math.round(cy + Math.sin(a) * ry * d);
    x.fillStyle = "#2f6a30"; x.fillRect(lx - 2, ly - 1, 5, 3); x.fillRect(lx - 1, ly - 2, 3, 5);
    x.fillStyle = "#519a44"; x.fillRect(lx - 1, ly - 1, 3, 2); x.fillStyle = "#1f4b63"; x.fillRect(lx, ly, 1, 1);
    if (k % 2 === 0) { x.fillStyle = "#f4a6c0"; x.fillRect(lx + 1, ly - 2, 2, 2); x.fillStyle = "#ffd6e2"; x.fillRect(lx + 1, ly - 2, 1, 1); }
  }
  // the ring of stones, back ones first
  const n = Math.round((rx + ry) * 0.62);
  const ring: [number, number, number][] = [];
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; ring.push([cx + Math.cos(a) * (rx + 1.5), cy + Math.sin(a) * (ry + 1.5), k]); }
  ring.sort((p, q) => p[1] - q[1]);
  for (const [sx, sy, k] of ring) {
    const sw = 9 + Math.round(hash(k, seed, 6) * 3), sh = 7 + Math.round(hash(k, seed, 7) * 2);
    x.drawImage(stone(sw, sh, k + seed, hash(k, seed, 8) > 0.75), Math.round(sx - sw / 2 - 1), Math.round(sy - sh / 2 - 1));
  }
  return c;
}

/** grass: deep greens in soft patches, small tufts, a few tiny flowers */
export function lawn(x: C2, a: number, b: number, w: number, h: number, vnoise: (x: number, y: number, s: number) => number) {
  const pal = ["#5a9a3a", "#64a542", "#518f35", "#76b54d", "#44802e"];
  for (let j = b; j < b + h; j++) for (let i = a; i < a + w; i++) {
    const m = vnoise(i / 14, j / 14, 2), n = hash(i, j, 1);
    let c = m > 0.66 ? pal[1] : m < 0.32 ? pal[2] : pal[0];
    if (n > 0.992) c = pal[3]; else if (n < 0.01) c = pal[4];
    x.fillStyle = c; x.fillRect(i, j, 1, 1);
  }
  // tufts: little v shapes
  for (let k = 0; k < (w * h) / 90; k++) {
    const tx = a + Math.floor(hash(k, 1, 11) * w), ty = b + Math.floor(hash(k, 2, 11) * h);
    x.fillStyle = "#3f7a2a"; x.fillRect(tx, ty, 1, 1); x.fillRect(tx + 2, ty, 1, 1); x.fillRect(tx + 1, ty + 1, 1, 1);
    x.fillStyle = "#79b852"; x.fillRect(tx + 1, ty - 1, 1, 1);
  }
  // tiny flowers
  const fl = ["#f7f4ec", "#f2d14b", "#f4a6c0"];
  for (let k = 0; k < (w * h) / 2600; k++) {
    const tx = a + Math.floor(hash(k, 5, 13) * w), ty = b + Math.floor(hash(k, 6, 13) * h);
    x.fillStyle = fl[k % 3]; x.fillRect(tx, ty, 2, 1); x.fillRect(tx, ty + 1, 1, 1);
  }
}

/** flagstones: uneven stones with dark joints */
export function flagstones(x: C2, inside: (i: number, j: number) => boolean, a: number, b: number, w: number, h: number) {
  const CW = 10, CH = 8;
  const pt = (gx: number, gy: number) => [gx * CW + 2 + hash(gx, gy, 31) * (CW - 4), gy * CH + 2 + hash(gx, gy, 32) * (CH - 4)];
  const tones = ["#cfc4ad", "#c3b79f", "#d8cdb6", "#bcb099"];
  for (let j = b; j < b + h; j++) for (let i = a; i < a + w; i++) {
    if (!inside(i, j)) continue;
    const gx = Math.floor(i / CW), gy = Math.floor(j / CH);
    let d1 = 1e9, d2 = 1e9, best = [0, 0];
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const [px, py] = pt(gx + ox, gy + oy), d = Math.hypot(i + 0.5 - px, j + 0.5 - py);
      if (d < d1) { d2 = d1; d1 = d; best = [gx + ox, gy + oy]; } else if (d < d2) d2 = d;
    }
    let col = tones[Math.floor(hash(best[0], best[1], 33) * tones.length)];
    if (d2 - d1 < 1.1) col = "#8a7f6c";
    else if (d2 - d1 < 2 && j < pt(best[0], best[1])[1]) col = mix(col, "#ffffff", 0.18);
    x.fillStyle = col; x.fillRect(i, j, 1, 1);
  }
}

/** a stream down the map: earthy banks, darker water at the edges, ripples, stones in the water */
export function stream(x: C2, H: number, center: (j: number) => number, half = 8) {
  for (let j = 0; j < H; j++) {
    const c0 = center(j);
    for (let i = Math.floor(c0 - half - 3); i <= c0 + half + 3; i++) {
      const d = Math.abs(i + 0.5 - c0);
      let col: string | null = null;
      if (d > half + 2) col = hash(i, j, 41) > 0.5 ? "#4a7a2e" : "#3f6c28";
      else if (d > half + 1) col = "#2c4220";
      else if (d > half) col = "#5a4a32";
      else if (d > half - 1.5) col = "#2f5a92";
      else col = "#3e72b4";
      if (d <= half - 1.5) {
        const r = (j + Math.floor((i - c0) * 0.7) * 3) % 9;
        if (r === 0 && hash(i, j, 42) > 0.3) col = "#5f95d4";
        if (hash(i, j, 43) > 0.993) col = "#cfe6ff";
      }
      if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); }
    }
  }
  // stones in and along the water
  let j = 8;
  for (let k = 0; j < H - 10; k++) {
    const sw = 7 + Math.round(hash(k, 2, 44) * 8), sh = 6 + Math.round(hash(k, 3, 44) * 4);
    const off = (hash(k, 1, 45) - 0.5) * (half * 1.6);
    x.drawImage(stone(sw, sh, k + 50, hash(k, 4, 44) > 0.6), Math.round(center(j) + off - sw / 2), j);
    if (hash(k, 5, 44) > 0.6) { const s2 = 5 + Math.round(hash(k, 6, 44) * 3); x.drawImage(stone(s2, s2 - 1, k + 80), Math.round(center(j) + off + sw / 2 - 1), j + sh - 3); }
    j += 26 + Math.round(hash(k, 7, 44) * 40);
  }
}
