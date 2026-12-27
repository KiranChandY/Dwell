/**
 * People's characters, built from the twelve reference characters the app's designer drew (lib/avatarParts.ts).
 * See docs/avatars.md for the whole system.
 *
 * A character is a Look: a small set of numbers (each one an index into a list below), saved as JSON on the
 * person's profile. Nothing is stored as an image; every frame is put together from the Look on demand and cached.
 *
 * Each part is a traced piece of one drawing: the hair (with the face shape that hair frames), the top, the bottoms
 * and shoes, the headwear. A part keeps its drawing's pixels and shading; a new colour replaces its
 * main colour and keeps the light and dark around it. The parts are joined at the waist and the neck. The eyes,
 * brows, cheeks and mouth are drawn the same way on every face, so expressions and blinking work; glasses, beards,
 * freckles, earrings and the cross are drawn on in the same style.
 *
 * Frames are FW x FH (44 x 54) pixels with a transparent background, feet on row FOOT.
 */
import { SRC, BALD, type Spr, type Src } from "./avatarParts";

/* ───────────── the parts ───────────── */
export type Look = {
  v: 3;
  sk: number;  // skin
  h: number;   // hair (and the face shape it frames)
  hc: number;  // hair colour
  ey: number;  // eye style (one style for now)
  ec: number;  // eye colour
  fx: number;  // usual face
  br: number;  // beard
  fr: number;  // freckles
  t: number;   // top
  tc: number;  // top colour
  t2: number;  // second colour: the shirt under a jacket, the sleeves, the dress
  b: number;   // bottoms
  pc: number;  // bottoms colour
  s: number;   // shoes (one style: they come with the bottoms)
  sc: number;  // shoes colour
  hat: number; // headwear
  hk: number;  // headwear colour
  g: number;   // glasses
  n: number;   // necklace
  e: number;   // earrings
  bk: number;  // bag (none for now)
  bb: number;  // carries a Bible
  w: number;   // kept for older looks; always 0
};
export const SKINS: [string, string][] = [
  ["#fcd6b6", "#e9b791"], ["#fac398", "#e3a678"], ["#fabf8b", "#e2a16c"], ["#f8b278", "#dc955b"], ["#e79858", "#c87c40"],
  ["#c98049", "#a86635"], ["#b4683d", "#94522e"], ["#8a4f2c", "#713f22"], ["#5e3520", "#4a2817"],
];
/** each hair is one of the drawings' hair, with the face it frames; -1 is no hair */
const HAIR_SRC = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, -1];
export const HAIR_STYLES = ["Curly", "Long waves", "Coily", "Soft waves", "Messy", "Puffs", "Tousled", "Long straight", "Short curls", "Curly bun", "Bald"] as const;
export const HAIR_COLORS = ["#2e2730", "#392a2c", "#433d44", "#4d4148", "#7c4a35", "#9f5b37", "#d37135", "#face81", "#c4bcbe", "#e58fb1", "#3a3f6e"];
export const EYES = ["Round"] as const;
export const EYE_COLORS = ["#17121a", "#4a3326", "#2f5f9e", "#3d7a46", "#7a5a2a"];
export const FACES = ["Smile", "Grin", "Calm", "Joy"] as const;
export const BEARDS = ["None", "Stubble", "Beard", "Mustache", "Goatee"] as const;
export const FRECKLES = ["None", "Freckles"] as const;
/** each top is one of the drawings' tops */
export const TOPS = ["Cardigan", "Striped sweater", "Hoodie", "T-shirt", "Jacket", "Open cardigan", "Zip hoodie", "Long cardigan", "Yellow hoodie", "Sweater vest", "Denim and dress", "Varsity vest"] as const;
export const TOP_COLORS = ["#f8e0bc", "#f8f0e5", "#475f35", "#65834d", "#758850", "#4e73b7", "#678fac", "#dddef2", "#c896d9", "#dea8b6", "#d56143", "#8f3754", "#703b2f", "#f9c041", "#2f3a4c", "#3f3842"];
/** each pair of bottoms (and its shoes) is one of the drawings' */
const BOTTOM_SRC = [0, 1, 2, 4, 5, 7, 8, 9, 10, 11];
export const BOTTOMS = ["Trousers", "Jeans", "Khakis", "Dark jeans", "Skirt", "Long skirt", "Rolled jeans", "Slacks", "Dress", "Joggers"] as const;
export const PANT_COLORS = ["#3a4361", "#383e54", "#464666", "#4b5482", "#585691", "#446d95", "#467da2", "#dfaa68", "#4d4953", "#3f3842", "#854e8e", "#fbebd1", "#7a3c3c"];
export const SHOES = ["Shoes"] as const;
export const SHOE_COLORS = ["#4f3335", "#593835", "#673d30", "#6f4934", "#7f422c", "#8f512e", "#975232", "#ece1e0", "#2d2624", "#b23b30"];
const HAT_SRC = [-1, 8, 11, 3, 5, 7];
export const HATS = ["None", "Beanie", "Cap backwards", "Headband", "Wide headband", "Hijab"] as const;
export const HAT_COLORS = ["#fae5c2", "#453d45", "#91638b", "#ee9f36", "#b276ba", "#3f7fd6", "#c94a3a", "#2a9d8f"];
export const GLASSES = ["None", "Square", "Round"] as const;
export const NECKLACES = ["None", "Cross"] as const;
export const EARRINGS = ["None", "Studs", "Hoops"] as const;
export const BAGS = ["None"] as const;
export const BIBLES = ["None", "Bible"] as const;

/** how many choices each part has */
export const LIMITS: Record<Exclude<keyof Look, "v">, number> = {
  sk: SKINS.length, h: HAIR_STYLES.length, hc: HAIR_COLORS.length, ey: EYES.length, ec: EYE_COLORS.length, fx: FACES.length,
  br: BEARDS.length, fr: FRECKLES.length, t: TOPS.length, tc: TOP_COLORS.length, t2: TOP_COLORS.length, b: BOTTOMS.length,
  pc: PANT_COLORS.length, s: SHOES.length, sc: SHOE_COLORS.length, hat: HATS.length, hk: HAT_COLORS.length, g: GLASSES.length,
  n: NECKLACES.length, e: EARRINGS.length, bk: BAGS.length, bb: BIBLES.length, w: 1,
};
import { ART, POSES, LOOKS, type Art } from "./avatarArt";
const KEYS = Object.keys(LIMITS) as (keyof typeof LIMITS)[];
export const BLANK: Look = { v: 3, sk: 2, h: 1, hc: 3, ey: 0, ec: 0, fx: 0, br: 0, fr: 0, t: 1, tc: 0, t2: 1, b: 1, pc: 5, s: 0, sc: 6, hat: 0, hk: 0, g: 0, n: 0, e: 0, bk: 0, bb: 0, w: 0 };

const ok = (n: unknown, max: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < max;
const near = (hex: string, list: string[]) => {
  const c = rgb(hex); let best = 0, bd = Infinity;
  list.forEach((h, i) => { const d = rgb(h).reduce((s, v, j) => s + (v - c[j]) ** 2, 0); if (d < bd) { bd = d; best = i; } });
  return best;
};
// the second version's lists, to carry old looks over
const V2 = {
  skins: ["#fbdcc6", "#f1c6a0", "#dba67a", "#b67d53", "#8c5a3b", "#5f3b28", "#ffd9b8", "#c98f62"],
  hair: ["#2e2220", "#5b3a26", "#8e5a30", "#e2b75c", "#c0522f", "#dcd6cc", "#3a3f6e", "#e58fb1", "#16141a", "#a9a7ad", "#f2d98c"],
  tops: ["#3f7fd6", "#d3503e", "#4c9a5c", "#e7b844", "#7b5cc0", "#efe8da", "#2f3a4c", "#e07ca6", "#2a9d8f", "#a8582e", "#f2e3c6", "#7a2e3a", "#5d7f3a", "#b8c7d9"],
  pants: ["#344264", "#5e4834", "#3b3b40", "#7d8a5a", "#9aa6bc", "#7a3c3c", "#4a6fa5", "#c8b48c", "#6b4f8f"],
  shoes: ["#2d2624", "#80522d", "#ece7de", "#b23b30", "#3a5fa8", "#c9a36a"],
  hats: ["#efe3c8", "#2a2a30", "#c94a3a", "#8a62c9", "#e7b844", "#3f7fd6", "#2a9d8f", "#e07ca6", "#6b4a35"],
};
/** a look from anywhere (the database, an older version of characters, nothing) that is always safe to draw */
export function cleanLook(v: unknown): Look | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (o.v === 3) {
    const out = { ...BLANK };
    for (const k of KEYS) if (ok(o[k], LIMITS[k])) out[k] = o[k] as number;
    return out;
  }
  if (o.v !== 2) return null;
  // the second version: same keys, other lists
  const n = (k: string, max: number) => (ok(o[k], max) ? (o[k] as number) : 0);
  const pickC = (k: string, from: string[], to: string[]) => near(from[n(k, from.length)], to);
  return {
    ...BLANK,
    sk: pickC("sk", V2.skins, SKINS.map((s) => s[0])), hc: pickC("hc", V2.hair, HAIR_COLORS),
    h: [4, 4, 0, 2, 5, 1, 3, 3, 9, 1, 2, 10][n("h", 12)], ec: n("ec", EYE_COLORS.length), fx: n("fx", 4), br: n("br", 5), fr: n("fr", 2),
    t: [3, 2, 1, 0, 4, 10, 10, 9, 11][n("t", 9)], tc: pickC("tc", V2.tops, TOP_COLORS), t2: pickC("t2", V2.tops, TOP_COLORS),
    b: [1, 0, 2, 4, 5][n("b", 5)], pc: pickC("pc", V2.pants, PANT_COLORS), sc: pickC("sc", V2.shoes, SHOE_COLORS),
    hat: [0, 1, 2, 2, 3, 0, 5][n("hat", 7)], hk: pickC("hk", V2.hats, HAT_COLORS),
    g: n("g", 3), n: n("n", 2), e: n("e", 3), bb: n("bb", 2),
  };
}
const NATURAL_HAIR = [0, 1, 2, 3, 4, 5, 6, 7, 8];
export function randomLook(seed = Math.random()): Look {
  let s = Math.floor(seed * 2 ** 31) || 7;
  const r = (n: number) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; };
  const pick = <T,>(a: readonly T[]) => a[r(a.length)];
  return {
    v: 3, sk: r(SKINS.length), h: r(HAIR_STYLES.length), hc: pick(NATURAL_HAIR), ey: 0, ec: r(2), fx: r(3),
    br: r(4) === 0 ? 1 + r(BEARDS.length - 1) : 0, fr: r(6) === 0 ? 1 : 0, t: r(TOPS.length), tc: r(TOP_COLORS.length), t2: r(TOP_COLORS.length),
    b: r(BOTTOMS.length), pc: r(PANT_COLORS.length), s: 0, sc: r(SHOE_COLORS.length),
    hat: r(4) === 0 ? 1 + r(4) : 0, hk: r(HAT_COLORS.length), g: r(4) === 0 ? 1 + r(2) : 0, n: r(3) === 0 ? 1 : 0, e: r(5) === 0 ? 1 + r(2) : 0,
    bk: 0, bb: r(7) === 0 ? 1 : 0, w: 0,
  };
}
/** a stable look for someone who has not made one yet, from their id */
export function lookFor(id: string): Look { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return randomLook((Math.abs(h) % 100000) / 100000 + 0.0001); }

