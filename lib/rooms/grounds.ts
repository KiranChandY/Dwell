/**
 * The grounds round the indoor rooms, so each building stands somewhere you can walk out into:
 *  - the chapel in a walled churchyard: a lawn, a forecourt with benches, a row of cypresses behind
 *  - the house church by the sea: a front garden with a picket fence, lawns down the sides, and a beach at the
 *    back with fishing boats, a little jetty and a fire with log seats on the sand
 * The room itself is built on its own plan and set into the bigger one. Original art (docs/animation-style.md).
 */
import { Plan, T, sprite } from "../roomplan";
import { ramp, shade, mix, fill, box, rr, ell, shadow, shadowRect, grass, slabs, gravel, hash, vnoise, dith, type Img, type Mask } from "../roomkit";
import { roundTree, oliveTree, cypress, stone, GREEN, DEEP, OLIVE } from "../gardenart";
import { lamp, bench, flowerBed } from "./garden";
import { chapel } from "./chapel";
import { house } from "./house";

const edge = (n: number) => { const r = n & 255, g = (n >> 8) & 255, b = (n >> 16) & 255; return mix(mix(`#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`, "#1a1022", 0.45), "#20203f", 0.3); };
const WOOD = ramp("#9a6a40"), PALE = ramp("#efe9dc"), STONE = ramp("#bfb6a4");

/** builds a room on its own plan and sets it into the grounds at tile (tx, ty) */
function embed(o: Plan, build: (p: Plan) => void, w: number, h: number, tx: number, ty: number) {
  const i = new Plan(w, h); build(i);
  const ox = tx * T, oy = ty * T;
  o.stamp(i.bg.canvas(), ox, oy);
  for (const t of i.things) o.things.push({ ...t, x: t.x + ox, y: t.y + oy, sortY: t.sortY + oy });
  for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) o.solid[(ty + j) * o.w + tx + k] = i.solid[j * w + k];
  for (const [key, d] of Object.entries(i.seats)) { const [a, b] = key.split(",").map(Number); o.seat(a + tx, b + ty, d); }
  for (const s of i.spots) o.spots.push({ ...s, tx: s.tx + tx, ty: s.ty + ty });
  for (const g of i.glows) o.glows.push({ ...g, x: g.x + ox, y: g.y + oy });
  for (const b of i.beams) o.beams.push({ ...b, pts: b.pts.map(([x, y]) => [x + ox, y + oy] as [number, number]) });
  const shift = (f: (x: CanvasRenderingContext2D, t: number) => void) => (x: CanvasRenderingContext2D, t: number) => { x.save(); x.translate(ox, oy); f(x, t); x.restore(); };
  i.anims.forEach((f) => o.anims.push(shift(f))); i.overs.forEach((f) => o.overs.push(shift(f)));
  return { ox, oy, W: w * T, H: h * T };
}
/** the top of the building's outer wall and its hard shadow on the ground (light from the top left) */
function shell(o: Plan, b: { ox: number; oy: number; W: number; H: number }, cap: string, line: string, door: [number, number]) {
  const { bg } = o;
  for (let x = b.ox; x < b.ox + b.W; x++) for (let j = 1; j <= 8; j++) bg.set(x, b.oy - j, j === 8 ? line : j === 7 ? shade(cap, 0.25) : (x + j) % 9 === 0 ? shade(cap, -0.1) : cap);
  for (let x = b.ox - 1; x <= b.ox + b.W; x++) bg.set(x, b.oy - 9, line);
  for (let y = b.oy - 9; y < b.oy + b.H; y++) { bg.set(b.ox - 1, y, line); bg.set(b.ox + b.W, y, line); }
  for (let x = b.ox - 1; x <= b.ox + b.W; x++) if (x < b.ox + door[0] || x >= b.ox + door[1]) bg.set(x, b.oy + b.H, line);
  // shadow to the right and below
  for (let y = b.oy - 4; y < b.oy + b.H + 8; y++) for (let x = b.ox + b.W + 1; x < b.ox + b.W + 9; x++) if (dith(x, y, 1 - (x - b.ox - b.W) / 9)) bg.blend(x, y, "#10202a", 0.28);
  for (let y = b.oy + b.H + 1; y < b.oy + b.H + 7; y++) for (let x = b.ox + 4; x < b.ox + b.W + 1; x++) if ((x < b.ox + door[0] || x >= b.ox + door[1]) && dith(x, y, 1 - (y - b.oy - b.H) / 7)) bg.blend(x, y, "#10202a", 0.26);
}
const treeAt = (o: Plan, t: { img: Img; ox: number; oy: number }, x: number, y: number, solid = true) => { o.put(t.img, x - t.ox, y - t.oy, y); if (solid) o.block(Math.floor(x / T), Math.floor((y - 4) / T)); };
function benchAt(o: Plan, tx: number, row: number, len: number, dir: "up" | "down") {
  const b = bench(len, dir), x = tx * T;
  if (dir === "up") { o.put(b.seat, x, row * T + 2, row * T + 2); o.put(b.back, x, row * T + 12, row * T + 30, true); }
  else { o.put(b.back, x, row * T - 4, row * T - 2); o.put(b.seat, x, row * T + 2, row * T + 2); }
  for (let i = Math.floor(tx); i < Math.floor(tx) + len; i++) o.seat(i, row, dir === "up" ? 1 : 0);
}
function lampAt(o: Plan, x: number, y: number) { o.put(lamp(), x * T - 7, y * T - 42, y * T); o.block(Math.floor(x), Math.floor(y - 0.2)); o.glow(x * T, y * T - 34, 26, "#ffcf7a", 0.3, true); }

