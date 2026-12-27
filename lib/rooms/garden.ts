/**
 * The prayer garden: a walled park in a wood, laid out like a real garden.
 *  - a raised terrace along the top, held up by a cut-stone wall with broad steps; on it the prayer wall
 *    with notes tucked between its stones, cypresses either side, kneelers, and an olive grove (Luke 22:39)
 *  - a spring in the woods that runs across the terrace, falls over the wall in a little cascade, winds
 *    under a wooden footbridge and fills a koi pond with a deck
 *  - a brick plaza in rings at the centre with the reading stone and four benches, flower beds round it
 *  - an herb garden of raised beds round an old stone well (John 4:6)
 *  - a gate between stone pillars at the bottom, lanterns along the main walk
 * Original art (docs/animation-style.md). Nothing here is drawn from any game or app.
 */
import { Plan, T, sprite } from "../roomplan";
import { Raster, ramp, shade, mix, fill, box, rr, ell, shadow, shadowRect, grass, flowers, gravel, slabs, rings, boards, water, dith, hash, vnoise, type Mask, type Img } from "../roomkit";
import { roundTree, oliveTree, cypress, hedge, stone, GREEN, DEEP, type Pal } from "../gardenart";

const MOSS: Pal = { edge: "#1f2f14", dark: "#3d5a24", base: "#557a2f", light: "#6f963b", hi: "#97b957" };
const PINEY: Pal = { edge: "#0f2620", dark: "#1d4636", base: "#2a5e45", light: "#3b7a55", hi: "#5a9a6a" };
const STONE = ramp("#bfb6a4"), STONE_D = ramp("#9d9481"), WOODR = ramp("#9a6a40"), IRON = ramp("#3d3a44");