/* ───────────── colour ───────────── */
function rgb(hex: string) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
const toHex = (c: number[]) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
export const shade = (hex: string, k: number) => toHex(rgb(hex).map((v) => v * k));
const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
const lum = (c: number[]) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
const INK = "#17121a";
const RECOL = new Map<string, string>();
/** a pixel `hex` of a part whose main colour is `base`, in a part whose main colour is now `to`: same light and dark */
function recolor(hex: string, base: string, to: string) {
  if (base === to) return hex;
  const key = hex + base + to; const hit = RECOL.get(key); if (hit) return hit;
  const p = rgb(hex), b = rgb(base), t = rgb(to);
  const r = lum(p) / Math.max(1, lum(b));
  let out: number[];
  if (r <= 1) out = t.map((v) => v * r);
  else { const k = Math.min(1, (r - 1) / Math.max(0.05, 255 / Math.max(1, lum(b)) - 1)); out = t.map((v) => v + (255 - v) * k * 0.85); }
  const res = toHex(out); RECOL.set(key, res); return res;
}

/* ───────────── the frame ───────────── */
export const FW = 44, FH = 54, FOOT = 51; // pixels; feet on row FOOT
export const AW = FW, AH = FH;
export const RES = 1;
export type Dir = 0 | 1 | 2 | 3; // down (facing you), up (back), left, right
const CX = 22; // the body's middle column

class Grid {
  c: (string | null)[] = new Array(FW * FH).fill(null);
  set(x: number, y: number, col: string | null) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < FW && y < FH) this.c[y * FW + x] = col; }
  at(x: number, y: number) { return x >= 0 && y >= 0 && x < FW && y < FH ? this.c[y * FW + x] : null; }
}
type Px = { x: number; y: number; ci: number };
const DEC = new WeakMap<Spr, Px[]>();
const ALPHA = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+/";
function pixels(s: Spr): Px[] {
  let out = DEC.get(s); if (out) return out;
  out = [];
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const ch = s.px[j * s.w + i]; if (ch !== " ") out.push({ x: s.x + i, y: s.y + j, ci: ALPHA.indexOf(ch) }); }
  DEC.set(s, out); return out;
}
/** the colour of each palette entry, with each group's main colour replaced */
function palette(s: Spr, to: Record<string, string | undefined>) {
  return s.pal.map((hex, i) => { const g = s.grp[i]; if (g === "#") return INK; const t = to[g], b = s.base[g]; return t && b ? recolor(hex, b, t) : hex; });
}
type Opt = { dx: number; dy: number; keep?: (p: Px) => boolean; move?: (p: Px) => [number, number] | null; col?: (p: Px, c: string, g: string) => string | null };
function stamp(g: Grid, s: Spr | undefined, pal: string[], o: Opt) {
  if (!s) return;
  for (const p of pixels(s)) {
    if (o.keep && !o.keep(p)) continue;
    let x = p.x + o.dx, y = p.y + o.dy;
    if (o.move) { const m = o.move(p); if (!m) continue; [x, y] = m; }
    const c = o.col ? o.col(p, pal[p.ci], s.grp[p.ci]) : pal[p.ci];
    if (c) g.set(x, y, c);
  }
}

/* ───────────── animation ───────────── */
export const ACTS = ["idle", "walk", "wave", "read", "pray", "worship", "talk", "clap"] as const;
export type Act = (typeof ACTS)[number];
/** frames in each animation and how long each frame shows, in ms */
export const TIMING: Record<Act, [number, number]> = {
  idle: [4, 520], walk: [4, 140], wave: [4, 170], read: [4, 600], pray: [4, 700], worship: [4, 260], talk: [4, 150], clap: [4, 140],
};
/** the ones you can do on purpose in a room, in order (keys 1 to 5) */
export const EMOTES: { act: Act; label: string }[] = [
  { act: "wave", label: "Wave" }, { act: "pray", label: "Pray" }, { act: "worship", label: "Worship" }, { act: "read", label: "Read" }, { act: "clap", label: "Clap" },
];
const FACING_YOU: Act[] = ["wave", "read", "pray", "worship", "clap"];
type Face = "smile" | "grin" | "calm" | "joy" | "closed" | "open";
const FACE_OF: Face[] = ["smile", "grin", "calm", "joy"];

/** a filled limb from (x0, y0) to (x1, y1), r wide each side */
const limb = (x0: number, y0: number, x1: number, y1: number, r: number) => (a: number, b: number) => {
  const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((a - x0) * dx + (b - y0) * dy) / (dx * dx + dy * dy || 1)));
  return (a - x0 - t * dx) ** 2 + (b - y0 - t * dy) ** 2 <= r * r;
};
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const along = (x0: number, y0: number, x1: number, y1: number) => (a: number, b: number) => { const dx = x1 - x0, dy = y1 - y0; return ((a - x0) * dx + (b - y0) * dy) / (dx * dx + dy * dy || 1); };
/** fill a shape with a colour and give it its own outline over what is under it */
function fillLined(g: Grid, m: (a: number, b: number) => boolean, col: (a: number, b: number) => string, box: [number, number, number, number]) {
  const [x0, y0, x1, y1] = box, inside = new Set<number>();
  for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) if (m(a, b)) inside.add(b * FW + a);
  for (const i of inside) {
    const a = i % FW, b = (i - a) / FW;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !inside.has((b + dy) * FW + a + dx));
    g.set(a, b, edge ? INK : col(a, b));
  }
}

