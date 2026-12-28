/**
 * People's characters: the twenty-five the app's designer drew, from the front and from behind (public/people/1.webp to
 * 25.webp, with a head-and-shoulders picture beside each). Standing is the front drawing. Walking (1-walk.webp to
 * 25-walk.webp) is the same drawings with their own arms and legs moved: sixteen pictures of a whole stride seen from
 * the side, sixteen coming towards you, sixteen going away, and one standing with their back to you. For sitting, each has
 * a sheet (1-move.webp to 25-move.webp): the upper body turned a little to the side, and bent legs in the same colours
 * and shoes, one pair sitting and one kneeling. Another (1-hold.webp to 25-hold.webp) is that upper body holding an open
 * Bible, and with hands together in prayer, standing and sitting. A last picture (1-back.webp to 25-back.webp) is the
 * person from behind, for sitting facing away. Pictures from the side face right; facing left is the same picture
 * mirrored. What any other gesture means is shown by a small badge beside the head.
 *
 * A character is a Look, saved as JSON on the person's profile: which of the twenty-five it is.
 */
import moves from "./moves.json";

export type Look = { v: 4; c: number };
export type Dir = 0 | 1 | 2 | 3; // down (facing you), up, left, right
export const ACTS = ["idle", "walk", "wave", "read", "pray", "worship", "talk", "clap"] as const;
export type Act = (typeof ACTS)[number];
/** the ones you can do on purpose in a room, in order (keys 1 to 5) */
export const EMOTES: { act: Act; label: string }[] = [
  { act: "wave", label: "Wave" }, { act: "pray", label: "Pray" }, { act: "worship", label: "Worship" }, { act: "read", label: "Read" }, { act: "clap", label: "Clap" },
];

/** in the picture's own pixels: its size, the middle of the feet, the floor, the line just under the hands, and the gap between the legs */
type Cut = { name: string; w: number; h: number; ax: number; foot: number; cut: number; split: number };
export const PEOPLE: Cut[] = [
  { name: "Green cap", w: 218, h: 476, ax: 113, foot: 474, cut: 363, split: 107 },
  { name: "Teal hoodie", w: 219, h: 453, ax: 111, foot: 451, cut: 340, split: 105 },
  { name: "Blue sweater and round glasses", w: 212, h: 472, ax: 108, foot: 470, cut: 360, split: 102 },
  { name: "Striped rugby shirt", w: 219, h: 475, ax: 111, foot: 473, cut: 362, split: 105 },
  { name: "Cream headscarf", w: 228, h: 458, ax: 116, foot: 456, cut: 359, split: 110 },
  { name: "Burgundy cardigan and moustache", w: 202, h: 463, ax: 101, foot: 461, cut: 352, split: 95 },
  { name: "Braided ponytail and blue sweater", w: 215, h: 482, ax: 115, foot: 480, cut: 369, split: 109 },
  { name: "Green jacket", w: 204, h: 465, ax: 101, foot: 463, cut: 353, split: 95 },
  { name: "Pink sweater and purple glasses", w: 219, h: 453, ax: 112, foot: 451, cut: 340, split: 106 },
  { name: "Yellow cardigan and hair bun", w: 204, h: 448, ax: 103, foot: 446, cut: 336, split: 97 },
  { name: "Orange sweater", w: 214, h: 467, ax: 109, foot: 465, cut: 362, split: 103 },
  { name: "Green cardigan", w: 244, h: 458, ax: 127, foot: 456, cut: 353, split: 121 },
  { name: "Yellow hoodie and glasses", w: 216, h: 468, ax: 109, foot: 466, cut: 363, split: 103 },
  { name: "Blue overalls", w: 231, h: 486, ax: 129, foot: 484, cut: 378, split: 123 },
  { name: "Lilac sweater and buns", w: 264, h: 466, ax: 139, foot: 464, cut: 361, split: 133 },
  { name: "Navy beanie", w: 214, h: 468, ax: 107, foot: 466, cut: 357, split: 101 },
  { name: "Long braid", w: 212, h: 449, ax: 106, foot: 447, cut: 336, split: 100 },
  { name: "Orange hoodie and glasses", w: 215, h: 477, ax: 108, foot: 475, cut: 364, split: 102 },
  { name: "Yellow jacket", w: 234, h: 448, ax: 120, foot: 446, cut: 335, split: 114 },
  { name: "Purple T-shirt and headphones", w: 213, h: 473, ax: 107, foot: 471, cut: 362, split: 101 },
  { name: "Blue beanie and denim jacket", w: 221, h: 473, ax: 112, foot: 471, cut: 360, split: 106 },
  { name: "Braided ponytail and green sweater", w: 236, h: 474, ax: 133, foot: 472, cut: 361, split: 127 },
  { name: "Coral hoodie and purple glasses", w: 217, h: 476, ax: 113, foot: 474, cut: 364, split: 107 },
  { name: "Yellow cardigan and wavy hair", w: 248, h: 470, ax: 127, foot: 468, cut: 357, split: 121 },
  { name: "Purple jacket and headphones", w: 214, h: 467, ax: 110, foot: 465, cut: 355, split: 104 },
];
export const lookOf = (c: number): Look => ({ v: 4, c });
const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % PEOPLE.length; };
/** a steady character for someone who hasn't chosen */
export const lookFor = (id: string): Look => lookOf(hash(id));
/** a look from anywhere (the database, an older version of characters, nothing) that is always safe to draw */
export function cleanLook(v: unknown): Look | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (o.v === 4) return Number.isInteger(o.c) && (o.c as number) >= 0 && (o.c as number) < PEOPLE.length ? lookOf(o.c as number) : null;
  // someone who chose one of the earlier characters keeps a steady one of these until they choose again
  return o.v === 3 || o.v === 2 ? lookFor(Object.keys(o).sort().map((k) => k + o[k]).join()) : null;
}
export const faceSrc = (l: Look) => `/people/${l.c + 1}-face.webp`;