/* ───────────── props ───────────── */
export function lamp(): Img { // an iron lantern on a post
  return sprite(14, 46, (r) => {
    shadow(r, 9, 43, 6, 2.2);
    fill(r, 5, 12, 4, 32, rr(4, 32, 1), IRON);
    fill(r, 2, 40, 10, 5, rr(10, 5, 2), IRON);
    fill(r, 1, 2, 12, 12, rr(12, 12, 2), IRON);
    r.rect(3, 4, 8, 8, "#ffd98a"); r.rect(4, 5, 3, 3, "#fff4cf"); r.rect(7, 4, 1, 8, "#3d3a44");
    fill(r, 3, 0, 8, 3, rr(8, 3, 1), IRON);
  });
}
export function bench(len: number, dir: "up" | "down") {
  const w = len * T;
  const seat = sprite(w, 14, (r) => { shadowRect(r, 2, 10, w - 2, 4); box(r, 0, 2, w, 7, 2, ramp("#b5814f"), 2); for (let i = 3; i < w - 3; i++) r.set(i, 5, "#9a6a40"); });
  const back = sprite(w, 10, (r) => { box(r, 0, 0, w, 5, 2, ramp("#a37144"), 2); fill(r, 3, 6, 3, 4, rr(3, 4, 1), IRON); fill(r, w - 6, 6, 3, 4, rr(3, 4, 1), IRON); });
  return { seat, back, dir };
}
function kneeler(): Img { return sprite(40, 12, (r) => { shadowRect(r, 1, 8, 39, 4); box(r, 0, 1, 40, 5, 3, ramp("#8c5e38"), 1); fill(r, 2, 0, 36, 5, rr(36, 5, 2), ramp("#7a3f46")); }); }
function lectern(): Img { // a cut stone pedestal with the open Bible on a slanted top
  return sprite(28, 34, (r) => {
    shadow(r, 16, 30, 12, 3.4);
    box(r, 4, 14, 20, 4, 15, STONE_D, 1);
    box(r, 1, 28, 26, 3, 3, STONE_D, 1);
    box(r, 0, 3, 28, 9, 4, STONE, 2);
    // the open book
    fill(r, 4, 1, 20, 11, rr(20, 11, 1), ramp("#7a3a32"));
    r.rect(5, 2, 9, 8, "#fbf6e8"); r.rect(14, 2, 9, 8, "#f0e7d2"); r.rect(14, 2, 1, 9, "#7a3a32");
    for (let j = 3; j < 9; j += 2) { r.rect(6, j, 7, 1, "#c9bea5"); r.rect(16, j, 6, 1, "#c9bea5"); }
    r.rect(18, 9, 1, 5, "#b8312f");
  });
}
function prayerWall(w: number): Img { // a long wall of old stones, notes folded into the joints, ivy at the ends
  const H = 46;
  return sprite(w, H, (r) => {
    shadowRect(r, 2, H - 6, w - 2, 6, 0.3);
    // the cap: a row of flat coping stones seen from above
    for (let i = 0; i < w; i++) for (let j = 0; j < 8; j++) {
      const seg = Math.floor((i + 3) / 13), x = (i + 3) % 13, base = hash(seg, 1, 4) > 0.5 ? "#cfc6b3" : "#c4bba7";
      r.set(i, j, j === 0 || x === 0 ? "#7d7464" : j === 1 ? shade(base, 0.2) : j === 7 ? shade(base, -0.25) : base);
    }
    // the face: big, uneven ashlar in courses
    const courses = [9, 8, 9, 7];
    let y = 8;
    courses.forEach((ch, row) => {
      let x = -Math.floor(hash(row, 2, 5) * 12);
      while (x < w) {
        const sw = 12 + Math.floor(hash(x, row, 6) * 14), base = ["#a99f8c", "#b2a894", "#9f9582", "#b9af9b"][Math.floor(hash(x, row, 7) * 4)];
        for (let j = 0; j < ch; j++) for (let i = 0; i < sw; i++) {
          const px = x + i, py = y + j; if (px < 0 || px >= w) continue;
          let c = base;
          if (i === 0 || j === 0) c = "#6e6555"; else if (j === 1 || i === 1) c = shade(base, 0.14); else if (j === ch - 1) c = shade(base, -0.16);
          else if (hash(px, py, 8) > 0.96) c = shade(base, -0.1);
          r.set(px, py, c);
        }
        // a note tucked into the joint, now and then
        if (hash(x, row, 9) > 0.45 && x > 2 && x < w - 8) {
          const nc = ["#fbf3d6", "#f7e1e6", "#e2eef9", "#eef6df", "#ffffff"][Math.floor(hash(x, row, 10) * 5)], nx = x - 2, ny = y - 2 + Math.floor(hash(x, row, 11) * 3);
          r.rect(nx, ny, 4, 3, nc); r.set(nx + 3, ny + 2, shade(nc, -0.25)); r.set(nx, ny, shade(nc, 0.2)); r.set(nx + 1, ny + 1, "#b9ae96");
        }
        x += sw;
      }
      y += ch;
    });
    for (let i = 0; i < w; i++) r.set(i, y, "#4f473b");
    // ivy spilling over both ends
    for (const side of [0, 1]) for (let k = 0; k < 90; k++) {
      const i = side ? w - 1 - Math.floor(hash(k, 1, 12) ** 1.6 * 22) : Math.floor(hash(k, 1, 12) ** 1.6 * 22), j = Math.floor(hash(k, 2, 12) * (H - 8));
      const c = hash(k, 3, 12) > 0.6 ? "#5f9a3e" : hash(k, 3, 12) > 0.25 ? "#43802f" : "#2f6324";
      r.set(i, j, c); r.set(i + 1, j, shade(c, -0.15)); if (hash(k, 4, 12) > 0.5) r.set(i, j + 1, shade(c, -0.25));
    }
    // a lit candle in a niche in the middle
    const cx = Math.floor(w / 2);
    r.rect(cx - 5, 17, 10, 11, "#3a332b"); r.rect(cx - 4, 18, 8, 1, "#544a3e");
    r.rect(cx - 1, 22, 3, 6, "#f3ecda"); r.set(cx, 20, "#ffd36b"); r.set(cx, 21, "#ffb347"); r.set(cx, 19, "#fff3b8");
  }, (n) => (n >>> 24 < 255 ? 0 : mix("#3a3328", "#20203f", 0.3)));
}
export function well(): Img { // a round stone well with a little roof and a bucket
  return sprite(40, 54, (r) => {
    shadow(r, 22, 47, 18, 5.5);
    // the ring of stones: top and front
    const ring = ell(36, 20);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 36; i++) { // the drum, front face
      const dx = (i + 0.5 - 18) / 18; if (Math.abs(dx) > 1) continue;
      const yy = 32 + Math.round(Math.sqrt(1 - dx * dx) * 9) + j; const blk = Math.floor((i + (j > 5 ? 3 : 0)) / 6);
      const base = hash(blk, j > 5 ? 1 : 0, 3) > 0.5 ? "#a59b88" : "#978d7a";
      r.set(i + 2, yy - 9, j === 0 || j === 6 || (i + (j > 5 ? 3 : 0)) % 6 === 0 ? "#6c6353" : dx > 0.5 ? shade(base, -0.15) : base);
    }
    for (let j = 0; j < 20; j++) for (let i = 0; i < 36; i++) { // the rim from above, the dark water inside
      if (!ring(i, j)) continue;
      const inner = ((i + 0.5 - 18) / 13) ** 2 + ((j + 0.5 - 10) / 6.5) ** 2 <= 1;
      const a = Math.atan2(j - 10, i - 18), blk = Math.floor((a + Math.PI) * 4);
      r.set(i + 2, j + 22, inner ? (j < 8 ? "#0f1c24" : hash(i, j, 2) > 0.92 ? "#3d6f86" : "#1c3644") : hash(blk, 0, 4) > 0.5 ? "#c9c0ad" : "#bdb4a0");
    }
    // the posts, beam and roof
    for (const px of [3, 34]) { fill(r, px, 12, 4, 26, rr(4, 26, 1), WOODR); }
    fill(r, 3, 12, 35, 3, rr(35, 3, 1), WOODR);
    for (let j = 0; j < 14; j++) { const inset = Math.max(0, 7 - j); for (let i = inset; i < 41 - inset; i++) r.set(i - 1, j, j === 13 ? "#5a2f22" : (i + j * 3) % 6 === 0 ? "#8e4a33" : j < 3 ? "#c0694a" : "#a85a3e"); }
    // the bucket on its rope
    r.rect(20, 15, 1, 10, "#d8c39b"); fill(r, 17, 24, 8, 7, rr(8, 7, 1), ramp("#8a6a44"));
  }, (n) => edgeOf(n));
}
const edgeOf = (n: number) => { const r = n & 255, g = (n >> 8) & 255, b = (n >> 16) & 255; return mix(mix(`#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`, "#1a1022", 0.4), "#20203f", 0.35); };
function raisedBed(w: number, h: number, kind: number): Img {
  return sprite(w, h + 6, (r) => {
    shadowRect(r, 2, h + 1, w - 1, 5);
    box(r, 0, 0, w, h, 5, ramp("#8f6238"), 2);
    for (let j = 3; j < h - 2; j++) for (let i = 3; i < w - 3; i++) r.set(i, j, (j % 5 === 0) ? "#4a3222" : hash(i, j, 3) > 0.8 ? "#6e4b32" : "#5b3f2a");
    // the plants, in rows: little leafy clumps, lit from the top left, with their flowers or fruit
    const leaf = [ramp("#4f9a40"), ramp("#5e9f3c"), ramp("#3f8a3a"), ramp("#58a246")][kind];
    for (let row = 9; row < h - 1; row += 8) for (let i = 7; i < w - 5; i += 8) {
      const x = i + Math.floor(hash(i, row, kind) * 2) - 1, rad = 3.6;
      for (let j = -5; j <= 4; j++) for (let q = -5; q <= 5; q++) {
        const d = Math.hypot(q, j * 1.1); if (d > rad + 0.4) continue;
        const lit = -(q + j) / (rad * 1.6);
        r.set(x + q, row + j, d > rad - 0.6 ? leaf.o : lit > 0.35 ? leaf.l : lit < -0.3 ? leaf.d : hash(q + x, j + row, 4) > 0.8 ? leaf.h : leaf.b);
      }
      if (kind === 0) for (const dx of [-2, 0, 2]) for (let k = 0; k < 4; k++) r.set(x + dx, row - 3 - k - (dx === 0 ? 1 : 0), k < 2 ? "#7d62bd" : "#b49be6");
      if (kind === 2) for (const [dx, dy] of [[-1, 1], [2, -1], [0, -2]]) { r.set(x + dx, row + dy, "#d9493e"); r.set(x + dx, row + dy - 1, "#f08a7a"); }
      if (kind === 3) for (const [dx, dy] of [[-2, -2], [1, -3], [2, 0]]) { r.set(x + dx, row + dy, "#f2cf4a"); r.set(x + dx + 1, row + dy, "#e0a12e"); r.set(x + dx, row + dy - 1, "#fff0a6"); }
      if (kind === 1) for (const [dx, dy] of [[-1, -2], [2, -1]]) r.set(x + dx, row + dy, "#a8d67a");
    }
  }, (n) => edgeOf(n));
}
export function flowerBed(): Img { // a round bed edged in stone, heaped with flowers
  return sprite(44, 30, (r) => {
    shadow(r, 24, 22, 20, 7);
    fill(r, 0, 2, 44, 24, ell(44, 24), STONE);
    for (let j = 0; j < 20; j++) for (let i = 0; i < 38; i++) if (ell(38, 20)(i, j)) r.set(i + 3, j + 4, hash(i, j, 2) > 0.7 ? "#4a3a28" : "#5d4631");
    const cols = ["#e86f8e", "#f2cf4a", "#f4f1e6", "#b89be6", "#ef8f5a"];
    for (let k = 0; k < 120; k++) {
      const a = hash(k, 1, 7) * Math.PI * 2, d = Math.sqrt(hash(k, 2, 7)), x = Math.round(22 + Math.cos(a) * d * 16), y = Math.round(13 + Math.sin(a) * d * 8);
      const leafy = hash(k, 3, 7) > 0.5;
      if (leafy) { r.set(x, y, "#3f8a34"); r.set(x + 1, y, "#57a443"); continue; }
      const c = cols[Math.floor(hash(k, 4, 7) * cols.length)];
      r.set(x, y - 1, shade(c, 0.3)); r.set(x - 1, y, c); r.set(x + 1, y, shade(c, -0.15)); r.set(x, y, "#f7e38c"); r.set(x, y + 1, shade(c, -0.3));
    }
  });
}
export function pillar(): Img { // a gate pillar with a lantern on its cap
  return sprite(24, 62, (r) => {
    shadowRect(r, 3, 56, 22, 6);
    box(r, 2, 22, 20, 6, 32, STONE_D, 1);
    for (let j = 30; j < 58; j += 7) for (let i = 3; i < 21; i++) r.set(i, j, "#6e6555");
    box(r, 0, 16, 24, 8, 4, STONE, 1);
    fill(r, 6, 2, 12, 15, rr(12, 15, 2), IRON); r.rect(8, 5, 8, 9, "#ffd98a"); r.rect(9, 6, 3, 4, "#fff4cf"); r.rect(11, 5, 1, 9, "#3d3a44");
    fill(r, 8, 0, 8, 3, rr(8, 3, 1), IRON);
  });
}
export function arch(w: number): Img { // the wooden lintel over the gate, with a carved board
  return sprite(w, 20, (r) => {
    box(r, 0, 4, w, 5, 5, ramp("#8c5e38"), 1);
    fill(r, w / 2 - 22, 0, 44, 14, rr(44, 14, 2), ramp("#b07a48"));
    for (let i = w / 2 - 16; i < w / 2 + 16; i += 2) r.set(i, 7, "#6b4426"); // a carved line
    r.rect(w / 2 - 1, 3, 3, 9, "#6b4426"); r.rect(w / 2 - 4, 5, 9, 3, "#6b4426"); // a cross
  });
}
function bridgeDeck(w: number, h: number): Img {
  return sprite(w, h, (r) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const plank = Math.floor(i / 6), x = i % 6, base = ["#b5814f", "#a97646", "#bf8b58"][Math.floor(hash(plank, 1, 3) * 3)];
      r.set(i, j, x === 5 ? "#6b4426" : x === 0 ? shade(base, 0.15) : j === h - 1 ? shade(base, -0.3) : hash(i, j, 4) > 0.94 ? shade(base, -0.1) : base);
    }
    for (let i = 0; i < w; i++) { r.set(i, 0, "#5a3a20"); r.set(i, h - 1, "#4a2f1a"); }
  });
}
function rail(w: number, front: boolean): Img {
  return sprite(w, front ? 16 : 14, (r) => {
    const R = ramp("#a06d40");
    for (let i = 0; i < w; i += Math.floor((w - 4) / 3)) fill(r, Math.min(i, w - 4), 2, 4, front ? 13 : 11, rr(4, front ? 13 : 11, 1), R);
    fill(r, 0, 1, w, 4, rr(w, 4, 1), ramp("#b9824f"));
    if (front) for (let i = 2; i < w - 2; i++) r.set(i, 9, "#7a5230");
  });
}
function deck(w: number, h: number): Img {
  return sprite(w, h + 8, (r) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const row = Math.floor(j / 6), y = j % 6, base = ["#b5814f", "#ab7848", "#bd8a57"][Math.floor(hash(row, Math.floor((i + row * 13) / 40), 6) * 3)];
      r.set(i, j, y === 5 || (i + row * 13) % 40 === 0 ? "#6b4426" : y === 0 ? shade(base, 0.14) : base);
    }
    for (let i = 0; i < w; i++) for (let j = h; j < h + 5; j++) r.set(i, j, j === h ? "#5a3a20" : "#7a5230");
    for (const px of [2, w - 6]) r.rect(px, h, 4, 8, "#4a2f1a");
  });
}