/* ───────────── drawing one frame ───────────── */
type Head = { src: Src | null; dx: number; dy: number; ax: number; ay: number; neck: number };
function draw(l: Look, dir: Dir, act: Act, f: number, sit: boolean): Grid {
  const g = new Grid();
  const front = dir === 0, back = dir === 1, side = !front && !back; // side is drawn facing right
  const chair = false;
  const step = act === "walk" && !sit && !chair ? [0, -1, 0, 1][f] : 0;
  const breathe = (act === "idle" || act === "pray" || act === "read") && f === 1 ? 1 : 0;
  const drop = sit && !chair ? 4 : 0; // sitting: the body comes down, the legs fold
  const up = breathe - (step !== 0 ? 1 : 0) + drop; // how far the upper body moves down

  const sk = SKINS[l.sk][0];
  const hairC = HAIR_COLORS[l.hc], tc = TOP_COLORS[l.tc], t2 = TOP_COLORS[l.t2];
  const hijab = l.hat === 5;
  const hairSrc = HAIR_SRC[l.h] ?? -1;
  const T = SRC[l.t] ?? SRC[0];
  const B = chair ? SRC[3] : SRC[BOTTOM_SRC[l.b] ?? 0];
  const hatSrc = HAT_SRC[l.hat] ?? -1;
  const Hs = hijab ? SRC[7] : hairSrc >= 0 ? SRC[hairSrc] : null; // whose face shape

  // where each part goes: the bottoms' feet on FOOT, the top's waist on the bottoms' waist, the head on the neck
  const bdx = Math.round(CX - B.ax), bdy = FOOT - B.foot;
  const W = B.waist + bdy;
  const tdx = Math.round(CX - T.ax), tdy = W - T.waist + up;
  const N = T.neck + tdy;
  const head: Head = Hs
    ? { src: Hs, dx: Math.round(CX - Hs.ax), dy: N - Hs.neck, ax: 0, ay: 0, neck: Hs.neck }
    : { src: null, dx: CX - 11, dy: N - 17, ax: 0, ay: 0, neck: 17 };
  head.ax = (Hs ? Hs.ax : 11) + head.dx; head.ay = Math.round((Hs ? Hs.ay : 11) + head.dy);
  const fdx = side ? 2 : 0; // the face turns a little toward where they walk

  // the face: an act can change it
  let face: Face = FACE_OF[l.fx] ?? "smile";
  if ((act === "idle" || act === "read") && f === 3) face = "closed";
  if (act === "pray") face = "closed";
  if (act === "worship" || act === "clap") face = "joy";
  if (act === "talk" && f % 2 === 1) face = "open";
  if (act === "wave" && face === "calm") face = "smile";

  /* arms for the acts that face you: the drawn arms come off and new ones go on */
  type Arm = { to: [number, number]; hand: number } | null;
  let armL: Arm = null, armR: Arm = null;
  if (front) {
    const sx = (x: number) => CX + x, sy = (y: number) => N + y;
    if (act === "wave") { const d = f % 2; armR = { to: [sx(14 + d), sy(-8)], hand: 1.9 }; }
    if (act === "worship") { const d = [0, 1, 0, -1][f]; armL = { to: [sx(-15 + d), sy(-13)], hand: 1.9 }; armR = { to: [sx(15 + d), sy(-13)], hand: 1.9 }; }
    if (act === "pray") { armL = { to: [sx(-2), sy(6)], hand: 0 }; armR = { to: [sx(1), sy(6)], hand: 0 }; }
    if (act === "read") { armL = { to: [sx(-6), sy(8)], hand: 1.4 }; armR = { to: [sx(5), sy(8)], hand: 1.4 }; }
    if (act === "clap") { const tog = f % 2 === 0; armL = { to: [sx(tog ? -2 : -5), sy(6)], hand: tog ? 0 : 1.6 }; armR = { to: [sx(tog ? 1 : 4), sy(6)], hand: tog ? 0 : 1.6 }; }
  }
  const cutL = armL && T.armL !== null ? T.armL : null, cutR = armR && T.armR !== null ? T.armR : null;
  const offArm = (p: Px) => p.y >= T.neck + 1 && ((cutL !== null && p.x <= cutL) || (cutR !== null && p.x >= cutR));

  /* ── the palettes ── */
  const hairPal = Hs?.hair ? palette(Hs.hair, { H: hairC }) : [];
  const topTo: Record<string, string> = back ? { T: tc, U: tc, X: tc, K: sk } : { T: tc, U: t2, K: sk };
  const topPal = palette(T.top, topTo);
  if (back) T.top.grp.split("").forEach((gr, i) => { if ((gr === "U" || gr === "X") && T.top.base.T) topPal[i] = recolor(T.top.pal[i], T.top.base[gr] ?? T.top.base.T, tc); });
  const botPal = palette(B.bottom, { P: PANT_COLORS[l.pc], S: SHOE_COLORS[l.sc], K: sk });
  const hatS = hatSrc >= 0 ? SRC[hatSrc].hat : undefined;
  const hatPal = hatS ? palette(hatS, { A: HAT_COLORS[l.hk] }) : [];

  const lift = (x: number) => (step === -1 && x < CX) || (step === 1 && x >= CX) ? 1 : 0;

  /* ───── seen from behind or from the side: drawn from the same parts, the front details left off ───── */
  if (!front) {
    const id = (x: number, y: number) => y * FW + x;
    const hairTones = { dk: shade(hairC, 0.74), md: hairC, lt: mix(hairC, "#ffffff", 0.16) };
    const hatC = HAT_COLORS[l.hk];
    const hairTex = (x: number, y: number) => {
      const v = hash(Math.floor((x + (Math.floor(y / 2) % 2)) / 2), Math.floor(y / 2));
      return v < 0.22 ? hairTones.dk : v > 0.86 ? hairTones.lt : hairTones.md;
    };
    const clothTex = (x: number, y: number) => ((x * 2 + y) % 9 === 0 ? shade(hatC, 0.86) : hatC);
    const longHair = !!Hs?.hair && !hijab && pixels(Hs.hair).some((p) => p.y >= Hs.neck + 2);
    const sleeve = sleeveOf(T, l, sk, tc, t2);
    const s = side ? step : 0;

    /* ── from the side (facing right): a drawn profile head, hair grown round it, a body and legs from the parts' colours ── */
    if (side) {
      const AX = Math.round(head.ax), AY = head.ay;
      const X = (x: number) => AX + x - 11, Y = (y: number) => AY + y - 11; // the profile's own grid, the eye row at 11
      const tx = (x: number) => x - AX + 11, ty = (y: number) => y - AY + 11;
      const sample = (spr: Spr, pal: string[], sx: number, sy: number) => {
        for (const d of [0, 1, -1, 2, -2]) { const p = pixels(spr).find((q) => q.x === sx + d && q.y === sy); if (p && spr.grp[p.ci] !== "#") return pal[p.ci]; }
        return null;
      };

      /* legs and bottoms */
      const bx = Math.round(B.ax), legX = bx - 3;
      const skirt = [5, 7, 10].includes(BOTTOM_SRC[l.b] ?? 0);
      const legRows: { y: number; c: string; shoe: boolean }[] = [];
      const bandRows: { y: number; c: string }[] = [];
      for (let r = B.waist; r <= B.foot; r++) {
        const mid = pixels(B.bottom).find((q) => q.x === bx && q.y === r);
        const joined = mid && B.bottom.grp[mid.ci] !== "#" && r < B.foot - 1;
        const leg = sample(B.bottom, botPal, legX, r);
        const gr = (pixels(B.bottom).find((q) => q.x === legX && q.y === r) ?? { ci: -1 }).ci;
        if (joined && (skirt || r < B.waist + 3)) bandRows.push({ y: r + bdy, c: botPal[mid!.ci] });
        else if (leg) legRows.push({ y: r + bdy, c: leg, shoe: gr >= 0 && B.bottom.grp[gr] === "S" });
      }
      if (!legRows.length) legRows.push({ y: FOOT, c: PANT_COLORS[l.pc], shoe: true });
      const colAt = (y: number) => { let best = legRows[0]; for (const r of legRows) if (r.y <= y) best = r; return best; };
      const shoeTop = Math.min(...legRows.filter((r) => r.shoe).map((r) => r.y), FOOT - 1);
      const far = (c: string) => shade(c, 0.84);
      if (!drop) {
        const leg = (x0: number, dark: boolean) => {
          const y0 = W + bandRows.length + 1; // the legs start where the band (drawn from the waist) ends
          fillLined(g, (p, q) => q >= y0 - 1 && q <= FOOT && ((p >= x0 && p <= x0 + 4) || (q >= shoeTop && p >= x0 && p <= x0 + 6 && !(q === shoeTop && p === x0 + 6))),
            (p, q) => { const c = colAt(q).c; return dark ? far(c) : c; }, [x0 - 1, y0 - 2, x0 + 8, FOOT + 1]);
        };
        leg(CX - 3 - 2 * s, true);
        leg(CX - 3 + 2 * s, false);
      } else {
        const thigh = legRows[0].c, shin = colAt(FOOT - 4).c, shoe = colAt(FOOT).c, y0 = W + drop + 1;
        fillLined(g, (p, q) => (q >= y0 && q <= y0 + 3 && p >= CX - 4 && p <= CX + 6) || (q > y0 + 3 && q <= FOOT && p >= CX + 2 && p <= CX + 6) || (q >= FOOT - 1 && p >= CX + 2 && p <= CX + 8),
          (p, q) => (q >= FOOT - 1 ? shoe : q > y0 + 3 ? shin : thigh), [CX - 5, y0 - 1, CX + 9, FOOT + 1]);
      }
      if (bandRows.length) {
        const b0 = bandRows[0].y;
        fillLined(g, (p, q) => { const r = bandRows.find((k) => k.y - b0 + W + drop === q); if (!r) return false; const w = skirt ? 5 + Math.floor((q - W - drop) * 0.4) : 5; return p >= CX - w && p <= CX + w - 1; },
          (_p, q) => bandRows.find((k) => k.y - b0 + W + drop === q)?.c ?? PANT_COLORS[l.pc], [CX - 12, W + drop - 1, CX + 12, FOOT]);
      }

      /* the body: the top's own colours row by row, taken from its side, away from the front's details */
      const sx = (T.armL ?? Math.round(T.ax) - 7) + 2;
      let hemSrc = T.neck;
      for (const p of pixels(T.top)) if (Math.abs(p.x - sx) <= 1 && T.top.grp[p.ci] !== "#") hemSrc = Math.max(hemSrc, p.y);
      const hem = Math.max(hemSrc + tdy, W + drop + 1);
      const rowCol = new Map<number, string>(), shirtCol = new Map<number, string>();
      for (let r = T.neck; r <= hemSrc; r++) {
        rowCol.set(r + tdy, sample(T.top, topPal, sx, r) ?? tc);
        const sh = sample(T.top, topPal, Math.round(T.ax), r); if (sh) shirtCol.set(r + tdy, sh);
      }
      const rc = (y: number) => rowCol.get(y) ?? rowCol.get(hemSrc + tdy) ?? tc;
      const OPEN = [0, 4, 5, 7, 10, 11], HOOD = [2, 6, 8];
      const handY = (T.handL ? T.handL[1] : T.waist) + tdy;
      const arm = (d: number, dark: boolean) => {
        const x0 = CX - 1, y0 = N + 3, x1 = CX - 1 + d, y1 = handY, k = along(x0, y0, x1, y1), m = limb(x0, y0, x1, y1, 2);
        const c = dark ? shade(sleeve.col, 0.84) : sleeve.col, hs = dark ? shade(sk, 0.88) : sk;
        fillLined(g, (p, q) => m(p, q) || (p - x1) ** 2 + (q - y1) ** 2 <= 2.6, (p, q) => (k(p, q) <= sleeve.len ? c : hs), [x0 - 8, y0 - 3, x0 + 8, y1 + 3]);
      };
      if (!drop) arm(2 * s, true);
      if (HOOD.includes(l.t)) fillLined(g, (p, q) => ((p - (CX - 5)) / 3.4) ** 2 + ((q - N - 1) / 3.4) ** 2 <= 1, (_p, q) => (q > N + 1 ? shade(tc, 0.8) : shade(tc, 0.9)), [CX - 10, N - 4, CX, N + 6]);
      fillLined(g, (p, q) => {
        if (q < N || q > hem) return false;
        const w = q === N ? 3 : q === N + 1 ? 4 : 5;
        return p >= CX - w && p <= CX + w - 1;
      }, (p, q) => {
        const c = rc(q);
        if (OPEN.includes(l.t) && p >= CX + 2 && q > N && q < hem - 1) return shirtCol.get(q) ?? t2; // the shirt under an open front
        if (p <= CX - 4) return shade(c, 0.88);
        return c;
      }, [CX - 6, N - 1, CX + 6, hem + 1]);
      if (HOOD.includes(l.t)) for (const q of [N + 2, N + 3, N + 4]) g.set(CX + 3, q, "#f4f0e8"); // a string
      if (l.n === 1 && !hijab) { g.set(CX + 3, N + 2, "#f6f1e6"); g.set(CX + 3, N + 3, "#f6f1e6"); }
      if (!drop) arm(-2 * s, false); else arm(4, false);

      /* the head */
      const nose = new Set(["22,11", "22,12"]);
      const inHead = (x: number, y: number) => {
        if (nose.has(`${x},${y}`)) return true;
        if (y < 0 || y > 18) return false;
        if (y <= 11) return ((x - 10.5) / 10.8) ** 2 + ((y - 10) / 10.5) ** 2 <= 1 || (y >= 6 && x >= 10 && x <= 21);
        return x >= [1, 1, 2, 3, 5, 7, 10][y - 12] && x <= [21, 21, 21, 20, 19, 18, 16][y - 12];
      };
      const faceOf = (x: number, y: number) => y >= 5 && x >= ([17, 15, 14, 13][y - 5] ?? (y >= 15 ? 7 : 12));
      const head2 = new Set<number>();
      for (let y = -1; y <= 19; y++) for (let x = -1; x <= 24; x++) if (inHead(x, y)) head2.add(id(X(x), Y(y)));
      // the hair: the front's outline, set back on the head, never in front of the face
      const hairSet = new Set<number>(), hatHide = (() => {
        if (!(hatS && (l.hat === 1 || l.hat === 2))) return null;
        const hx = head.dx + Math.round(head.ax - head.dx - SRC[hatSrc].ax) - 1, hy = head.ay - Math.round(SRC[hatSrc].ay);
        const top = new Map<number, number>(); let lo = 0;
        for (const p of pixels(hatS)) { const x = p.x + hx, y = p.y + hy; lo = Math.max(lo, y); top.set(x, Math.min(top.get(x) ?? 99, y)); }
        return (x: number, y: number) => (top.has(x) ? y < top.get(x)! : y < lo - 3);
      })();
      const hasHair = !!Hs?.hair && !hijab;
      // the hair, drawn for the side: a rounded crown as tall and full as the front's, a fringe with soft points,
      // and whatever falls below the ear hanging behind it, ending in rounded tips
      const hairCol = new Map<number, string>();
      if (hasHair) {
        let x0 = 99, x1 = -99, y0 = 99, y1 = -99;
        for (const p of pixels(Hs!.hair!)) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
        const hsrc = HAIR_SRC[l.h] ?? 0;
        const curl = [0, 2, 4, 5, 9].includes(hsrc) ? 1 : hsrc === 6 || hsrc === 10 ? 0.7 : 0, wave = [1, 10].includes(hsrc) ? 1 : 0;
        const top = Math.max(-8, Math.round(11 + y0 - Hs!.ay)), bot = Math.round(11 + y1 - Hs!.ay);
        const long = bot > 17, rxB = Math.min(14, (x1 - x0) / 2 - 1.5), rxF = 12, cx = 9.5, cy = 9, ryU = cy - top + 0.5, ryD = 8.5;
        const nape = long ? 18 : Math.max(13, Math.min(16, bot));
        const egg = (a: number, b: number) => {
          const dx = (a - cx) / (a < cx ? rxB : rxF), dy = (b - cy) / (b < cy ? ryU : ryD), th = Math.atan2(dy, dx);
          const r = 1 + (curl ? curl * 0.09 * (Math.abs(Math.sin(th * 6)) - 0.5) : 0);
          return Math.hypot(dx, dy) / r;
        };
        const backAt = (b: number) => { let e = 99; for (let a = -8; a < cx; a++) if (egg(a, Math.min(b, cy + 4)) <= 1) { e = a; break; } return e; };
        const back0 = backAt(12);
        const curtain = (a: number, b: number) => {
          if (!long || b < 12 || b > bot) return false;
          const k = b - 12, wav = wave ? Math.round(Math.sin(b * 0.8)) : 0;
          const lo = back0 + Math.floor(k / 5) - wav, hi = 7 - (b > 18 ? Math.floor((b - 18) / 4) : 0);
          if (b === bot) return a > lo + 1 && a < hi - 1 && (a - lo) % 3 !== 0; // the tips
          if (b === bot - 1) return a > lo && a < hi;
          return a >= lo && a <= hi;
        };
        for (let b = -10; b <= 34; b++) for (let a = -9; a <= 23; a++) {
          const x = X(a), y = Y(b); if (x < 0 || y < 0 || x >= FW || y >= FH) continue;
          let on = egg(a, b) <= 1 || curtain(a, b);
          if (on && b > 6 && faceOf(a, b)) on = b === 7 && a <= 18 && a % 3 !== 0; // the fringe's points
          if (on && b >= 9 && a >= 8 && !curtain(a, b)) on = a <= 11 && b === 9; // around the ear, only above it
          if (on && b > nape && !curtain(a, b)) on = false;
          if (on && a > 21) on = false;
          if (on && hatHide && hatHide(x, y)) on = false;
          if (!on) continue;
          const i = id(x, y); hairSet.add(i);
          const e = egg(a, b), dx = a - cx, dy = b - cy;
          let c = curl ? hairTex(x, y) : hairTones.md;
          if (e < 1 && dy < -2 && e > 0.58 && e < 0.74 && dx > -rxB * 0.55 && dx < rxF * 0.5) c = hairTones.lt; // the shine
          else if (e > 0.86 && dx < 0 && dy > -1) c = hairTones.dk; // the shadow at the back
          else if (!curl && b >= 12 && curtain(a, b) && (a - back0) % 3 === 2 && b < bot - 1) c = hairTones.dk; // strands
          hairCol.set(i, c);
        }
      }
      const shortUnder = !Hs?.hair && !hijab && hatS && (l.hat === 1 || l.hat === 2);
      const capSet = new Set<number>();
      if (hijab && hatS) {
        const hx = head.dx + Math.round(head.ax - head.dx - SRC[7].ax) - 2, hy = head.ay - Math.round(SRC[7].ay);
        for (const p of pixels(hatS)) { const x = p.x + hx, y = p.y + hy, a = tx(x), b = ty(y); if (a > 22 && b < 19) continue; if (b >= 19 && a > 18) continue; capSet.add(id(x, y)); }
      }
      const all = new Set<number>([...head2, ...hairSet, ...capSet]);
      const skinP = (i: number) => {
        const x = i % FW, y = (i - x) / FW, a = tx(x), b = ty(y);
        if (!head2.has(i)) return false;
        if (hijab) return a >= 13 && b >= 7 && b <= 17;
        if (hairSet.has(i)) return false;
        if (!hasHair && !shortUnder) return true;
        if (shortUnder) return faceOf(a, b) || b >= 15;
        return faceOf(a, b) || (!longHair && b >= 14);
      };
      for (const i of all) {
        const x = i % FW, y = (i - x) / FW;
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => id(x + a, y + b));
        if (nb.some((j) => !all.has(j))) { g.set(x, y, INK); continue; }
        if (skinP(i)) { g.set(x, y, sk); continue; }
        if (nb.some((j) => skinP(j))) { g.set(x, y, INK); continue; } // a clean line where hair meets skin
        g.set(x, y, hijab ? clothTex(x, y) : hairCol.get(i) ?? hairTex(x, y));
      }
      // the ear, in front of whatever hangs behind it
      if (!hijab) fillLined(g, (p, q) => { const a = tx(p), b = ty(q); return a >= 6 && a <= 10 && b >= 10 && b <= 14 && !((a === 6 || a === 10) && (b === 10 || b === 14)); },
        (p, q) => (tx(p) === 8 && ty(q) >= 11 && ty(q) <= 12 ? shade(sk, 0.8) : sk), [X(5), Y(9), X(11), Y(15)]);
      // the hat
      if (hatS && !hijab) {
        const hx = head.dx + Math.round(head.ax - head.dx - SRC[hatSrc].ax) - 1, hy = head.ay - Math.round(SRC[hatSrc].ay);
        const band = l.hat === 3 || l.hat === 4;
        stamp(g, hatS, hatPal, { dx: hx, dy: hy, keep: (p) => !band || hairSet.has(id(p.x + hx, p.y + hy)) });
      }
      // the face
      const P = (a: number, b: number, c: string) => { const x = X(a), y = Y(b); if (g.at(x, y) === sk || c === INK) g.set(x, y, c); };
      const brow = mix(shade(hairC, 0.55), INK, 0.45), eyeC = mix(EYE_COLORS[l.ec], INK, 0.35), white = "#fbf8f2";
      const blush = mix(sk, "#ff6a82", 0.42), mouth = mix(shade(sk, 0.35), "#5a1f22", 0.5), lip = "#9a3a3c";
      const ex = (d: number) => 11 + d;
      for (let d = 5; d <= 8; d++) P(ex(d), 7, brow);
      if (face === "closed") for (let d = 4; d <= 8; d++) P(ex(d), 11, INK);
      else if (face === "joy") { P(ex(4), 11, INK); for (const d of [5, 6, 7]) P(ex(d), 10, INK); P(ex(8), 11, INK); }
      else {
        const gl = l.g > 0; // behind lenses the eye drops its own outline, so the frame reads as the line
        if (!gl) for (let d = 4; d <= 8; d++) P(ex(d), 9, INK);
        for (let dy = 10; dy <= 12; dy++) { if (!gl) { P(ex(4), dy, INK); P(ex(8), dy, INK); } P(ex(5), dy, INK); P(ex(6), dy, dy === 10 ? white : eyeC); P(ex(7), dy, eyeC); }
      }
      for (const a of [16, 17, 18]) P(a, 13, blush);
      if (l.fr === 1) for (const [a, b] of [[15, 13], [16, 14], [14, 14]]) P(a, b, mix(sk, "#a0522d", 0.5));
      if (face === "grin" || face === "joy" || face === "open") { for (const a of [17, 18, 19]) P(a, 15, mouth); for (const a of [18, 19]) P(a, 16, lip); }
      else if (face === "calm" || face === "closed") { P(18, 15, mouth); P(19, 15, mouth); }
      else { P(17, 15, mouth); P(18, 15, mouth); P(19, 14, mouth); }
      if (l.br > 0 && !hijab) {
        const bc = hairC, bd = shade(hairC, 0.75), stub = mix(sk, hairC, 0.38);
        for (let b = 12; b <= 18; b++) for (let a = 9; a <= 21; a++) {
          const x = X(a), y = Y(b); if (g.at(x, y) !== sk) continue;
          const hole = a >= 16 && a <= 20 && (b === 15 || b === 16);
          if (l.br === 1 && b >= 14 && (x + y) % 2 === 0 && !hole) g.set(x, y, stub);
          if (l.br === 2 && (b >= 14 || a <= 13) && !hole) g.set(x, y, (x * 3 + y) % 4 === 0 ? bd : bc);
          if ((l.br === 3 || l.br === 4) && b === 14 && a >= 16) g.set(x, y, bc);
          if (l.br === 4 && b >= 17 && a >= 13) g.set(x, y, (x + y) % 3 === 0 ? bd : bc);
        }
      }
      if (l.g > 0) {
        for (let a = 14; a <= 20; a++) for (let b = 8; b <= 13; b++) {
          const edge = a === 14 || a === 20 || b === 8 || b === 13, corner = (a === 14 || a === 20) && (b === 8 || b === 13);
          if (edge && !(l.g === 2 && corner)) g.set(X(a), Y(b), INK);
          else if (!edge && g.at(X(a), Y(b)) === sk) g.set(X(a), Y(b), mix(sk, "#ffffff", 0.18)); // the lens catches a little light
        }
        for (let a = 10; a < 14; a++) g.set(X(a), Y(10), INK);
      }
      if (l.e > 0 && !hijab) { g.set(X(8), Y(15), "#f0c64e"); if (l.e === 2) { g.set(X(7), Y(16), "#f0c64e"); g.set(X(9), Y(16), "#f0c64e"); g.set(X(8), Y(17), "#f0c64e"); } }
      if (l.bb === 1 && !drop) {
        const x0 = CX - 3 - 2 * s, y0 = handY - 3;
        fillLined(g, (p, q) => p >= x0 && p <= x0 + 4 && q >= y0 && q <= y0 + 5, (p, q) => (p === x0 + 3 && q > y0 && q < y0 + 5 ? "#efe6d2" : "#5a2f24"), [x0 - 1, y0 - 1, x0 + 5, y0 + 6]);
        g.set(x0 + 1, y0 + 2, "#f0c64e"); g.set(x0 + 1, y0 + 3, "#f0c64e"); g.set(x0 + 2, y0 + 3, "#f0c64e"); g.set(x0 + 1, y0 + 4, "#f0c64e");
      }
      return g;
    }

    // the bottoms
    if (back || drop) {
      stamp(g, B.bottom, botPal, {
        dx: bdx, dy: bdy,
        move: (p) => {
          let x = p.x + bdx, y = p.y + bdy;
          if (side && y < W + 2) x = CX + Math.round((x - CX) * 0.7);
          if (drop) { if (y < W + 2) y += drop; else if (y < W + 2 + drop) return null; if (side && y >= W + 2 + drop) x = CX + Math.round((x - CX) * 0.7) + 2; }
          else if (y >= W + 3) y -= lift(x);
          return [x, y];
        },
      });
    } else {
      // from the side the legs stand one before the other and stride when walking
      const far = (c: string) => (c === INK ? INK : shade(c, 0.84));
      for (const pass of [0, 1]) stamp(g, B.bottom, botPal, {
        dx: bdx, dy: bdy,
        keep: (p) => { const x = p.x + bdx, y = p.y + bdy; return y < W + 2 ? pass === 0 : (x < CX) === (pass === 0); },
        move: (p) => {
          const x = p.x + bdx, y = p.y + bdy;
          if (y < W + 2) return [CX + Math.round((x - CX) * 0.7), y];
          return x < CX ? [x + 3 - 2 * s, y] : [x - 3 + 2 * s, y];
        },
        col: (p, c) => (p.x + bdx < CX && p.y + bdy >= W + 2 ? far(c) : c),
      });
      // the toes point the way they walk
      for (let y = FOOT - 1; y <= FOOT; y++) { let r = -1; for (let x = 0; x < FW; x++) if (g.at(x, y)) r = x; if (r > 0 && g.at(r - 1, y) && g.at(r - 1, y) !== INK) { g.set(r, y, g.at(r - 1, y)); g.set(r + 1, y, INK); } }
    }
    for (let x = 0; x < FW; x++) { const c = g.at(x, W + drop); if (c && c !== INK) for (let k = 1; k <= 2; k++) if (!g.at(x, W + drop - k)) g.set(x, W + drop - k, c); }

    // the top: its outline, in its main colour, the sleeves in theirs; the front's details left off
    const OPEN = [0, 4, 5, 7, 10, 11], HOOD = [2, 6, 8];
    const isArm = (p: Px) => p.y >= T.neck + 2 && ((T.armL !== null && p.x <= T.armL) || (T.armR !== null && p.x >= T.armR));
    const handY = T.handL ? T.handL[1] : T.waist;
    const colOf = (p: Px) => {
      const gr = T.top.grp[p.ci];
      if (gr === "K") return topPal[p.ci];
      if (l.t === 1) return recolor(T.top.pal[p.ci], T.top.base.T ?? tc, tc); // the stripes go all the way round
      return isArm(p) ? sleeve.col : tc;
    };
    const sil = new Map<number, string>();
    if (back) {
      for (const p of pixels(T.top)) sil.set(id(p.x + tdx, p.y + tdy), p.y >= T.neck + 3 && p.y < handY - 2 && (p.x === (T.armL ?? -9) + 1 || p.x === (T.armR ?? -9) - 1) ? INK : colOf(p));
    } else {
      // the near arm swings over a narrow body; the far arm shows behind it
      if (!drop) arm(2 * s, true);
      for (const p of pixels(T.top)) if (!isArm(p) || p.y < T.neck + 2) sil.set(id(CX + Math.round((p.x - T.ax) * 0.72), p.y + tdy), colOf(p));
    }
    const rows = new Map<number, [number, number]>();
    for (const i of sil.keys()) { const x = i % FW, y = (i - x) / FW, r = rows.get(y); rows.set(y, r ? [Math.min(r[0], x), Math.max(r[1], x)] : [x, x]); }
    const hem = Math.max(...rows.keys());
    for (const [i, c] of sil) {
      const x = i % FW, y = (i - x) / FW;
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !sil.has(id(x + a, y + b)));
      let col = edge ? INK : c;
      if (!edge && c !== INK && !(back && l.t === 1)) {
        const [lx, rx] = rows.get(y)!;
        if (y >= hem - 1) col = shade(c, 0.86); // the hem
        else if (side && x === lx + 1) col = shade(c, 0.86); // the back, in shadow
        else if (side && OPEN.includes(l.t) && x >= rx - 2 && y > N && y < hem - 1) col = l.t === 11 ? (T.top.base.X ?? t2) : t2; // the shirt under an open front
        else if (back && x === rx - 1) col = shade(c, 0.9);
      }
      g.set(x, y, col);
    }
    if (HOOD.includes(l.t)) { // the hood, down the back
      const hx = side ? CX - 4 : CX, rx = side ? 3.2 : 6.2;
      fillLined(g, (p, q) => ((p - hx) / rx) ** 2 + ((q - N - 1) / 3.2) ** 2 <= 1, (p, q) => (q > N + 2 ? shade(tc, 0.8) : shade(tc, 0.9)), [hx - 8, N - 4, hx + 8, N + 6]);
    }
    if (side && !drop) arm(-2 * s, false);
    function arm(d: number, dark: boolean) {
      const x1 = CX + d, y1 = handY + tdy, k = along(CX, N + 3, x1, y1), m = limb(CX, N + 3, x1, y1, 2);
      const c = dark ? shade(sleeve.col, 0.84) : sleeve.col, hs = dark ? shade(sk, 0.88) : sk;
      fillLined(g, (p, q) => m(p, q) || (p - x1) ** 2 + (q - y1) ** 2 <= 2.6, (p, q) => (k(p, q) <= sleeve.len ? c : hs), [CX - 8, N, CX + 8, y1 + 3]);
    }
    if (side && drop) arm(3, false);

    // the head as one shape: hair, the face shape, the hijab; the back of it is hair
    const hdx = head.dx + (hatSrc >= 0 ? Math.round(head.ax - head.dx - SRC[hatSrc].ax) : 0);
    const hdy = head.ay - (hatSrc >= 0 ? Math.round(SRC[hatSrc].ay) : 0);
    let hide: ((x: number, y: number) => boolean) | null = null;
    if (hatS && (l.hat === 1 || l.hat === 2)) {
      const top = new Map<number, number>(); let lo = 0;
      for (const p of pixels(hatS)) { const x = p.x + hdx, y = p.y + hdy; lo = Math.max(lo, y); top.set(x, Math.min(top.get(x) ?? 99, y)); }
      hide = (x, y) => (top.has(x) ? y < top.get(x)! : y < lo - 3);
    }
    const AX = Math.round(head.ax), AY = head.ay;
    const blob = new Map<number, string | null>(); // null: fill with the back's texture
    const faceSet = new Set<number>();
    if (head.src) for (const p of pixels(head.src.face)) faceSet.add(id(p.x + head.dx, p.y + head.dy));
    else BALD.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== " ") faceSet.add(id(head.dx + i, head.dy + j)); });
    const skinAt = new Set<number>();
    let faceMax = 0; for (const i of faceSet) faceMax = Math.max(faceMax, i % FW);
    const faceRight = (y: number) => { let r = -1; for (const i of faceSet) { const x = i % FW; if ((i - x) / FW === y) r = Math.max(r, x); } return r < 0 ? 99 : r; };
    for (const i of faceSet) {
      const x = i % FW, y = (i - x) / FW;
      const backOfHead = back || x < (hijab ? AX - 1 : AX - 3 - (y > AY + 1 ? 1 : 0) + (y < AY - 4 ? 3 : 0));
      if (!backOfHead) { blob.set(i, sk); skinAt.add(i); continue; }
      if (hijab) blob.set(i, null);
      else if (!Hs?.hair && !(hatS && (l.hat === 1 || l.hat === 2) && y >= AY - 6 && y < AY + 3)) { blob.set(i, sk); skinAt.add(i); }
      else if (!longHair && y >= AY + 3) { blob.set(i, sk); skinAt.add(i); } // the nape below short hair
      else if (!Hs?.hair) blob.set(i, null); // cropped hair under a cap or beanie
      else blob.set(i, null);
    }
    if (Hs?.hair && !hijab) for (const p of pixels(Hs.hair)) {
      const x = p.x + head.dx, y = p.y + head.dy;
      if (hide && hide(x, y)) continue;
      // from the side, hair that framed the face from the front would sit in front of it
      if (side && ((y >= AY - 5 && x > faceRight(y)) || x > faceMax + 1 || (y >= AY + 3 && x > AX - 2))) continue;
      blob.set(id(x, y), Hs.hair.grp[p.ci] === "#" || back || side ? null : hairPal[p.ci]);
    }
    if (hijab && hatS) for (const p of pixels(hatS)) {
      const x = p.x + hdx, y = p.y + hdy;
      if (side && y >= AY - 5 && y <= AY + 5 && x > faceRight(y)) continue;
      blob.set(id(x, y), hatS.grp[p.ci] === "#" ? null : hatPal[p.ci]);
    }
    if (back && (longHair || hijab)) { // long hair and the hijab fall down the back
      const span = new Map<number, [number, number]>();
      for (const i of blob.keys()) { const x = i % FW, y = (i - x) / FW, r = span.get(y); span.set(y, r ? [Math.min(r[0], x), Math.max(r[1], x)] : [x, x]); }
      for (const [y, [a, b]] of span) if (y >= AY - 2) for (let x = a; x <= b; x++) if (!blob.has(id(x, y))) blob.set(id(x, y), null);
    }
    for (const [i, c] of blob) {
      const x = i % FW, y = (i - x) / FW;
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !blob.has(id(x + a, y + b)));
      if (edge) { g.set(x, y, INK); continue; }
      const nearSkin = !skinAt.has(i) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => skinAt.has(id(x + a, y + b)));
      if (nearSkin && (side || y < AY + 3)) { g.set(x, y, INK); continue; } // a line where hair meets skin
      g.set(x, y, c && !(side && hijab) ? c : skinAt.has(i) ? sk : hijab ? clothTex(x, y) : hairTex(x, y));
    }
    if (hatS && !hijab) {
      const band = l.hat === 3 || l.hat === 4;
      stamp(g, hatS, hatPal, { dx: hdx, dy: hdy, keep: (p) => !band || blob.has(id(p.x + hdx, p.y + hdy)) });
    }

    if (side) {
      // the profile: an ear, one eye, the nose, the mouth
      const rightAt = (y: number) => { let r = -1; for (const i of faceSet) { const x = i % FW; if ((i - x) / FW === y) r = Math.max(r, x); } return r; };
      const xr = rightAt(AY);
      const P = (x: number, y: number, c: string) => { if (skinAt.has(id(x, y)) && g.at(x, y) !== INK) g.set(x, y, c); };
      if (!hijab && !longHair) fillLined(g, (p, q) => p >= AX - 6 && p <= AX - 3 && q >= AY && q <= AY + 3 && !((p === AX - 6 || p === AX - 3) && (q === AY || q === AY + 3)), (p) => (p === AX - 5 ? shade(sk, 0.85) : sk), [AX - 7, AY - 1, AX - 2, AY + 4]);
      const brow = mix(shade(hairC, 0.55), INK, 0.45), eyeC = mix(EYE_COLORS[l.ec], INK, 0.35), white = "#fbf8f2";
      const blush = mix(sk, "#ff6a82", 0.42), mouth = mix(shade(sk, 0.35), "#5a1f22", 0.5), lip = "#9a3a3c";
      const ex = (d: number) => xr - 13 + d; // the same eye as from the front, the near one only
      for (let d = 5; d <= 8; d++) P(ex(d), AY - 4, brow);
      if (face === "closed") for (let d = 4; d <= 8; d++) P(ex(d), AY, INK);
      else if (face === "joy") { P(ex(4), AY, INK); for (const d of [5, 6, 7]) P(ex(d), AY - 1, INK); P(ex(8), AY, INK); }
      else {
        for (let d = 4; d <= 8; d++) P(ex(d), AY - 2, INK);
        for (let dy = -1; dy <= 1; dy++) { P(ex(4), AY + dy, INK); P(ex(8), AY + dy, INK); P(ex(5), AY + dy, dy === -1 ? white : eyeC); P(ex(6), AY + dy, eyeC); P(ex(7), AY + dy, dy < 1 ? white : eyeC); }
      }
      for (let d = 5; d <= 7; d++) P(ex(d) + 1, AY + 2, blush);
      if (l.fr === 1) for (const [a, b] of [[-4, 2], [-3, 3], [-5, 3]]) P(xr + a, AY + b, mix(sk, "#a0522d", 0.5));
      const r1 = rightAt(AY + 1); g.set(r1 + 1, AY + 1, INK); g.set(r1, AY + 1, sk); // the nose
      const mx = rightAt(AY + 4) - 2;
      if (face === "grin" || face === "joy" || face === "open") { for (const a of [-2, -1, 0]) P(mx + a, AY + 4, mouth); for (const a of [-1, 0]) P(mx + a, AY + 5, lip); }
      else if (face === "calm" || face === "closed") { P(mx - 1, AY + 4, mouth); P(mx, AY + 4, mouth); }
      else { P(mx - 2, AY + 4, mouth); P(mx - 1, AY + 4, mouth); P(mx, AY + 3, mouth); }
      if (l.br > 0) {
        const bc = hairC, bd = shade(hairC, 0.75), stub = mix(sk, hairC, 0.38);
        for (const i of skinAt) {
          const x = i % FW, y = (i - x) / FW, dy = y - AY;
          if (g.at(x, y) === INK || x < AX - 3) continue;
          const hole = Math.abs(x - mx + 1) <= 2 && (dy === 4 || dy === 5);
          if (l.br === 1 && dy >= 3 && (x + y) % 2 === 0 && !hole) g.set(x, y, stub);
          if (l.br === 2 && ((dy >= 3 && !hole) || (x <= AX - 1 && dy >= 0))) g.set(x, y, (x * 3 + y) % 4 === 0 ? bd : bc);
          if ((l.br === 3 || l.br === 4) && dy === 3 && x >= mx - 4) g.set(x, y, bc);
          if (l.br === 4 && dy >= 6 && x >= mx - 3) g.set(x, y, (x + y) % 3 === 0 ? bd : bc);
        }
      }
      if (l.g > 0) {
        const x0 = xr - 10;
        for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) if ((a === 0 || a === 6 || b === 0 || b === 6) && !(l.g === 2 && (a === 0 || a === 6) && (b === 0 || b === 6))) g.set(x0 + a, AY - 4 + b, INK);
        for (let x = AX - 3; x < x0; x++) g.set(x, AY - 2, INK);
      }
      if (l.e > 0 && !hijab && !longHair) { g.set(AX - 5, AY + 4, "#f0c64e"); if (l.e === 2) { g.set(AX - 6, AY + 5, "#f0c64e"); g.set(AX - 4, AY + 5, "#f0c64e"); g.set(AX - 5, AY + 6, "#f0c64e"); } }
      if (l.bb === 1 && !drop && T.handL) {
        const bx = CX - 2 - 2 * s, by = handY + tdy - 3;
        fillLined(g, (p, q) => p >= bx && p <= bx + 4 && q >= by && q <= by + 5, (p, q) => (p === bx + 3 && q > by && q < by + 5 ? "#efe6d2" : "#5a2f24"), [bx - 1, by - 1, bx + 5, by + 6]);
        g.set(bx + 1, by + 2, "#f0c64e"); g.set(bx + 1, by + 3, "#f0c64e"); g.set(bx + 2, by + 3, "#f0c64e"); g.set(bx + 1, by + 4, "#f0c64e");
      }
    }
    return g;
  }

  /* ── 1. hair that falls behind the shoulders ── */
  const behind = (p: Px) => p.y >= head.neck;
  if (Hs?.hair && !hijab) stamp(g, Hs.hair, hairPal, { dx: head.dx, dy: head.dy, keep: behind });

  /* ── 2. legs, bottoms, shoes ── */
  stamp(g, B.bottom, botPal, {
    dx: bdx, dy: bdy, keep: (p) => B.bottom.grp[p.ci] !== "W",
    move: (p) => {
      let x = p.x + bdx, y = p.y + bdy;
      if (drop) { if (y < W + 2) y += drop; else if (y < W + 2 + drop) return null; }
      else if (y >= W + 3) y -= lift(x);
      return [x, y];
    },
  });
  // the waist row reaches up a little, under the top, so no top leaves a gap
  for (let x = 0; x < FW; x++) { const c = g.at(x, W + drop); if (c && c !== INK) for (let k = 1; k <= 2; k++) if (!g.at(x, W + drop - k)) g.set(x, W + drop - k, c); }
  if (chair) stamp(g, B.bottom, botPal, { dx: bdx, dy: bdy, keep: (p) => B.bottom.grp[p.ci] === "W" });

  /* ── 3. the top ── */
  stamp(g, T.top, topPal, { dx: tdx, dy: tdy, keep: (p) => !offArm(p) });
  if (cutL !== null || cutR !== null) { // close the body's side where an arm came off
    for (let y = T.neck + 1; y < T.h; y++) for (const cx of [cutL, cutR]) {
      if (cx === null) continue;
      const x = cx + (cx === cutL ? 1 : -1) + tdx, yy = y + tdy;
      if (g.at(x, yy)) g.set(x, yy, INK);
    }
  }

  // the cross
  if (l.n === 1 && !back && !hijab) {
    const x = CX + fdx, y = N + 3, chain = "#d9d2c4", cr = "#f6f1e6", dk = "#bdb4a3";
    for (const [a, b] of [[-3, -2], [-2, -1], [-1, 0], [3, -2], [2, -1], [1, 0]]) g.set(x + a, y + b, chain);
    for (let b = 1; b <= 5; b++) g.set(x, y + b, b === 5 ? dk : cr);
    g.set(x - 1, y + 2, cr); g.set(x + 1, y + 2, dk);
  }

  /* ── 4. the head: the face shape, then the face ── */
  const skinS = SKINS[l.sk];
  const faceAt = new Set<number>();
  if (head.src) {
    const fp = palette(head.src.face, { F: sk });
    stamp(g, head.src.face, fp, { dx: head.dx, dy: head.dy });
    for (const p of pixels(head.src.face)) faceAt.add((p.y + head.dy) * FW + p.x + head.dx);
  } else {
    BALD.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = row[i]; if (c === " ") continue; const x = head.dx + i, y = head.dy + j; g.set(x, y, c === "#" ? INK : sk); faceAt.add(y * FW + x); } });
  }
  const inFace = (x: number, y: number) => faceAt.has(y * FW + x) && g.at(x, y) !== INK;
  const F = (dx: number, dy: number, c: string) => { const x = Math.round(head.ax) + dx + fdx, y = head.ay + dy; if (inFace(x, y) || c === INK) g.set(x, y, c); };
  const Fs = (dx: number, dy: number, c: string) => { const x = Math.round(head.ax) + dx + fdx, y = head.ay + dy; if (inFace(x, y)) g.set(x, y, c); };
  if (back) {
    // the back of the head: hair over it all, or the hijab, or skin
    const fill = hijab ? HAT_COLORS[l.hk] : Hs?.hair ? hairC : null;
    if (fill) for (const i of faceAt) { const x = i % FW, y = (i - x) / FW; if (g.at(x, y) !== INK) g.set(x, y, (x + y) % 5 === 0 ? shade(fill, 0.82) : fill); }
  } else {
    const brow = mix(shade(hairC, 0.55), INK, 0.45), eyeC = mix(EYE_COLORS[l.ec], INK, 0.35), white = "#fbf8f2";
    const blush = mix(sk, "#ff6a82", 0.42), mouth = mix(shade(sk, 0.35), "#5a1f22", 0.5), lip = "#9a3a3c";
    const eyes = [-1, 1];
    for (const s of eyes) {
      const o = (d: number) => s * d; // d counts outward from the middle
      for (let d = 5; d <= 8; d++) Fs(o(d), -4, brow);
      if (face === "closed") { for (let d = 4; d <= 8; d++) Fs(o(d), 0, INK); continue; }
      if (face === "joy") { Fs(o(4), 0, INK); Fs(o(5), -1, INK); Fs(o(6), -1, INK); Fs(o(7), -1, INK); Fs(o(8), 0, INK); continue; }
      for (let d = 4; d <= 8; d++) Fs(o(d), -2, INK);
      for (let dy = -1; dy <= 1; dy++) {
        Fs(o(4), dy, INK); Fs(o(8), dy, INK);
        Fs(o(5), dy, eyeC); Fs(o(6), dy, dy < 1 ? white : eyeC); Fs(o(7), dy, white);
        if (dy === 1) Fs(o(7), dy, white), Fs(o(6), dy, eyeC);
      }
      Fs(o(5), -1, white);
    }
    // cheeks, freckles, mouth
    for (const s of eyes) for (let d = 6; d <= 8; d++) Fs(s * d, 2, blush);
    if (l.fr === 1) for (const [a, b] of [[-5, 2], [-4, 3], [-3, 2], [3, 2], [4, 3], [5, 2]]) Fs(a, b, mix(sk, "#a0522d", 0.5));
    const MX = 0;
    if (face === "grin" || face === "joy") { for (let a = -2; a <= 2; a++) Fs(MX + a, 4, mouth); for (let a = -1; a <= 1; a++) Fs(MX + a, 5, lip); }
    else if (face === "open") { for (let a = -1; a <= 1; a++) { Fs(MX + a, 4, mouth); Fs(MX + a, 5, lip); } }
    else if (face === "calm" || face === "closed") { Fs(MX - 1, 4, mouth); Fs(MX, 4, mouth); }
    else { Fs(MX - 2, 3, mouth); for (let a = -1; a <= 1; a++) Fs(MX + a, 4, mouth); Fs(MX + 2, 3, mouth); }
    // facial hair
    if (l.br > 0) {
      const bc = hairC, bd = shade(hairC, 0.75), stub = mix(sk, hairC, 0.38);
      for (let dy = 1; dy <= 9; dy++) for (let dx = -10; dx <= 10; dx++) {
        const x = Math.round(head.ax) + dx + fdx, y = head.ay + dy;
        if (!inFace(x, y)) continue;
        const mouthHole = Math.abs(dx - MX) <= 2 && (dy === 4 || dy === 5);
        if (l.br === 1 && dy >= 3 && (x + y) % 2 === 0 && !mouthHole) g.set(x, y, stub);
        if (l.br === 2 && ((dy >= 3 && !mouthHole) || (Math.abs(dx) >= 8 && dy >= 0))) g.set(x, y, (x * 3 + y) % 4 === 0 ? bd : bc);
        if ((l.br === 3 || l.br === 4) && dy === 3 && Math.abs(dx - MX) <= 3) g.set(x, y, bc);
        if (l.br === 4 && dy >= 6 && Math.abs(dx - MX) <= 2) g.set(x, y, (x + y) % 3 === 0 ? bd : bc);
      }
      if (l.br === 2) { for (let a = -1; a <= 1; a++) F(MX + a, 4, mouth); }
    }
    void F; void skinS;
  }

  /* ── 5. hair, headwear ── */
  const H = Hs?.hair;
  let hide: ((x: number, y: number) => boolean) | null = null;
  const hdx = head.dx + (hatSrc >= 0 ? Math.round(head.ax - head.dx - SRC[hatSrc].ax) : 0);
  const hdy = head.ay - (hatSrc >= 0 ? Math.round(SRC[hatSrc].ay) : 0);
  if (hatS && (l.hat === 1 || l.hat === 2)) {
    // under a beanie or a cap, hair that would stick out above it is tucked in
    const top = new Map<number, number>(); let lo = 0;
    for (const p of pixels(hatS)) { const x = p.x + hdx, y = p.y + hdy; lo = Math.max(lo, y); top.set(x, Math.min(top.get(x) ?? 99, y)); }
    hide = (x, y) => (top.has(x) ? y < top.get(x)! : y < lo - 3);
  }
  if (H && !hijab) stamp(g, H, hairPal, { dx: head.dx, dy: head.dy, keep: (p) => !behind(p) && !(hide && hide(p.x + head.dx, p.y + head.dy)) });
  if (hatS) {
    const band = l.hat === 3 || l.hat === 4;
    const solid = (x: number, y: number) => { const c = g.at(x, y); return !!c; };
    stamp(g, hatS, hatPal, { dx: hdx, dy: hdy, keep: (p) => !band || solid(p.x + hdx, p.y + hdy) });
  }

  /* ── 6. glasses, earrings ── */
  if (l.g > 0 && !back) {
    const cx = Math.round(head.ax) + fdx, y = head.ay;
    const lens = (x0: number) => {
      for (let a = 0; a < 9; a++) for (let b = 0; b < 7; b++) {
        if (!(a === 0 || a === 8 || b === 0 || b === 6)) continue;
        if (l.g === 2 && (a === 0 || a === 8) && (b === 0 || b === 6)) continue;
        g.set(x0 + a, y - 4 + b, INK);
      }
    };
    {
      lens(cx - 10); lens(cx + 2);
      for (let a = cx - 1; a <= cx + 1; a++) g.set(a, y - 2, INK);
      for (const d of [-1, 1]) for (let k = 11; k <= 13; k++) { const x = cx + d * k; if (faceAt.has((y - 2) * FW + x)) g.set(x, y - 2, INK); }
    }
  }
  if (l.e > 0 && !hijab && !back) {
    const gold = "#f0c64e", y = head.ay + 3;
    let lx = 99, rx = -99;
    for (const i of faceAt) { const x = i % FW, yy = (i - x) / FW; if (yy === y) { lx = Math.min(lx, x); rx = Math.max(rx, x); } }
    for (const ex of side ? [lx] : [lx, rx]) {
      if (ex < 0 || ex >= FW) continue;
      if (l.e === 1) g.set(ex, y, gold);
      else for (const [a, b] of [[0, 0], [-1, 1], [1, 1], [-1, 2], [1, 2], [0, 3]]) g.set(ex + a, y + b, b === 0 ? "#fff2b8" : gold);
    }
  }

  /* ── 7. arms that came off come back, and things held ── */
  const sleeve = sleeveOf(T, l, sk, tc, t2);
  const drawArm = (a: Arm, sxo: number) => {
    if (!a) return;
    const x0 = sxo, y0 = N + 3, [x1, y1] = a.to, k = along(x0, y0, x1, y1), m = limb(x0, y0, x1, y1, 2.2);
    const box: [number, number, number, number] = [Math.min(x0, x1) - 4, Math.min(y0, y1) - 4, Math.max(x0, x1) + 4, Math.max(y0, y1) + 4];
    fillLined(g, (p, q) => m(p, q) || (a.hand > 0 && (p - x1) ** 2 + (q - y1) ** 2 <= (a.hand + 0.6) ** 2), (p, q) => (k(p, q) <= sleeve.len ? sleeve.col : sk), box);
  };
  if (front) {
    drawArm(armL, (cutL ?? 8) + tdx + 1);
    drawArm(armR, (cutR ?? 30) + tdx - 1);
    if (act === "pray" || (act === "clap" && f % 2 === 0)) fillLined(g, (p, q) => p >= CX - 2 && p <= CX + 1 && q >= N + 3 && q <= N + 8, () => sk, [CX - 3, N + 2, CX + 2, N + 9]);
    if (act === "clap" && f % 2 === 0) for (const [x, y] of [[-5, 1], [4, 1], [-6, 3], [5, 3]]) g.set(CX + x, N + y, "#ffe38a");
    if (act === "read") {
      const y0 = N + 5, x0 = CX - 7;
      fillLined(g, (p, q) => p >= x0 && p <= x0 + 13 && q >= y0 && q <= y0 + 6, (p, q) => (q === y0 + 6 ? "#5a2f24" : p === CX - 1 || p === CX ? "#d8cfbb" : (q - y0) % 2 === 1 && p > x0 + 1 && p < x0 + 12 ? "#c9c0ad" : "#f6f1e3"), [x0 - 1, y0 - 1, x0 + 14, y0 + 7]);
      g.set(CX + 1, y0 + 6, "#c8402f");
    }
  }
  if (l.bb === 1 && !back && (act === "idle" || act === "walk" || act === "talk") && T.handL) {
    const bx = Math.round(T.handL[0] + tdx) - 1, by = Math.round(T.handL[1] + tdy) - 3;
    fillLined(g, (p, q) => p >= bx && p <= bx + 4 && q >= by && q <= by + 5, (p, q) => (p === bx + 3 && q > by && q < by + 5 ? "#efe6d2" : "#5a2f24"), [bx - 1, by - 1, bx + 5, by + 6]);
    g.set(bx + 1, by + 2, "#f0c64e"); g.set(bx + 1, by + 3, "#f0c64e"); g.set(bx + 2, by + 3, "#f0c64e"); g.set(bx + 1, by + 4, "#f0c64e");
  }
  return g;
}