/* ───────────── the churchyard ───────────── */
export const CHURCHYARD: [number, number] = [58, 52];
export function churchyard(o: Plan) {
  const { W, H, bg } = o;
  o.outside = "#2f5527";
  const CX = 9, CY = 6; // where the chapel sits
  const AX0 = (CX + 18.5) * T, AX1 = (CX + 21.5) * T; // its door
  const fore: Mask = (x, y) => x >= 19 * T && x < 39 * T && y >= 40 * T + 4 && y < 46 * T;
  const walk: Mask = (x, y) => x >= AX0 - 8 && x < AX1 + 8 && y >= 40 * T && y < H - 12;
  const sideWalk: Mask = (x, y) => (Math.abs(y - 43 * T) < 10 && ((x > 4 * T && x < 19 * T) || (x >= 39 * T && x < 54 * T))) || (Math.abs(x - 4.6 * T) < 10 && y > 10 * T && y < 43 * T + 10) || (Math.abs(x - 53.4 * T) < 10 && y > 10 * T && y < 43 * T + 10);
  const wallBand = (x: number, y: number) => x < 12 || y < 12 || x >= W - 12 || (y >= H - 12 && !(x >= AX0 - 8 && x < AX1 + 8));
  grass(bg, () => true, 21, ["#5a9a40", "#62a245", "#6aa94a", "#548f3c", "#7dba52"]);
  gravel(bg, (x, y) => sideWalk(x, y) && !fore(x, y), 7);
  slabs(bg, (x, y) => fore(x, y) || walk(x, y), 16, 12, ["#cfc6b4", "#c6bca8", "#d8d0bf"], "#988e7c", 9);
  // the low churchyard wall: a stone cap on all four sides, open at the gate
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!wallBand(x, y)) continue;
    const e = Math.min(x, y, W - 1 - x, H - 1 - y), row = Math.floor(y / 6), blk = Math.floor((x + (row % 2) * 5) / 10);
    let c = hash(blk, row, 3) > 0.5 ? "#b8ae9b" : "#aea490";
    if (y % 6 === 0 || (x + (row % 2) * 5) % 10 === 0) c = "#8c836f";
    if (e === 11) c = "#6e6555"; else if (e === 10) c = "#d2c9b6";
    bg.set(x, y, c);
  }
  for (let x = 12; x < W - 12; x++) for (let j = 0; j < 5; j++) if (dith(x, j, 1 - j / 5)) bg.blend(x, 12 + j, "#16301a", 0.25);
  for (let y = 12; y < H - 12; y++) for (let j = 0; j < 5; j++) if (dith(j, y, 1 - j / 5)) bg.blend(12 + j, y, "#16301a", 0.25);
  for (let ty = 0; ty < o.h; ty++) for (let tx = 0; tx < o.w; tx++) if (tx === 0 || ty === 0 || tx === o.w - 1 || (ty === o.h - 1 && !(tx * T + 8 >= AX0 && tx * T + 8 < AX1))) o.block(tx, ty);

  const b = embed(o, chapel, 40, 34, CX, CY);
  // the doorway: a stone threshold and two steps down to the forecourt
  for (let y = b.oy + 32 * T + 6; y < b.oy + 34 * T; y++) for (let x = AX0; x < AX1; x++) bg.set(x, y, (y - b.oy) % 9 === 0 ? "#7a7060" : (y - b.oy) % 9 === 1 ? "#d8d0bf" : "#b9b09e");
  shell(o, b, "#8a8070", "#3f382f", [18.5 * T, 21.5 * T]);

  // behind: a row of cypresses along the wall
  for (let k = 0; k < 7; k++) treeAt(o, cypress(k + 3), (13 + k * 5.4) * T, 4.6 * T);
  // the sides: olives and a seat each side, on the gravel walks round the chapel
  treeAt(o, oliveTree(19, 21), 3.6 * T, 18 * T); treeAt(o, roundTree(24, GREEN, 22), 3.4 * T, 33 * T);
  treeAt(o, roundTree(25, DEEP, 23), 54.6 * T, 16.4 * T); treeAt(o, oliveTree(18, 24), 54.4 * T, 31 * T);
  benchAt(o, 6.2, 25, 2, "down"); benchAt(o, 50.4, 24, 2, "down");
  // the forecourt: benches facing in, olive trees, lamps, beds of flowers against the chapel front
  benchAt(o, 21, 44, 3, "up"); benchAt(o, 34, 44, 3, "up");
  treeAt(o, oliveTree(20, 25), 16.4 * T, 45.6 * T); treeAt(o, oliveTree(19, 26), 42 * T, 45.6 * T);
  for (const x of [26.6, 32.4]) lampAt(o, x, 46);
  for (const x of [13, 45.6]) { const f = flowerBed(); o.put(f, x * T - 22, 40.4 * T - 6, 40.4 * T + 16); o.block(Math.floor(x) - 1, 40, 2, 2); }
  // by the gate
  for (const [x, y] of [[22, 49.4], [37.4, 49.8]]) { const s = stone(12, 9, x, true); o.put(s, x * T, y * T, y * T + 9); }
  o.spawn = [CX + 20, CY + 35];
}