/* ───────────── the garden ───────────── */
export function garden(p: Plan) {
  const { W, H, bg } = p;
  p.outside = "#1c3519";
  const TER = 11 * T;           // the foot of the terrace wall
  const STEP0 = 22 * T, STEP1 = 26 * T;
  const PCX = 24 * T, PCY = 20 * T, PRX = 6 * T, PRY = 4.4 * T;
  const GATE0 = 21.5 * T, GATE1 = 26.5 * T;

  // the woods round the edge: deeper and ragged; open at the gate
  const depth = (_x: number, _y: number) => 22; // a neat, clipped hedge all round
  const edgeD = (x: number, y: number) => Math.min(x, W - x, y * 1.1, (H - y) * 1.55);
  const woods: Mask = (x, y) => edgeD(x, y) < depth(x, y) && !(x > GATE0 + 6 && x < GATE1 - 6 && y > H - 90);

  // the stream: a spring in the top-right woods, across the terrace, over the wall, round to the pond
  const pts: [number, number][] = [[41 * T, -10], [40 * T, 4 * T], [38.2 * T, 8 * T], [38.6 * T, TER], [37 * T, 15 * T], [38 * T, 19.5 * T], [36.2 * T, 23 * T], [35.6 * T, 25.6 * T]];
  const wet = new Uint8Array(W * H);
  const stamp = (cx: number, cy: number, rx: number, ry: number) => { for (let j = Math.floor(cy - ry - 1); j <= cy + ry + 1; j++) for (let i = Math.floor(cx - rx - 1); i <= cx + rx + 1; i++) if (i >= 0 && j >= 0 && i < W && j < H && ((i + 0.5 - cx) / rx) ** 2 + ((j + 0.5 - cy) / ry) ** 2 <= 1) wet[j * W + i] = 1; };
  const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  for (let s = 0; s < pts.length - 1; s++) for (let t = 0; t < 1; t += 0.01) {
    const P = (k: number) => pts[Math.max(0, Math.min(pts.length - 1, k))];
    const x = cr(P(s - 1)[0], P(s)[0], P(s + 1)[0], P(s + 2)[0], t), y = cr(P(s - 1)[1], P(s)[1], P(s + 1)[1], P(s + 2)[1], t);
    const hw = 12 + vnoise(y / 40, 3, 2) * 4;
    stamp(x, y, hw, hw);
  }
  // the pond, a soft irregular oval
  const PDX = 35.4 * T, PDY = 27.6 * T;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = Math.atan2(j - PDY, i - PDX), wob = 1 + (vnoise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5, 4) - 0.5) * 0.25;
    if (((i - PDX) / (5.4 * T * wob)) ** 2 + ((j - PDY) / (3.3 * T * wob)) ** 2 <= 1) wet[j * W + i] = 1;
  }
  const isWet: Mask = (x, y) => x >= 0 && y >= 0 && x < W && y < H && wet[y * W + x] === 1;

  // paths
  const mainWalk: Mask = (x, y) => x >= STEP0 && x < STEP1 && y >= TER && !isWet(x, y);
  const plaza: Mask = (x, y) => ((x + 0.5 - PCX) / PRX) ** 2 + ((y + 0.5 - PCY) / PRY) ** 2 <= 1;
  const wob = (x: number, y: number) => (vnoise(x / 11, y / 11, 9) - 0.5) * 5;
  const eastPath: Mask = (x, y) => x > PCX && x < 44 * T && Math.abs(y - (PCY + 4) + wob(x, y)) < 13 && !isWet(x, y);
  const westPath: Mask = (x, y) => x < PCX && x > 5 * T && Math.abs(y - (PCY + 4) + wob(x, y)) < 12;
  const herbPath: Mask = (x, y) => Math.abs(x - 10 * T + wob(y, x)) < 11 && y > 15 * T && y < 26 * T;
  const pondPath: Mask = (x, y) => y > 27 * T && y < 30.5 * T && x > STEP1 - 4 && x < 31 * T && Math.abs(y - 28.6 * T + wob(x, y)) < 11;
  const terraceWalk: Mask = (x, y) => y > 7.6 * T && y < TER - 4 && x > 6 * T && x < 36 * T && Math.abs(y - 9 * T + wob(x, y) * 0.6) < 11;
  const gravelM: Mask = (x, y) => !plaza(x, y) && !mainWalk(x, y) && !woods(x, y) && !isWet(x, y) && (eastPath(x, y) || westPath(x, y) || herbPath(x, y) || pondPath(x, y) || terraceWalk(x, y));

  /* the ground */
  grass(bg, (x, y) => !woods(x, y), 11, ["#5a9a40", "#62a245", "#6aa94a", "#548f3c", "#7dba52"]);
  // the forest floor: dark, leaf-littered, deepening into the trees
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!woods(x, y)) continue;
    const d = depth(x, y) - edgeD(x, y), n = vnoise(x / 3, y / 3, 21), lit = vnoise(x / 9, y / 9, 22);
    const c = d < 2 ? "#1f4423" : d < 4 ? "#2c5c2c" : edgeD(x, y) < 2 ? "#1c3519" : n > 0.62 ? (lit > 0.5 ? "#6aaa4c" : "#5a9a44") : n < 0.3 ? "#2f6a30" : "#3f8336";
    bg.set(x, y, c);
  }
  // shade on the lawn near the trees
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (woods(x, y)) continue;
    const d = edgeD(x, y) - depth(x, y);
    if (d < 8 && dith(x, y, 1 - d / 8)) bg.blend(x, y, "#16301a", 0.2);
  }
  flowers(bg, (x, y) => !woods(x, y) && !gravelM(x, y) && !plaza(x, y) && !mainWalk(x, y), 22, 5);
  gravel(bg, gravelM, 3);
  rings(bg, plaza, PCX, PCY, PRY / PRX, ["#c9a27a", "#be956d", "#d2ad85"], "#8a6748", "#b9b09e");
  // a band of cut stone round the plaza
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot((x + 0.5 - PCX) / PRX, (y + 0.5 - PCY) / PRY);
    if (d > 1 && d <= 1 + 6 / PRY && !mainWalk(x, y)) bg.set(x, y, d < 1 + 1.4 / PRY ? "#7d7464" : d > 1 + 5 / PRY ? "#6c6353" : hash(Math.floor(Math.atan2(y - PCY, x - PCX) * 18), 0, 2) > 0.5 ? "#cbc2b0" : "#bfb5a2");
  }
  slabs(bg, (x, y) => mainWalk(x, y) && !plaza(x, y) && Math.hypot((x + 0.5 - PCX) / PRX, (y + 0.5 - PCY) / PRY) > 1 + 6 / PRY, 16, 10);
  // the walk's kerbs
  for (let y = TER; y < H; y++) for (const x of [STEP0 - 1, STEP1]) if (!plaza(x, y) && !isWet(x, y) && Math.hypot((x + 0.5 - PCX) / PRX, (y + 0.5 - PCY) / PRY) > 1 + 6 / PRY) { bg.set(x, y, "#6c6353"); bg.set(x + (x < PCX ? -1 : 1), y, "#8b8170"); }

  // the terrace wall: cut stone, a coping along the top, broad steps in the middle; the water falls through
  const WALL_H = 18;
  for (let x = 0; x < W; x++) {
    if (woods(x, TER)) continue;
    const step = x >= STEP0 && x < STEP1;
    for (let j = -4; j < WALL_H; j++) {
      const y = TER + j; if (isWet(x, y)) continue;
      if (step) { // three steps, each a lit tread and a shaded riser
        const k = Math.floor((j + 4) / 7.4), within = (j + 4) - k * 7.4;
        const inset = x < STEP0 + 3 || x >= STEP1 - 3;
        bg.set(x, y, inset ? (x < STEP0 + 3 ? "#8b8170" : "#6e6555") : within < 2.6 ? (within < 1 ? "#ded6c6" : "#cfc6b4") : within < 3.6 ? "#6e6555" : "#a59b88");
        continue;
      }
      if (j < 0) { const seg = Math.floor(x / 14); bg.set(x, y, j === -4 || x % 14 === 0 ? "#7d7464" : j === -3 ? "#d8d0bf" : hash(seg, 3, 3) > 0.5 ? "#c9c0ad" : "#beb5a1"); continue; }
      const row = Math.floor(j / 6), off = row % 2 ? 9 : 0, blk = Math.floor((x + off) / 18), base = ["#9c9281", "#a69c8a", "#928877"][Math.floor(hash(blk, row, 6) * 3)];
      let c = j % 6 === 0 || (x + off) % 18 === 0 ? "#5e5648" : j % 6 === 1 ? shade(base, 0.1) : base;
      if (vnoise(x / 6, j / 3, 3) > 0.74 && j > 2) c = mix(c, "#4f7a32", 0.55); // moss
      bg.set(x, y, c);
    }
    bg.set(x, TER + WALL_H, "#3d372d");
    if (!step) for (let j = 1; j < 5; j++) if (dith(x, j, 1 - j / 5)) bg.blend(x, TER + WALL_H + j, "#141a30", 0.3);
  }
  // the water, with its bank; sparkles for later
  const glints = water(bg, isWet, { bank: 4, seed: 2 });
  // where the stream crosses the wall: a cascade (animated below), and rocks at its foot
  const fallX: number[] = []; for (let x = 0; x < W; x++) if (isWet(x, TER + 6)) fallX.push(x);
  const fx0 = fallX[0] ?? 0, fx1 = fallX[fallX.length - 1] ?? 0;
  for (const x of fallX) for (let j = -4; j < WALL_H + 3; j++) {
    const edge = x === fx0 || x === fx1, col = (x * 7) % 5;
    let c = j < -1 ? "#7fc4d4" : j < 1 ? "#e9f8fa" : col === 0 ? "#f2fbfc" : col < 3 ? "#8fcadb" : "#5fa9c2";
    if (edge) c = "#3e7f98"; if (j >= WALL_H) c = hash(x, j, 5) > 0.4 ? "#ffffff" : "#d4eef2";
    bg.set(x, TER + j, c);
  }
  for (const [dx, dy, w2, h2] of [[-14, 19, 12, 9], [10, 20, 13, 9], [-18, -6, 10, 8], [12, -7, 11, 8]]) p.stamp(stone(w2, h2, dx + dy, true), (fallX[0] ?? 0) + (dx < 0 ? dx : fallX.length + dx - 10), TER + dy);

  // rocks along the stream's banks
  for (let k = 0; k < 14; k++) {
    const x = Math.floor(hash(k, 1, 71) * W), y = Math.floor(TER + 24 + hash(k, 2, 71) * (H - TER - 120));
    let bx = -1; for (let dx = -40; dx < 40; dx++) if (isWet(x + dx, y) && !isWet(x + dx - 1, y)) { bx = x + dx; break; }
    if (bx < 0 || woods(bx, y)) continue;
    const sw = 7 + Math.floor(hash(k, 3, 71) * 7); p.stamp(stone(sw, sw - 2, k + 90, hash(k, 4, 71) > 0.5), bx - sw + 3 + (k % 2) * (sw - 2), y);
  }

  /* things */
  const tree = (img: { img: Img; ox: number; oy: number }, x: number, y: number, solid = true) => { p.put(img.img, x - img.ox, y - img.oy, y); if (solid) p.block(Math.floor(x / T), Math.floor((y - 4) / T)); };
  // a few big shade trees, well spaced, inside the hedge
  for (const [x, y, k] of [[3.4, 4.2, 0], [45, 9.6, 1], [45.4, 28.2, 3], [3.6, 32.6, 4]]) {
    const R0 = [26, 22, 24, 25, 22, 24][k], pal = [DEEP, GREEN, PINEY, GREEN, DEEP, MOSS][k];
    tree(roundTree(R0, pal, 31 + k), x * T, y * T);
  }
  for (let ty = 0; ty < p.h; ty++) for (let tx = 0; tx < p.w; tx++) if (woods(tx * T + 8, ty * T + 8)) p.block(tx, ty);
  // water is solid (the bridge is not)
  for (let ty = 0; ty < p.h; ty++) for (let tx = 0; tx < p.w; tx++) { let n = 0; for (let j = 2; j < T; j += 4) for (let i = 2; i < T; i += 4) n += isWet(tx * T + i, ty * T + j) ? 1 : 0; if (n >= 5) p.block(tx, ty); }
  // the terrace wall is solid but for the steps
  for (let tx = 0; tx < p.w; tx++) if (tx * T + 8 < STEP0 || tx * T + 8 >= STEP1) p.block(tx, 11);

  // the terrace: the prayer wall between cypresses, kneelers before it, olives either side
  const pw = prayerWall(9 * T); p.put(pw, PCX - pw.width / 2, 3 * T, 6 * T); p.block(19, 3, 10, 3);
  p.spot("prayer", 20, 5, 8, 1, "Open the prayer wall");
  tree(cypress(1), 18 * T + 4, 6 * T + 4); tree(cypress(2), 30 * T - 4, 6 * T + 4);
  for (const kx of [20, 25]) { const k = kneeler(); p.put(k, kx * T + 4, 7 * T + 2, 7 * T + 4); for (let i = kx; i < kx + 3; i++) p.seat(i, 7, 1); }
  tree(oliveTree(20, 5), 9 * T, 6.5 * T); tree(oliveTree(17, 6), 14 * T, 5.4 * T);
  { const b = bench(3, "down"); p.put(b.back, 10.5 * T, 8.6 * T - 4, 8.6 * T - 2); p.put(b.seat, 10.5 * T, 8.6 * T + 2, 8.6 * T + 2); }
  for (let i = 10; i < 13; i++) p.seat(i, 8, 0);
  for (const [x, y] of [[21, 10.2], [27, 10.2]]) { const l = lamp(); p.put(l, x * T - 7, y * T - 42, y * T); p.block(x, Math.floor(y - 0.2)); p.glow(x * T, y * T - 34, 26, "#ffcf7a", 0.3, true); }

  // the plaza: the reading stone, benches, flower beds at the corners
  const lec = lectern(); p.put(lec, PCX - 14, PCY - 22, PCY + 10); p.block(23, 19, 2, 1);
  p.spot("passage", 23, 19, 2, 1, "Read the passage");
  for (const [tx, ty, dir] of [[18.6, 16.4, "down"], [26.4, 16.4, "down"], [18.6, 22.6, "up"], [26.4, 22.6, "up"]] as [number, number, "up" | "down"][]) {
    const b = bench(3, dir), x = tx * T, y = ty * T, row = Math.floor(ty);
    if (dir === "up") { p.put(b.seat, x, row * T + 2, row * T + 2); p.put(b.back, x, row * T + 12, row * T + 30, true); }
    else { p.put(b.back, x, row * T - 4, row * T - 2); p.put(b.seat, x, row * T + 2, row * T + 2); }
    for (let i = Math.floor(tx); i < Math.floor(tx) + 3; i++) p.seat(i, row, dir === "up" ? 1 : 0);
  }
  for (const [x, y] of [[17.4, 14.4], [30.6, 14.4]]) { const f = flowerBed(); p.put(f, x * T - 22, y * T - 14, y * T + 8); p.block(Math.floor(x) - 1, Math.floor(y), 2, 1); }
  for (const [x, y] of [[21, 32], [27, 32]]) { const l = lamp(); p.put(l, x * T - 7, y * T - 42, y * T); p.block(x, y - 1); p.glow(x * T, y * T - 34, 26, "#ffcf7a", 0.3, true); }

  // the herb garden round the well
  const wl = well(); p.put(wl, 10 * T - 20, PCY + 4 - 46, PCY + 8); p.block(9, 20, 2, 1);
  [[4.6, 15.2, 0], [11.4, 24.4, 3]].forEach(([x, y, k]) => { const bd = raisedBed(4 * T, 34, k); p.put(bd, x * T, y * T - 10, y * T + 24); p.block(Math.floor(x), Math.floor(y), 4, 2); });
  { const b = bench(3, "down"); const row = 30; p.put(b.back, 11 * T, row * T - 4, row * T - 2); p.put(b.seat, 11 * T, row * T + 2, row * T + 2); for (let i = 11; i < 14; i++) p.seat(i, row, 0); }

  // the stream's bridge on the east walk, and the pond's deck
  let bx0 = W, bx1 = 0; for (let x = 0; x < W; x++) if (isWet(x, PCY + 4)) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); }
  bx0 -= 8; bx1 += 8; const by = PCY + 4 - 16;
  p.stamp(bridgeDeck(bx1 - bx0, 30), bx0, by);
  p.put(rail(bx1 - bx0, false), bx0, by - 10, by); p.put(rail(bx1 - bx0, true), bx0, by + 24, by + 46, true);
  for (let tx = Math.floor(bx0 / T); tx <= Math.floor(bx1 / T); tx++) p.open(tx, 20);
  const dk = deck(3 * T, 38); p.stamp(dk, 30.4 * T, 27.2 * T);
  for (let ty = 27; ty < 30; ty++) for (let tx = 30; tx < 33; tx++) p.open(tx, ty);
  { const b = bench(3, "down"); p.put(b.back, 31.5 * T, 22 * T - 4, 22 * T - 2); p.put(b.seat, 31.5 * T, 22 * T + 2, 22 * T + 2); for (let i = 31; i < 34; i++) p.seat(i, 22, 0); }
  // the east nook: a shade tree and a seat looking back over the water
  { const b = bench(2, "up"); const row = 18; p.put(b.seat, 40.5 * T, row * T + 2, row * T + 2); p.put(b.back, 40.5 * T, row * T + 12, row * T + 30, true); p.seat(40, row, 1); p.seat(41, row, 1); }
  // reeds and lily pads on the pond
  for (let k = 0; k < 26; k++) {
    const a = hash(k, 1, 51) * Math.PI * 2, x = Math.round(PDX + Math.cos(a) * 5.4 * T), y = Math.round(PDY + Math.sin(a) * 3.1 * T);
    if (Math.sin(a) < -0.3) continue;
    for (let q = 0; q < 5; q++) { const rx = x + q - 2, h0 = 6 + Math.floor(hash(k, q, 52) * 6); for (let j = 0; j < h0; j++) bg.set(rx, y - j, j === h0 - 1 && q % 2 ? "#8a5a32" : j > h0 - 3 ? "#7fb455" : "#4f8f3a"); }
  }
  for (let k = 0; k < 9; k++) {
    const x = Math.round(PDX + (hash(k, 3, 53) - 0.5) * 7 * T), y = Math.round(PDY + (hash(k, 4, 53) - 0.3) * 3 * T);
    if (!isWet(x, y) || !isWet(x + 6, y + 4) || !isWet(x - 6, y - 5)) continue;
    for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) if ((i / 4.5) ** 2 + (j / 3.2) ** 2 <= 1 && !(i > 0 && Math.abs(j) < 1)) bg.set(x + i, y + j, j < -1 ? "#7fbf5a" : (i + j) % 5 ? "#4f9a3e" : "#3c7a30");
    if (k % 3 === 0) { bg.set(x - 1, y - 1, "#f6d4e2"); bg.set(x, y - 2, "#fbe7ef"); bg.set(x + 1, y - 1, "#e8a2bd"); bg.set(x, y - 1, "#f2cf4a"); }
  }

  // the gate: pillars, the lintel, a low hedge either side, lilies by the path
  for (const x of [GATE0 - 12, GATE1 - 12]) { const pl = pillar(); p.put(pl, x, H - 4 * T - 8, H - 3 * T + 8); p.block(Math.floor((x + 12) / T), p.h - 4, 1, 2); p.glow(x + 12, H - 4 * T + 2, 28, "#ffcf7a", 0.34, true); }
  const ar = arch(GATE1 - GATE0 + 24); p.put(ar, GATE0 - 12, H - 4 * T - 14, H, true);
  for (const [x0, x1] of [[13.5 * T, GATE0 - 12], [GATE1 + 12, 34.5 * T]]) { const hg = hedge(x1 - x0, Math.round(x0)); p.put(hg, x0, H - 4 * T - 4, H - 3 * T); for (let tx = Math.floor(x0 / T); tx < Math.ceil(x1 / T); tx++) p.block(tx, p.h - 4); }
  for (const [x, y, w2, h2] of [[43.6, 21.8, 10, 7]]) p.put(stone(w2, h2, x + y, true), x * T, y * T, y * T + h2);

  p.spawn = [24, p.h - 3];

  /* motion: water sparkles and the falling water, koi, butterflies */
  const gl = glints.map((k) => [k % W, Math.floor(k / W)]);
  p.anims.push((x, t) => {
    x.fillStyle = "#e8fbff";
    for (let k = 0; k < gl.length; k += 1) { if (((k * 37 + Math.floor(t / 260)) % 9) === 0) x.fillRect(gl[k][0], gl[k][1], 2, 1); }
    // the cascade: streaks running down
    x.fillStyle = "rgba(255,255,255,.75)";
    for (const fx of fallX) { const ph = (t / 70 + fx * 5) % (WALL_H + 4); if ((fx * 7) % 3 === 0) x.fillRect(fx, TER - 4 + ph, 1, 3); }
    x.fillStyle = "rgba(240,252,255,.8)";
    for (let k = 0; k < 6; k++) { const fx = fallX[0] + ((k * 5 + Math.floor(t / 180)) % Math.max(1, fallX.length)); x.fillRect(fx - 1, TER + WALL_H + 1 + (k % 3), 3, 1); }
    // koi
    for (let k = 0; k < 4; k++) {
      const a = t / (3000 + k * 700) + k * 1.7, fx = PDX + Math.cos(a) * (3.4 * T - k * 6), fy = PDY + 6 + Math.sin(a) * (1.7 * T - k * 3);
      const dirx = -Math.sin(a) > 0 ? 1 : -1;
      x.fillStyle = k % 2 ? "#f4efe4" : "#e8742e"; x.fillRect(Math.round(fx), Math.round(fy), 4, 2);
      x.fillStyle = k % 2 ? "#e0553f" : "#f4efe4"; x.fillRect(Math.round(fx + (dirx > 0 ? 3 : 0)), Math.round(fy), 1, 1);
      x.fillStyle = k % 2 ? "#d9d2c2" : "#c95a22"; x.fillRect(Math.round(fx - dirx * 2 + (dirx > 0 ? 0 : 3)), Math.round(fy), 2, 2);
    }
  });
  p.overs.push((x, t) => {
    // butterflies over the flower beds and the herb garden
    for (let k = 0; k < 5; k++) {
      const hx = [16.6, 31.4, 10, 16, 31.4][k] * T, hy = [14, 14, 17, 23, 26.4][k] * T;
      const a = t / (1700 + k * 300) + k, bx = hx + Math.cos(a) * 22 + Math.sin(a * 2.3) * 6, by2 = hy - 10 + Math.sin(a * 1.4) * 12;
      const flap = Math.floor(t / 110 + k) % 2, c = ["#f7f2e6", "#f2cf4a", "#9fc6ef", "#f4a6c0", "#f7f2e6"][k];
      x.fillStyle = c; x.fillRect(Math.round(bx) - (flap ? 2 : 1), Math.round(by2), flap ? 2 : 1, 2); x.fillRect(Math.round(bx) + 1, Math.round(by2), flap ? 2 : 1, 2);
      x.fillStyle = "#3a2630"; x.fillRect(Math.round(bx), Math.round(by2), 1, 2);
    }
  });
}