/** the colour and length of a top's sleeves (as a share of the arm), from its arm pixels */
const SLEEVES = new Map<Src, { grp: string; len: number }>();
function sleeveOf(T: Src, l: Look, sk: string, tc: string, t2: string) {
  let s = SLEEVES.get(T);
  if (!s) {
    const cnt: Record<string, number> = {}; 
    for (const p of pixels(T.top)) {
      const gr = T.top.grp[p.ci];
      const arm = (T.armL !== null && p.x <= T.armL) || (T.armR !== null && p.x >= T.armR);
      if (!arm || gr === "#" || p.y < T.neck + 1) continue;
      const hand = T.handL && p.y >= T.handL[1] - 2;
      if (hand) continue;
      if (gr !== "K") cnt[gr] = (cnt[gr] ?? 0) + 1;
    }
    const grp = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] ?? "T";
    s = { grp, len: T === SRC[3] ? 0.4 : 0.82 }; // the T-shirt is the one with short sleeves
    SLEEVES.set(T, s);
  }
  const col = s.grp === "U" ? t2 : s.grp === "X" ? (T.top.base.X ?? tc) : tc;
  void l; void sk;
  return { col, len: s.len };
}

/* ───────────── frames, cached ───────────── */
function toCanvas(g: Grid, flip = false) {
  const c = document.createElement("canvas"); c.width = FW; c.height = FH;
  const x = c.getContext("2d")!;
  const img = x.createImageData(FW, FH);
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
    const col = g.at(i, j); if (!col) continue;
    const [r, gg, b] = rgb(col), o = (j * FW + (flip ? FW - 1 - i : i)) * 4;
    img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}