/* ───────────── the house by the sea ───────────── */
export const SEASIDE: [number, number] = [60, 58];
function palm(seed: number): { img: Img; ox: number; oy: number } {
  const w = 64, h = 84, img = sprite(w, h, (r) => {
    shadow(r, 40, 79, 16, 4, 0.28);
    const lean = (hash(seed, 1, 3) - 0.5) * 14;
    for (let j = 0; j < 58; j++) { const t = j / 58, x = 32 + lean * t * t; for (let i = -3; i <= 3; i++) r.set(x + i, 80 - j, i < -1 ? "#c39a62" : i > 1 ? "#7a5a34" : j % 5 === 0 ? "#8a6a40" : "#a8804e"); }
    const tx = 32 + lean, ty = 22;
    for (let f = 0; f < 9; f++) {
      const a = (f / 9) * Math.PI * 2 + hash(seed, f, 4) * 0.4, len = 22 + hash(seed, f, 5) * 8;
      for (let s = 0; s < len; s++) {
        const t = s / len, x = tx + Math.cos(a) * s, y = ty + Math.sin(a) * s * 0.7 + t * t * 10;
        const top = Math.sin(a) < 0;
        for (let q = -3; q <= 3; q++) { if (Math.abs(q) > 3 * (1 - t) + 0.5) continue; r.set(x - Math.sin(a) * q * 0.6, y + Math.cos(a) * q * 0.6, q < 0 ? (top ? "#7cc25a" : "#5aa346") : top ? "#4f9a40" : "#3a7a33"); }
      }
    }
    fill(r, tx - 5, ty - 3, 10, 8, ell(10, 8), ramp("#6b8a3a"));
    for (const [dx, dy] of [[-3, 3], [2, 4], [0, 5]]) fill(r, tx + dx - 2, ty + dy - 2, 5, 5, ell(5, 5), ramp("#7a5232"));
  }, edge);
  return { img, ox: 32, oy: 80 };
}
function boat(w: number, h: number, seed: number): Img { // a wooden fishing boat seen from above, oars across it
  return sprite(w, h + 6, (r) => {
    shadow(r, w / 2 + 3, h - 2, w / 2 - 2, h / 3, 0.25);
    const hull = (i: number, j: number) => { const u = (i + 0.5) / w * 2 - 1, v = (j + 0.5) / h * 2 - 1; return v * v + Math.pow(Math.abs(u), 2.4) <= 1; };
    fill(r, 0, 0, w, h, hull, ramp(seed % 2 ? "#3f7ab0" : "#b8563e"));
    const inner = (i: number, j: number) => hull(i + 3, j + 3) && hull(i + 3 + 0, j + 3) && (() => { const u = (i + 3.5) / w * 2 - 1, v = (j + 3.5) / h * 2 - 1; return v * v * 1.5 + Math.pow(Math.abs(u) * 1.12, 2.4) <= 1; })();
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inner(i - 3, j - 3)) r.set(i, j, (j % 5 === 0) ? "#8a5a32" : "#b07a48");
    for (const x of [w * 0.35, w * 0.65]) r.rect(Math.round(x), 2, 3, h - 4, "#d9a46b");
    r.rect(Math.round(w * 0.2), Math.round(h / 2) - 1, Math.round(w * 0.6), 2, "#e9d6a6"); // an oar
    for (let k = 0; k < 14; k++) r.set(w * 0.72 + hash(k, 1, seed) * 8, h * 0.3 + hash(k, 2, seed) * h * 0.4, k % 3 ? "#d8cfb2" : "#a89c7a"); // a folded net
  }, edge);
}
function logSeat(vertical: boolean): Img { return vertical ? sprite(12, 30, (r) => { shadowRect(r, 2, 24, 11, 5); fill(r, 0, 0, 12, 28, rr(12, 28, 5), ramp("#8a5a34")); fill(r, 2, 1, 8, 6, ell(8, 6), ramp("#d9a46b")); }, edge) : sprite(34, 14, (r) => { shadowRect(r, 2, 9, 32, 5); fill(r, 0, 0, 34, 12, rr(34, 12, 5), ramp("#8a5a34")); fill(r, 1, 2, 6, 8, ell(6, 8), ramp("#d9a46b")); for (let i = 10; i < 30; i += 5) r.set(i, 3, "#a8733f"); }, edge); }
function picket(w: number): Img {
  return sprite(w, 22, (r) => {
    shadowRect(r, 0, 17, w, 5, 0.22);
    r.rect(0, 8, w, 3, "#d9d2c2"); r.rect(0, 14, w, 3, "#d9d2c2");
    for (let x = 1; x < w - 3; x += 6) { fill(r, x, 0, 4, 20, (i, j) => j >= Math.abs(i - 1.5) * 0.8 && j < 20, PALE); }
  }, edge);
}
function mailbox(): Img { return sprite(14, 32, (r) => { shadow(r, 8, 29, 6, 2); r.rect(6, 12, 3, 18, "#6b4426"); box(r, 0, 2, 14, 6, 6, ramp("#3f7ab0"), 3); r.rect(13, 3, 1, 5, "#d8433a"); }, edge); }
function towel(c: string): Img { return sprite(18, 30, (r) => { fill(r, 0, 0, 18, 30, rr(18, 30, 1), ramp(c), { flat: true }); for (let j = 3; j < 30; j += 6) r.rect(1, j, 16, 2, "#f6f1e6"); }); }
function umbrella(): Img {
  return sprite(50, 62, (r) => {
    shadow(r, 30, 52, 18, 6, 0.22); r.rect(24, 22, 2, 36, "#e9e1cf");
    for (let j = 0; j < 30; j++) for (let i = 0; i < 50; i++) {
      const dx = i - 24.5, dy = (j - 15) * 1.6; if (dx * dx + dy * dy > 24 * 24) continue;
      const a = Math.atan2(dy, dx), seg = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8);
      r.set(i, j, seg % 2 ? (dy < 0 ? "#f6f1e6" : "#e3dccb") : dy < 0 ? "#e87a52" : "#cf6442");
    }
    fill(r, 22, 12, 5, 5, ell(5, 5), ramp("#e9e1cf"));
  }, edge);
}