/* ───────────── drawing ───────────── */
/** how tall and wide a figure is in a room, in art pixels, with space for the badge */
export const FW = 60, FH = 56, FOOT = 51;
const K = 50 / 484; // picture pixels to art pixels: the tallest is 50 high
/** the sitting sheets: the size of a pair of legs, where the hips are in it, the size of an upper body, and for each person
 *  how far down the hips are when sitting and the lowest point of each pair (sitting, then kneeling) */
const { cell: [CW, CH], at: [HX, HY], body: [BW, BH], who: WHO, walk: W } = moves;
/** the holding sheets: one upper body's size, and where the gap between the legs and the line under the hands meet in it */
const GW = 290, GH = 400, GX = 150, GY = 389;
/** each picture at full, half, quarter and eighth size, so a small figure stays smooth */
const ART = new Map<string, CanvasImageSource[] | null>();
function art(name: string) {
  const hit = ART.get(name); if (hit !== undefined) return hit;
  ART.set(name, null);
  const img = new Image();
  img.onload = () => {
    const out: CanvasImageSource[] = [img], w = img.naturalWidth, h = img.naturalHeight; let prev: CanvasImageSource = img;
    for (const n of [2, 4, 8]) {
      const cv = document.createElement("canvas"); cv.width = Math.ceil(w / n); cv.height = Math.ceil(h / n);
      const x = cv.getContext("2d")!; x.imageSmoothingQuality = "high"; x.drawImage(prev, 0, 0, (w * 2) / n, (h * 2) / n, 0, 0, w / n, h / n);
      out.push(cv); prev = cv;
    }
    ART.set(name, out);
  };
  // a dropped connection: try again in a moment
  img.onerror = () => { window.setTimeout(() => ART.delete(name), 3000); };
  img.src = `/people/${name}.webp`;
  return null;
}
/** which way someone faces: walking up or down keeps the way they last faced */
const FACED = new Map<string, 1 | -1>();
export function facing(id: string, dir: Dir): 1 | -1 {
  if (dir === 2) FACED.set(id, -1); else if (dir === 3) FACED.set(id, 1);
  return FACED.get(id) ?? 1;
}