/* ───────────── the twelve drawn characters ───────────── */
const ART_AL = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+/";
/** which of the twelve a look is: the same one, or else the closest */
export function artIndex(l: Look): number {
  let best = 0, score = -1;
  LOOKS.forEach((p, i) => {
    let s = 0;
    for (const k of KEYS) if (p[k] === l[k]) s += k === "h" || k === "t" || k === "hat" ? 3 : 1;
    if (s > score) { score = s; best = i; }
  });
  return best;
}
/** one frame from the drawn sprites: the drawing as it is, with small moves for breathing, walking and sitting,
 *  and hands (or a Bible) drawn over it for the acts */
function drawArt(l: Look, dir: Dir, act: Act, f: number, sit: boolean): Grid {
  const who = artIndex(l);
  // the drawing to start from: the designer's pose for the act when facing you, else the drawing for that side
  const pose = dir === 0 ? (act === "walk" ? (f % 2 === 1 ? POSES.walk : null) : POSES[act as keyof typeof POSES] ?? null) : null;
  const a: Art = pose ? pose[who] : ART[who][dir];
  const flip = pose === POSES.walk && f === 3; // the other foot forward
  const src = new Grid();
  for (let i = 0; i < FW * FH; i++) { const ch = a.px[i]; if (ch === " ") continue; const x = i % FW, y = (i - x) / FW; src.set(flip ? FW - 1 - x : x, y, a.pal[ART_AL.indexOf(ch)]); }
  const hip = FOOT - 9; // the legs are below this row
  const step = act === "walk" && !sit && !pose ? [0, -1, 0, 1][f] : 0; // the side and back views lift a foot in turn
  const bob = act === "walk" && dir === 0 && !sit && f % 2 === 0 ? 1 : 0; // between strides, facing you
  const breathe = (act === "idle" || act === "pray" || act === "read" || act === "talk") && f % 2 === 1 ? 1 : 0;
  const lift = (act === "worship" || act === "clap" || act === "wave") && f % 2 === 1 ? 1 : 0; // a small lift in time
  const g = new Grid();
  if (act === "walk" && !sit && !pose && (dir === 2 || dir === 3)) {
    // from the side: the legs scissor from the hip (the far leg a shade darker), the body rises as they pass
    const fwd = dir === 3 ? 1 : -1, d = f % 2 === 0 ? 3 : 0, up = f % 2 === 1 ? 1 : 0;
    for (let y = 0; y < hip; y++) for (let x = 0; x < FW; x++) { const c = src.at(x, y); if (c) g.set(x, y - up, c); }
    const leg = (sign: number, dark: boolean, lift: boolean) => {
      for (let y = hip; y <= FOOT; y++) for (let x = 0; x < FW; x++) {
        const c = src.at(x, y); if (!c) continue;
        const t = (y - hip) / (FOOT - hip), dx = Math.round(sign * d * t) * fwd, dy = lift && y >= FOOT - 3 ? -1 : 0;
        g.set(x + dx, y + dy - up, dark ? shade(c, 0.78) : c);
      }
    };
    if (d === 0) leg(0, false, f === 1);
    else if (f === 0) { leg(1, true, false); leg(-1, false, false); }
    else { leg(-1, true, false); leg(1, false, false); }
    return g;
  }
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    const col = src.at(x, y); if (!col) continue;
    let ny = y;
    if (y < hip) ny += (breathe && y < hip - 1 ? 1 : 0) - (step !== 0 ? 1 : 0) - lift + (bob && y < hip - 1 ? 1 : 0);
    else if (step !== 0 && (step < 0 ? x < CX : x >= CX) && y <= FOOT) ny -= y >= FOOT - 5 ? 2 : 1; // one foot lifts
    if (sit) ny += 4;
    if (ny > FOOT && sit) continue; // sitting: the legs go under the seat
    if (g.at(x, ny) === null || y < hip) g.set(x, ny, col);
    // the planted leg stretches up to meet the lifted body, so no gap opens at the hips
    if (step !== 0 && y >= hip && y <= hip + 1 && ny === y && g.at(x, y - 1) === null) g.set(x, y - 1, col);
  }
  return g;
}
const CACHE = new Map<string, HTMLCanvasElement>();
/** one frame of a character: facing `dir`, doing `act` (frame `f`), standing or sitting */
export function frame(l: Look, dir: Dir, act: Act, f: number, sit = false): HTMLCanvasElement {
  if (FACING_YOU.includes(act) && (!sit || dir === 0)) dir = 0;
  else if (FACING_YOU.includes(act)) act = "idle";
  if (sit && act === "walk") act = "idle";
  f = ((f % 4) + 4) % 4;
  const key = `${KEYS.map((k) => l[k]).join(".")}|${dir}${act}${f}${sit ? 1 : 0}`;
  const hit = CACHE.get(key); if (hit) return hit;
  if (CACHE.size > 4000) CACHE.clear();
  const c = toCanvas(drawArt(l, dir, act, f, sit));
  CACHE.set(key, c);
  return c;
}