export function seaside(o: Plan) {
  const { W, H, bg } = o;
  o.outside = "#2f5527";
  const HX = 8, HY = 16; // where the house sits
  const DX0 = (HX + 20) * T, DX1 = (HX + 23) * T; // its front door
  const shoreY = (x: number) => 6.2 * T + Math.sin(x / 70) * 10 + Math.sin(x / 23 + 1) * 4;
  const sandEnd = (x: number) => 12.6 * T + Math.sin(x / 90 + 2) * 8 + vnoise(x / 30, 1, 5) * 10;
  const sea: Mask = (x, y) => y < shoreY(x);
  const sand: Mask = (x, y) => !sea(x, y) && y < sandEnd(x);
  const DK0 = 44 * T, DK1 = 46 * T; // the jetty

  // the lawns, then the beach and the sea
  grass(bg, (x, y) => !sea(x, y) && !sand(x, y), 31, ["#5a9a40", "#62a245", "#6aa94a", "#548f3c", "#7dba52"]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (sea(x, y)) {
      const d = shoreY(x) - y, n = dith(x, y, Math.min(1, (d % 18) / 18));
      const c = d < 3 ? "#e9f6f0" : d < 6 ? "#b9e6df" : d < 18 ? (n ? "#8ed3cf" : "#7cc8c8") : d < 46 ? (dith(x, y, (d - 18) / 28) ? "#4fa9bf" : "#6ab9c6") : dith(x, y, Math.min(1, (d - 46) / 30)) ? "#3a8fb0" : "#4fa9bf";
      bg.set(x, y, c);
      if (d > 20 && hash(Math.floor(x / 6), y, 3) > 0.94 && x % 6 < 4) bg.set(x, y, "#a9ddde");
    } else if (sand(x, y)) {
      const d = y - shoreY(x), e = sandEnd(x) - y;
      let c = d < 7 ? (dith(x, y, d / 7) ? "#dcbf86" : "#c9a872") : hash(x, y, 9) > 0.96 ? "#d8bd88" : vnoise(x / 9, y / 4, 6) > 0.6 ? "#efd9a8" : "#e8cf9a";
      if ((y + Math.round(Math.sin(x / 9) * 2)) % 9 === 0 && d > 10 && e > 6) c = "#dcc28c"; // ripples blown into the sand
      if (e < 3) c = dith(x, y, e / 3) ? "#d9c48e" : "#8fb05a";
      bg.set(x, y, c);
    }
  }
  // shells and starfish on the sand
  for (let k = 0; k < 26; k++) { const x = Math.floor(hash(k, 1, 61) * W), y = Math.floor(shoreY(x) + 10 + hash(k, 2, 61) * (sandEnd(x) - shoreY(x) - 16)); if (k % 4 === 0) { for (const [dx, dy] of [[0, -2], [-2, 0], [2, 0], [-1, 2], [1, 2], [0, 0]]) bg.set(x + dx, y + dy, "#e0823e"); } else { bg.set(x, y, "#f6efe2"); bg.set(x + 1, y, "#e9dcc6"); bg.set(x, y + 1, "#d2c2a6"); } }
  // the sea is solid, and so is the lawn's edge round the house
  for (let ty = 0; ty < o.h; ty++) for (let tx = 0; tx < o.w; tx++) if (sea(tx * T + 8, ty * T + 10)) o.block(tx, ty);
  for (let ty = 0; ty < o.h; ty++) { o.block(0, ty); o.block(o.w - 1, ty); }

  // paths: from the front door to the gate, and round both sides of the house down to the beach
  const front: Mask = (x, y) => x >= DX0 - 6 && x < DX1 + 6 && y >= (HY + 32) * T && y < H - 18;
  const round_: Mask = (x, y) => !sea(x, y) && !sand(x, y) && ((Math.abs(x - 4 * T - Math.sin(y / 60) * 6) < 11 && y < 51 * T) || (Math.abs(x - 56 * T - Math.sin(y / 50) * 6) < 11 && y < 51 * T) || (Math.abs(y - 51 * T) < 11 && ((x > 4 * T && x < DX0) || (x >= DX1 && x < 56 * T))));
  slabs(bg, front, 16, 12, ["#cfc6b4", "#c6bca8", "#d8d0bf"], "#988e7c", 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (round_(x, y) && !front(x, y)) { const n = hash(Math.floor(x / 9), Math.floor(y / 7), 8); bg.set(x, y, (x % 9 === 0 || y % 7 === 0) ? "#a99a80" : n > 0.5 ? "#d6c7a6" : "#cdbd9b"); }

  const b = embed(o, house, 44, 32, HX, HY);
  for (let y = b.oy + 31 * T + 4; y < b.oy + 32 * T; y++) for (let x = DX0; x < DX1; x++) bg.set(x, y, (y - b.oy) % 6 === 0 ? "#7a5233" : "#a8733f"); // the doorstep
  shell(o, b, "#b9a68a", "#3f3226", [20 * T, 23 * T]);

  // the beach: the jetty and a boat tied to it, another drawn up on the sand, a fire with log seats, palms, an umbrella
  const jy0 = 1.4 * T, jy1 = shoreY((DK0 + DK1) / 2) + 14;
  o.stamp(sprite(DK1 - DK0 + 8, jy1 - jy0 + 8, (r) => {
    shadowRect(r, 6, 6, DK1 - DK0 + 2, jy1 - jy0, 0.3);
    for (let j = 0; j < jy1 - jy0; j++) for (let i = 0; i < DK1 - DK0; i++) r.set(i, j, j % 6 === 0 ? "#6b4426" : i === 0 || i === DK1 - DK0 - 1 ? "#7a5232" : hash(i >> 3, Math.floor(j / 6), 4) > 0.5 ? "#b88a58" : "#a87a4a");
    for (const [x, y] of [[-2, 4], [DK1 - DK0 - 2, 4], [-2, 34], [DK1 - DK0 - 2, 34], [-2, 64], [DK1 - DK0 - 2, 64]]) r.rect(x, y, 4, 5, "#5a3a20");
  }), DK0, jy0);
  for (let ty = Math.floor(jy0 / T); ty <= Math.floor(jy1 / T); ty++) o.open(44, ty, 2, 1);
  o.put(boat(26, 54, 1), DK1 + 8, 1.6 * T, 5 * T);
  o.put(boat(56, 26, 2), 11 * T, 8.2 * T, 10 * T);
  o.block(11, 8, 4, 2);
  const FX = 28.5 * T, FY = 9.8 * T; // the fire
  o.put(sprite(30, 22, (r) => { shadow(r, 15, 14, 14, 6, 0.2); for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; fill(r, 11 + Math.cos(a) * 11, 7 + Math.sin(a) * 6, 7, 6, ell(7, 6), STONE); } fill(r, 9, 7, 12, 6, rr(12, 6, 2), ramp("#3a2a20")); r.rect(9, 9, 12, 2, "#6b4426"); r.rect(12, 6, 3, 8, "#7a5232"); }), FX - 15, FY - 10, FY + 6);
  o.block(28, 9);
  o.overs.push((x, t) => { for (let k = 0; k < 5; k++) { const h0 = 5 + ((Math.sin(t / (80 + k * 13) + k * 2) + 1) / 2) * 7; x.fillStyle = k % 2 ? "#ffb347" : "#e0602a"; x.fillRect(FX - 6 + k * 3, FY - 2 - h0, 2, h0); } x.fillStyle = "#fff0a6"; x.fillRect(FX - 1, FY - 5, 2, 2); });
  o.glow(FX, FY - 4, 44, "#ff9f4a", 0.2, true);
  o.put(logSeat(false), FX - 17, FY - 30, FY - 18); o.seat(27, 8, 0); o.seat(28, 8, 0);
  o.put(logSeat(false), FX - 17, FY + 18, FY + 30); o.seat(27, 11, 1); o.seat(28, 11, 1);
  o.put(logSeat(true), FX - 44, FY - 16, FY + 12); o.seat(26, 9, 3);
  o.put(logSeat(true), FX + 32, FY - 16, FY + 12); o.seat(30, 9, 2);
  for (const [x, y, s] of [[3.6, 11.6, 1], [19.6, 9.4, 2], [37.6, 11.2, 3], [55.6, 12.2, 4]] as [number, number, number][]) treeAt(o, palm(s), x * T, y * T);
  o.put(umbrella(), 48 * T, 7.6 * T, 10.4 * T); o.block(49, 9);
  o.stamp(towel("#3f7ab0"), 46.2 * T, 9 * T); o.stamp(towel("#e8b24a"), 51.4 * T, 9 * T);
  for (const [x, y] of [[7.4, 7.2], [53.6, 6.8], [33.6, 6.9]]) { const s = stone(14, 10, x + y, false); o.put(s, x * T, y * T, y * T + 10); o.block(Math.floor(x), Math.floor(y)); }

  // the front garden: a picket fence with a gate, a tree each side, a bench, a mailbox, beds under the windows
  for (const [x0, x1] of [[1 * T, DX0 - 4], [DX1 + 4, W - T]]) { o.put(picket(x1 - x0), x0, H - 2 * T + 2, H - T + 4); for (let tx = Math.floor(x0 / T); tx < Math.ceil(x1 / T); tx++) o.block(tx, o.h - 2); }
  for (let tx = 0; tx < o.w; tx++) o.block(tx, o.h - 1);
  for (const x of [DX0 - 18, DX1 + 4]) lampAt(o, (x + 7) / T, (H - 2 * T + 6) / T);
  treeAt(o, roundTree(26, GREEN, 41), 14 * T, 53.4 * T); treeAt(o, roundTree(24, DEEP, 42), 47 * T, 53.6 * T);
  benchAt(o, 38.4, 53, 3, "up");
  o.put(mailbox(), DX1 + 1.6 * T, 53.6 * T, 55.4 * T); o.block(Math.floor((DX1 + 1.6 * T) / T), 55);
  for (const x of [HX + 4, HX + 38]) { const f = flowerBed(); o.put(f, x * T - 22, 48.2 * T, 48.2 * T + 22); o.block(x - 1, 48, 3, 2); }
  // the sides: a tree and a seat each side, looking toward the sea
  treeAt(o, oliveTree(18, 43), 2.6 * T, 32 * T); treeAt(o, roundTree(22, OLIVE, 44), 57.4 * T, 27 * T);
  benchAt(o, 5.6, 18, 2, "down"); benchAt(o, 53, 18, 2, "down");
  o.spawn = [HX + 21, HY + 33];
}