const BADGE: Partial<Record<Act, { d: string; col: string }>> = {
  wave: { col: "#c2571a", d: "M219.31,98.46A88,88,0,1,1,67.08,186.77h0L26.15,115.88a16,16,0,0,1,27.69-16L72.4,132a8,8,0,0,0,13.86-8L47,56A16,16,0,0,1,74.69,40L114,108a8,8,0,1,0,13.85-8l-30-52a16,16,0,0,1,27.71-16L166,102.12A48.25,48.25,0,0,0,152,136a47.59,47.59,0,0,0,9.6,28.8,8,8,0,1,0,12.79-9.61A32,32,0,0,1,181,110.26a8,8,0,0,0,2.17-10.43L171.71,80a16,16,0,0,1,27.71-16l19.89,34.46Zm-29.37-57A43.74,43.74,0,0,1,216.74,62l.33.57a8,8,0,0,0,13.86-8L230.6,54a59.64,59.64,0,0,0-36.54-28,8,8,0,0,0-4.12,15.46ZM79.58,225.72A103.58,103.58,0,0,1,53.93,196a8,8,0,0,0-13.86,8,119.56,119.56,0,0,0,29.6,34.28,8,8,0,0,0,9.91-12.56Z" },
  pray: { col: "#6b4fb3", d: "M235.32,180l-36.24-36.25L162.62,23.46A21.76,21.76,0,0,0,128,12.93,21.76,21.76,0,0,0,93.38,23.46L56.92,143.76,20.68,180a16,16,0,0,0,0,22.62l32.69,32.69a16,16,0,0,0,22.63,0L124.28,187a40.68,40.68,0,0,0,3.72-4.29,40.68,40.68,0,0,0,3.72,4.29L180,235.32a16,16,0,0,0,22.63,0l32.69-32.69A16,16,0,0,0,235.32,180ZM120,158.75a23.85,23.85,0,0,1-7,17L88.68,200,56,167.32l13.65-13.66a8,8,0,0,0,2-3.34l37-122.22A5.78,5.78,0,0,1,120,29.78Zm47.44,41.38L143,175.72a23.85,23.85,0,0,1-7-17v-129a5.78,5.78,0,0,1,11.31-1.68l37,122.22a8,8,0,0,0,2,3.34l14.49,14.49Z" },
  worship: { col: "#b7791f", d: "M216,104v48a88,88,0,0,1-176,0V64a16,16,0,0,1,32,0v56a8,8,0,0,0,16,0V32a16,16,0,0,1,32,0v80a8,8,0,0,0,16,0V48a16,16,0,0,1,32,0v80.67A48.08,48.08,0,0,0,128,176a8,8,0,0,0,16,0,32,32,0,0,1,32-32,8,8,0,0,0,8-8V104a16,16,0,0,1,32,0Z" },
  read: { col: "#2f6b3a", d: "M232,48H168a32,32,0,0,0-32,32v87.73a8.17,8.17,0,0,1-7.47,8.25,8,8,0,0,1-8.53-8V80A32,32,0,0,0,88,48H24a8,8,0,0,0-8,8V200a8,8,0,0,0,8,8H96a24,24,0,0,1,24,23.94,7.9,7.9,0,0,0,5.12,7.55A8,8,0,0,0,136,232a24,24,0,0,1,24-24h72a8,8,0,0,0,8-8V56A8,8,0,0,0,232,48ZM208,168H168.27a8.17,8.17,0,0,1-8.25-7.47,8,8,0,0,1,8-8.53h39.73a8.17,8.17,0,0,1,8.25,7.47A8,8,0,0,1,208,168Zm0-32H168.27a8.17,8.17,0,0,1-8.25-7.47,8,8,0,0,1,8-8.53h39.73a8.17,8.17,0,0,1,8.25,7.47A8,8,0,0,1,208,136Zm0-32H168.27A8.17,8.17,0,0,1,160,96.53,8,8,0,0,1,168,88h39.73A8.17,8.17,0,0,1,216,95.47,8,8,0,0,1,208,104Z" },
  clap: { col: "#b83a5b", d: "M188.87,65A18,18,0,0,0,157.62,83L133.36,41a18,18,0,0,0-31.22,18L96.4,49A18,18,0,0,0,65.18,67l3.34,5.77A26,26,0,0,0,39.74,111l3,5.2A26,26,0,0,0,23.5,155l35.27,61a80.14,80.14,0,0,0,149.52-39.57A71.92,71.92,0,0,0,210,101.58Zm1.2,127.56A64.12,64.12,0,0,1,72.65,208L37.38,147a10,10,0,0,1,17.34-10L75,172a8,8,0,0,0,13.87-8L53.62,103A10,10,0,0,1,71,93l31.81,55a8,8,0,0,0,13.87-8l-26-45a10,10,0,0,1,17.35-10l36.5,63a8,8,0,0,0,13.87-8l-12.6-21.75A10,10,0,0,1,163.44,109l20.22,35A63.52,63.52,0,0,1,190.07,192.57ZM160.22,24V8a8,8,0,0,1,16,0V24a8,8,0,0,1-16,0Zm33.22,6,8-13.1a8,8,0,0,1,13.68,8.33l-8,13.11a8,8,0,0,1-6.84,3.83A8,8,0,0,1,193.44,30Zm45,33.66-15.05,4.85a8.15,8.15,0,0,1-2.46.39,8,8,0,0,1-2.46-15.62l15.06-4.85a8,8,0,1,1,4.91,15.23Z" },
};
/** the pictures from behind: their size, and where the middle of the seat is in them */
const VW = 276, VH = 424, VX = 138, VY = 416;
/** sitting, how far the feet come forward of the seat (down) and the hips go back */
const LOW = 16, BACK = -14;
/** how far a whole stride (two steps) carries someone, in art pixels: at this rate a planted foot stays where it is */
export const STRIDE = W.stride * K;
/** where in a stride someone sets off: on one leg, the closest to standing */
export const SET_OFF = 0.2;
const PATHS = new Map<Act, Path2D>();