/** the sprite sheet (at full detail, `scale` times): rows walk down/up/left/right, then idle, sit, each act; four frames a row */
export const SHEET_ROWS: { label: string; dir: Dir; act: Act; sit?: boolean }[] = [
  { label: "Walk down", dir: 0, act: "walk" }, { label: "Walk up", dir: 1, act: "walk" }, { label: "Walk left", dir: 2, act: "walk" }, { label: "Walk right", dir: 3, act: "walk" },
  { label: "Idle", dir: 0, act: "idle" }, { label: "Sit", dir: 0, act: "idle", sit: true }, { label: "Talk", dir: 0, act: "talk" },
  { label: "Wave", dir: 0, act: "wave" }, { label: "Read", dir: 0, act: "read" }, { label: "Pray", dir: 0, act: "pray" },
  { label: "Worship", dir: 0, act: "worship" }, { label: "Clap", dir: 0, act: "clap" },
];
export function sheet(l: Look, scale = 1) {
  const c = document.createElement("canvas"); c.width = FW * 4 * scale; c.height = FH * SHEET_ROWS.length * scale;
  const x = c.getContext("2d")!; x.imageSmoothingEnabled = false;
  SHEET_ROWS.forEach((r, j) => { for (let i = 0; i < 4; i++) x.drawImage(frame(l, r.dir, r.act, i, r.sit), i * FW * scale, j * FH * scale, FW * scale, FH * scale); });
  return c;
}

/** a full figure at a whole-number scale */
export function figure(l: Look, dir: Dir, f: number, scale: number, act: Act = "walk", sit = false) {
  const src = frame(l, dir, act, f, sit);
  const c = document.createElement("canvas"); c.width = FW * scale; c.height = FH * scale;
  const x = c.getContext("2d")!; x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
/** the head and shoulders, [x, y, w, h] in pixels */
export const HEAD_CROP: [number, number, number, number] = [6, 2, 32, 32];
const HEADS = new Map<string, string>();
/** the head and shoulders as an image URL, for small pictures (chat, people lists) */
export function headURL(l: Look, size = 64, act: Act = "idle") {
  const key = KEYS.map((k) => l[k]).join(".") + size + act;
  const hit = HEADS.get(key); if (hit) return hit;
  const [x0, y0, w, h] = HEAD_CROP;
  const c = document.createElement("canvas"); c.width = size; c.height = size;
  const x = c.getContext("2d")!; x.imageSmoothingEnabled = false;
  const k = Math.max(1, Math.floor(size / w));
  x.drawImage(frame(l, 0, act, 0), x0, y0, w, h, (size - w * k) / 2, (size - h * k) / 2 + k, w * k, h * k);
  const url = c.toDataURL();
  HEADS.set(key, url);
  return url;
}