/**
 * Draws a figure with its feet at (x, y), in art pixels. `t` is the time in ms (0 for someone who asked for less
 * motion): it drives the gestures. `stride` is how far through a stride the walk is, in whole strides. `pose` is front or
 * back for someone walking towards you or away (otherwise they are seen from the side), and back for someone standing or
 * sitting facing away (sitting, (x, y) is then where they rest on the seat); or kneeling.
 */
export function drawPerson(ctx: CanvasRenderingContext2D, l: Look, x: number, y: number, { face = 1, act = "idle", t = 0, stride = t / 460, sit = false, pose, plain = false }: { /** no badge beside the head */ plain?: boolean; face?: 1 | -1; act?: Act; t?: number; stride?: number; sit?: boolean; pose?: "kneel" | "front" | "back" }) {
  if (sit && act === "walk") act = "idle";
  const p = PEOPLE[l.c], a = art(`${l.c + 1}`), sheet = art(`${l.c + 1}-move`), behind = pose === "back" && sit ? art(`${l.c + 1}-back`) : null, kneel = pose === "kneel";
  const held = !(sit && pose === "back") && (act === "read" || act === "pray") ? art(`${l.c + 1}-hold`) : null;
  if (!p || !a) return;
  const m = ctx.getTransform(), size = Math.hypot(m.a, m.b) * K; // screen pixels to a picture pixel
  let n = 0; while (n < a.length - 1 && size <= 1 / 2 ** (n + 1)) n++;
  const q = 1 / 2 ** n;
  const part = (src: CanvasImageSource[], sx: number, sy: number, w: number, h: number, dx = sx, dy = sy) => ctx.drawImage(src[n], sx * q, sy * q, w * q, h * q, dx, dy, w, h);
  const s = (ms: number) => (t ? Math.sin((t / ms) * Math.PI * 2) : 0);
  const away = !sit && pose === "back" && act === "idle";
  const walk = (act === "walk" && t) || away ? art(`${l.c + 1}-walk`) : null;
  if (walk) {
    // a whole picture for each moment of the stride: from the side, towards you, and away; the last row is standing with their back to you
    const i = away ? 0 : ((Math.floor(stride * W.n) % W.n) + W.n) % W.n, [w, h] = W.cell, view = pose === "back" ? 2 : pose === "front" ? 1 : 0;
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.translate(x, y); ctx.scale(K * (view ? 1 : face), K);
    ctx.drawImage(walk[Math.min(n, walk.length - 1)], (i % 8) * w * q, (away ? 6 : view * 2 + (i >> 3)) * h * q, w * q, h * q, -W.at, -W.floor[l.c][view], w / W.scale, h / W.scale);
    ctx.restore(); return;
  }
  // how the upper body leans, lifts and breathes
  let lean = 0, up = 0, grow = 1;
  if (act === "wave") lean = 0.045 * s(620);
  else if (act === "worship") { lean = 0.045 * s(2400); up = 3 + 3 * s(1200); }
  else if (act === "pray") lean = 0.05 + 0.008 * s(2800);
  else if (act === "read") lean = 0.03 + 0.008 * s(3200);
  else if (act === "clap") { up = 3 + 3 * s(300); }
  else if (act === "talk") { lean = 0.016 * s(700); grow = 1 + 0.008 * s(350); }
  else grow = 1 + 0.006 * s(2600);
  // the legs, when they are not as drawn: kneeling or sitting, with the body resting on them
  const step = kneel ? 1 : sit ? 0 : -1;
  const bent = step >= 0 ? sheet : null, me = WHO[l.c];
  const hips = sit ? me[0] : p.cut - 66, drop = bent ? p.foot + (kneel ? 4 : sit ? LOW : 0) - hips - me[step + 1] : 0;

  const holds = sit && !bent ? null : held;

  const badge = () => {
    if (plain) return;
    const b = BADGE[act]; if (!b || holds) return;
    let d = PATHS.get(act); if (!d) { d = new Path2D(b.d); PATHS.set(act, d); }
    ctx.save();
    ctx.translate(x + face * 18, y - (behind ? 37 : sit ? 42 : 45) + 0.6 * s(1600));
    ctx.fillStyle = "rgba(20,12,10,.2)"; ctx.beginPath(); ctx.arc(0, 0.7, 6.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fffaf2"; ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, Math.PI * 2); ctx.fill();
    if (act === "wave") ctx.rotate(0.3 * s(620));
    const z = (8.4 / 256) * (act === "clap" ? 1 + 0.1 * s(300) : 1);
    ctx.scale(z, z); ctx.translate(-128, -128); ctx.fillStyle = b.col; ctx.fill(d);
    ctx.restore();
  };

  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  // the front drawing is never mirrored: hair and pockets stay on their own side
  ctx.translate(x, y); ctx.scale(K * (sit || held || behind ? face : 1), K); ctx.translate(-p.ax, -p.foot);
  if (behind) {
    // from behind there is no lap or hands to see: the whole of them is one picture
    ctx.translate(p.ax, p.foot - up); ctx.rotate(act === "pray" || act === "read" ? 0 : lean * 0.7); ctx.scale(1, grow);
    part(behind, 0, 0, VW, VH, -VX, -VY);
    ctx.restore(); badge(); return;
  }
  if (bent) {
    ctx.translate(sit ? BACK : 0, drop);
    part(bent, step * CW, BH, CW, CH - 5, p.split - 2 - HX, hips);
  } else { const from = holds ? p.cut : p.cut - 14; part(a, 0, from, p.w, p.h - from); }
  const turn = sit ? me[0] + 20 : p.cut;
  ctx.translate(p.ax, turn - up); ctx.rotate(lean); ctx.scale(1, grow); ctx.translate(-p.ax, -turn);
  if (holds) part(holds, act === "pray" ? GW : 0, sit ? GH : 0, GW - 1, GH - 1, p.split - GX, p.cut - GY);
  else if (bent) part(bent, 0, 0, Math.min(p.w, BW), BH, 0, 0); else part(a, 0, 0, p.w, p.cut);
  ctx.restore();

  badge();
}
