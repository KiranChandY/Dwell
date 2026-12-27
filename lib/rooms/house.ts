/**
 * The house church: a family home opened up for the church that meets in it (Romans 16:5).
 *  - the living room: a brick fireplace, bookshelves, a sofa and armchairs round the coffee table, where the
 *    Bible lies open (the passage), a guitar on its stand, windows with curtains
 *  - the kitchen and a long dining table laid with bread, grapes and a jug, under pendant lamps
 *  - a quiet study with the prayer board, a kneeling cushion and candles (the prayer wall)
 *  - the entry hall: the front door, coats on hooks, the stairs, a table with flowers
 *  - a sunroom of glass full of plants, with two wicker chairs and tea
 * Original art (docs/animation-style.md).
 */
import { Plan, T, sprite } from "../roomplan";
import { ramp, shade, mix, fill, box, rr, ell, shadow, shadowRect, boards, tiles, rug, hash, dith, vnoise, type Img, type Raster } from "../roomkit";
import { plantPot, table, shelf, prayerBoard, cushion } from "./chapel";

const OAK = ramp("#a8733f"), WALNUT = ramp("#7a4c2b"), CREAM = ramp("#efe6d4"), SAGE = ramp("#8aa58a"), BRICK = ramp("#a85a3e"), IRON = ramp("#3d3a44");
const edge = (n: number) => { const r = n & 255, g = (n >> 8) & 255, b = (n >> 16) & 255; return mix(mix(`#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`, "#1a1022", 0.45), "#20203f", 0.3); };

/* ───────────── props ───────────── */
function sofa(len: number, col = "#5a7fb8") {
  const w = len * T, C = ramp(col);
  const seat = sprite(w, 22, (r) => {
    shadowRect(r, 2, 16, w - 2, 6, 0.3);
    box(r, 0, 2, w, 12, 5, C, 3);
    const cw = Math.floor((w - 16) / 3);
    for (let k = 0; k < 3; k++) fill(r, 8 + k * cw, 3, cw, 11, rr(cw, 11, 3), ramp(shade(col, 0.08)));
    for (const x of [0, w - 8]) fill(r, x, 0, 8, 18, rr(8, 18, 3), ramp(shade(col, -0.12)));
    fill(r, 10, 3, 10, 8, rr(10, 8, 3), ramp("#e8b24a")); fill(r, w - 20, 3, 10, 8, rr(10, 8, 3), ramp("#d97a5f"));
    fill(r, w / 2 - 8, 5, 16, 6, rr(16, 6, 2), ramp("#f1ebdf")); for (let i = w / 2 - 6; i < w / 2 + 6; i += 2) r.set(i, 7, "#c9bea5"); // a folded blanket
  }, edge);
  const back = sprite(w, 14, (r) => { box(r, 0, 0, w, 6, 6, ramp(shade(col, -0.12)), 3); for (let i = 6; i < w - 6; i += 4) r.set(i, 3, shade(col, 0.05)); }, edge);
  return { seat, back };
}
function armchair(face: "left" | "right", col = "#c9874f"): Img {
  return sprite(28, 30, (r) => {
    shadowRect(r, 3, 24, 25, 6, 0.3);
    const C = ramp(col), D = ramp(shade(col, -0.15));
    box(r, 0, 4, 28, 18, 5, D, 4);
    fill(r, face === "right" ? 0 : 20, 0, 8, 26, rr(8, 26, 3), D); // the back
    fill(r, 2, 2, 24, 6, rr(24, 6, 3), D); fill(r, 2, 20, 24, 6, rr(24, 6, 3), D); // arms
    fill(r, face === "right" ? 8 : 4, 7, 16, 14, rr(16, 14, 4), C);
    fill(r, face === "right" ? 9 : 14, 8, 8, 6, rr(8, 6, 2), ramp(shade(col, 0.25)));
  }, edge);
}
function coffeeTable(): Img { // a low oak table: the open Bible, two mugs, a candle, a little bowl
  return sprite(76, 34, (r) => {
    shadowRect(r, 3, 26, 73, 7, 0.3);
    for (const x of [4, 66]) fill(r, x, 16, 6, 14, rr(6, 14, 1), WALNUT);
    box(r, 0, 2, 76, 20, 5, OAK, 3);
    for (let j = 5; j < 20; j += 5) for (let i = 3; i < 73; i++) if (vnoise(i / 7, j, 3) > 0.6) r.set(i, j, shade("#a8733f", -0.08));
    fill(r, 24, 4, 28, 15, rr(28, 15, 1), ramp("#7a3a32"));
    r.rect(25, 5, 13, 12, "#fbf6e8"); r.rect(38, 5, 13, 12, "#efe5cf"); r.rect(38, 5, 1, 13, "#7a3a32");
    for (let j = 7; j < 16; j += 2) { r.rect(27, j, 10, 1, "#c9bea5"); r.rect(40, j, 10, 1, "#c9bea5"); }
    r.rect(43, 16, 1, 6, "#b8312f");
    for (const [x, c] of [[8, "#f1ebdf"], [60, "#5a86d6"]] as [number, string][]) { fill(r, x, 7, 8, 8, ell(8, 8), ramp(c)); r.rect(x + 2, 9, 4, 3, "#6b4426"); r.set(x + 8, 10, c); }
    fill(r, 62, 15, 9, 5, ell(9, 5), ramp("#d9cfa0"));
    fill(r, 14, 13, 6, 6, rr(6, 6, 2), ramp("#e9e1cf"));
  }, edge);
}
function fireplace(): Img { // a brick chimney breast with a stone hearth and an oak mantel
  return sprite(92, 80, (r) => {
    for (let j = 0; j < 66; j++) for (let i = 6; i < 86; i++) {
      const row = Math.floor(j / 5), off = row % 2 ? 5 : 0, base = hash(Math.floor((i + off) / 10), row, 3) > 0.5 ? "#a85a3e" : "#9a5038";
      r.set(i, j, j % 5 === 0 || (i + off) % 10 === 0 ? "#6e3a2a" : j % 5 === 1 ? shade(base, 0.12) : base);
    }
    for (let j = 0; j < 66; j++) { r.set(6, j, "#5a2f22"); r.set(85, j, "#5a2f22"); }
    // the mantel
    box(r, 0, 26, 92, 6, 5, OAK, 1);
    // the firebox
    for (let j = 40; j < 66; j++) for (let i = 26; i < 66; i++) { const arch = j < 46 && Math.hypot(i + 0.5 - 46, (j - 46) * 1.6) > 20; if (!arch) r.set(i, j, j < 48 ? "#1c1416" : "#2a1d1c"); }
    for (let j = 38; j < 66; j++) for (const i of [24, 25, 66, 67]) r.set(i, j, "#d9cfbd");
    // logs and embers (the flames are animated)
    fill(r, 32, 58, 28, 6, rr(28, 6, 2), ramp("#6b4426")); fill(r, 36, 54, 20, 6, rr(20, 6, 2), ramp("#7a5230"));
    for (let i = 34; i < 58; i += 3) r.set(i, 63, "#ff8a3d");
    // the hearth
    box(r, 14, 66, 64, 8, 5, ramp("#b8ad9b"), 1);
    // things on the mantel: candles, a clock, a little plant
    for (const x of [8, 82]) { r.rect(x, 16, 3, 10, "#f3ecda"); r.set(x + 1, 14, "#ffd36b"); r.set(x + 1, 15, "#ffb347"); }
    fill(r, 40, 14, 12, 12, rr(12, 12, 3), ramp("#6b4426")); fill(r, 42, 16, 8, 8, ell(8, 8), ramp("#f3ecda")); r.set(46, 18, "#2a2630"); r.set(46, 19, "#2a2630"); r.set(47, 20, "#2a2630");
    fill(r, 64, 18, 8, 8, rr(8, 8, 2), ramp("#e9e1cf")); for (const [dx, dy] of [[0, -3], [-2, -1], [3, -2], [1, -5], [5, -1]]) r.set(68 + dx, 18 + dy, "#4f9a40");
  }, edge);
}
function painting(w: number, h: number, seed: number): Img { // a framed landscape: hills, water, sky
  return sprite(w, h, (r) => {
    fill(r, 0, 0, w, h, rr(w, h, 1), ramp("#b58a3e"));
    for (let j = 3; j < h - 3; j++) for (let i = 3; i < w - 3; i++) {
      const y = (j - 3) / (h - 6), hill = 0.55 + Math.sin(i / 5 + seed) * 0.08, far = 0.45 + Math.sin(i / 9 + seed * 2) * 0.06;
      r.set(i, j, y > hill ? (y > 0.82 ? "#3f7ab0" : "#4f8a3a") : y > far ? "#7aa06a" : y < 0.2 ? "#f6d9a0" : "#9fc6e8");
    }
    r.rect(2, 2, w - 4, 1, "#e6c370");
  }, edge);
}
function bookcase(w: number, h: number): Img {
  return sprite(w, h, (r) => {
    shadowRect(r, 2, h - 6, w - 2, 6, 0.3);
    box(r, 0, 0, w, 4, h - 6, WALNUT, 2);
    const books = ["#4f86d9", "#de6a55", "#5aa866", "#ecc152", "#8a6cc9", "#f1ebdf", "#36ad9f", "#b8343c", "#2f4f8a"];
    for (let sy = 6; sy < h - 14; sy += 12) {
      r.rect(3, sy, w - 6, 10, "#3a2416");
      let i = 4;
      while (i < w - 6) {
        const bw = 2 + Math.floor(hash(i, sy, 8) * 2), bh = 6 + Math.floor(hash(i, sy, 9) * 4), c = books[Math.floor(hash(i, sy, 7) * books.length)];
        if (hash(i, sy, 5) > 0.93 && i < w - 12) { fill(r, i, sy + 4, 6, 6, rr(6, 6, 2), ramp("#d97a4f")); for (const dx of [1, 3, 4]) r.set(i + dx, sy + 3, "#4f9a40"); i += 8; continue; }
        r.rect(i, sy + 10 - bh, bw, bh, c); r.rect(i, sy + 10 - bh, bw, 1, shade(c, 0.3)); r.rect(i + bw - 1, sy + 11 - bh, 1, bh - 1, shade(c, -0.2));
        i += bw + (hash(i, sy, 6) > 0.86 ? 2 : 0);
      }
      r.rect(2, sy + 10, w - 4, 2, "#a8733f");
    }
  }, edge);
}
function guitar(): Img {
  return sprite(16, 44, (r) => {
    shadow(r, 9, 40, 6, 2);
    fill(r, 6, 0, 4, 22, rr(4, 22, 1), WALNUT); for (let j = 3; j < 20; j += 3) r.set(7, j, "#d9cfbd");
    fill(r, 1, 18, 14, 12, ell(14, 12), ramp("#d08a45")); fill(r, 0, 26, 16, 14, ell(16, 14), ramp("#d08a45"));
    fill(r, 5, 25, 6, 6, ell(6, 6), ramp("#3a2416")); r.rect(5, 34, 6, 2, "#5a3a20");
    for (const x of [3, 12]) r.rect(x, 38, 1, 5, "#2a2630");
  }, edge);
}
function floorLamp(): Img {
  return sprite(20, 50, (r) => {
    shadow(r, 11, 46, 7, 2.5);
    fill(r, 9, 14, 3, 32, rr(3, 32, 1), IRON); fill(r, 4, 44, 13, 4, rr(13, 4, 2), IRON);
    fill(r, 0, 0, 20, 16, (i, j) => j >= 0 && j < 16 && i >= 4 - Math.floor(j / 4) && i < 16 + Math.floor(j / 4), ramp("#f3e3b8"));
    r.rect(5, 3, 4, 9, "#fff7e0");
  }, edge);
}
function counterRun(w: number): Img { // base cabinets with a stone worktop: the hob, the sink, a kettle, bread, fruit, herbs
  return sprite(w, 40, (r) => {
    shadowRect(r, 0, 34, w, 6, 0.3);
    box(r, 0, 0, w, 14, 20, ramp("#e9e3d6"), 1);
    for (let j = 0; j < 14; j++) for (let i = 1; i < w - 1; i++) if (j > 0 && j < 13) r.set(i, j, hash(i, j, 4) > 0.9 ? "#b9b4aa" : (i + j) % 13 === 0 ? "#cfcac0" : "#c6c1b7");
    // cupboard doors and handles
    for (let i = 4; i < w - 20; i += 22) { r.rect(i, 16, 18, 16, "#ded7c8"); r.rect(i, 16, 18, 1, "#f6f1e6"); r.rect(i + 8, 22, 3, 1, "#8b8170"); }
    // the hob
    fill(r, 10, 2, 30, 10, rr(30, 10, 1), ramp("#2a2630")); for (const [x, y] of [[16, 5], [30, 5], [16, 9], [30, 9]]) { r.set(x, y, "#6a6478"); r.set(x + 1, y, "#6a6478"); }
    fill(r, 28, -0 + 1, 10, 7, rr(10, 7, 2), ramp("#c8643c")); // a pot
    // the sink, under the window
    const sx = Math.floor(w / 2) - 14;
    fill(r, sx, 2, 28, 10, rr(28, 10, 2), ramp("#cfd6db")); r.rect(sx + 3, 4, 22, 6, "#9fb0bc"); r.rect(sx + 12, 0, 3, 4, "#9fa8b0");
    // the kettle, the bread board, the fruit bowl, a pot of herbs
    const k = sx + 40; fill(r, k, 2, 9, 8, rr(9, 8, 3), ramp("#e0604a")); r.set(k + 9, 5, "#9a3a2c");
    const b = k + 16; fill(r, b, 3, 18, 8, rr(18, 8, 2), ramp("#b07a48")); fill(r, b + 3, 3, 12, 6, rr(12, 6, 3), ramp("#d9a35a")); for (let i = b + 5; i < b + 14; i += 3) r.set(i, 4, "#a8733f");
    const f = w - 34; fill(r, f, 2, 14, 9, ell(14, 9), ramp("#f1ebdf")); for (const [dx, dy, c] of [[3, 2, "#e0604a"], [7, 1, "#f2c94c"], [9, 4, "#5aa866"], [5, 5, "#e0604a"]] as [number, number, string][]) { r.rect(f + dx, dy + 2, 3, 3, c); r.set(f + dx, dy + 2, shade(c, 0.3)); }
    fill(r, 4, 1, 6, 8, rr(6, 8, 2), ramp("#c8643c")); for (const [dx, dy] of [[1, -1], [3, -2], [4, 0], [2, -3]]) r.set(4 + dx, 1 + dy, "#4f9a40");
  }, edge);
}
function fridge(): Img { return sprite(26, 56, (r) => { shadowRect(r, 2, 50, 24, 6); box(r, 0, 0, 26, 8, 46, ramp("#e6e9ec"), 2); r.rect(1, 22, 24, 1, "#b9bfc5"); r.rect(20, 12, 2, 8, "#98a3ac"); r.rect(20, 26, 2, 12, "#98a3ac"); r.rect(5, 28, 4, 4, "#f6c84c"); r.rect(10, 30, 5, 4, "#e889a8"); r.rect(6, 34, 6, 1, "#4f86d9"); }, edge); }
function island(w: number): Img {
  return sprite(w, 32, (r) => {
    shadowRect(r, 2, 26, w - 2, 6, 0.3);
    box(r, 0, 0, w, 14, 14, ramp("#7d9a86"), 2);
    for (let j = 1; j < 13; j++) for (let i = 1; i < w - 1; i++) r.set(i, j, (i * 3 + j) % 17 === 0 ? "#ddd8cf" : hash(i, j, 6) > 0.92 ? "#c8c3b9" : "#d4cfc6");
    fill(r, 12, 3, 16, 7, ell(16, 7), ramp("#f1ebdf")); r.rect(16, 5, 8, 3, "#f2cf4a");
    fill(r, w - 26, 2, 10, 9, rr(10, 9, 2), ramp("#b07a48"));
  }, edge);
}
function stool(): Img { return sprite(14, 20, (r) => { shadow(r, 8, 17, 6, 2); for (const x of [3, 9]) r.rect(x, 8, 2, 10, "#3d3a44"); fill(r, 1, 2, 12, 8, ell(12, 8), OAK); }, edge); }
function diningTable(w: number): Img { // a long table laid for a shared meal
  return sprite(w, 46, (r) => {
    shadowRect(r, 3, 36, w - 2, 8, 0.3);
    for (const x of [4, w - 9]) fill(r, x, 26, 5, 14, rr(5, 14, 1), WALNUT);
    box(r, 0, 0, w, 30, 5, OAK, 3);
    fill(r, 6, 3, w - 12, 24, rr(w - 12, 24, 2), ramp("#f1ece0"), { flat: true });
    r.rect(6, 14, w - 12, 2, "#d9b85c");
    for (let i = 18; i < w - 18; i += 32) for (const y of [6, 20]) { fill(r, i - 6, y - 2, 12, 7, ell(12, 7), ramp("#ffffff")); fill(r, i - 3, y, 6, 3, ell(6, 3), ramp("#e9e3d6")); r.rect(i + 8, y - 1, 3, 5, "#9fb0bc"); }
    // bread, grapes, a jug, candles
    const cx = Math.floor(w / 2);
    fill(r, cx - 12, 9, 18, 10, ell(18, 10), ramp("#c98f4a")); for (let i = cx - 9; i < cx + 4; i += 3) r.set(i, 12, "#a86e33");
    for (let k = 0; k < 14; k++) { const gx = cx + 10 + (k % 4) * 2 + (Math.floor(k / 4) % 2), gy = 9 + Math.floor(k / 4) * 2; r.rect(gx, gy, 2, 2, "#6a3a8a"); r.set(gx, gy, "#9a6ac0"); }
    fill(r, cx - 26, 8, 8, 10, rr(8, 10, 3), ramp("#c8643c")); r.rect(cx - 19, 10, 2, 4, "#c8643c");
    for (const x of [cx - 40, cx + 30]) { r.rect(x, 9, 3, 9, "#f3ecda"); r.rect(x - 1, 17, 5, 2, "#c99a3c"); }
  }, edge);
}
function chair(face: "up" | "down"): Img {
  return sprite(18, 22, (r) => {
    shadowRect(r, 2, 17, 16, 5);
    for (const x of [2, 13]) r.rect(x, 12, 3, 8, "#5a3a20");
    box(r, 1, 6, 16, 10, 3, OAK, 3); fill(r, 3, 7, 12, 7, rr(12, 7, 2), ramp("#7d9a86"));
    if (face === "down") box(r, 1, 0, 16, 5, 3, WALNUT, 2);
  }, edge);
}
function pendant(): Img { return sprite(20, 40, (r) => { for (let j = 0; j < 26; j++) r.set(10, j, "#2a2630"); fill(r, 2, 24, 16, 12, (i, j) => j >= 0 && j < 12 && i >= 6 - Math.floor(j / 2) && i < 10 + Math.floor(j / 2) + 1, ramp("#3f6a5a")); r.rect(6, 35, 8, 2, "#fff3c4"); }); }
function desk(): Img {
  return sprite(64, 40, (r) => {
    shadowRect(r, 2, 32, 62, 7, 0.3);
    box(r, 0, 2, 64, 16, 16, WALNUT, 2);
    for (const y of [22, 28]) { r.rect(46, y, 14, 5, shade("#7a4c2b", 0.08)); r.rect(51, y + 2, 4, 1, "#c99a3c"); }
    fill(r, 6, 4, 18, 12, rr(18, 12, 1), ramp("#f6f1e2")); for (let j = 6; j < 15; j += 2) r.rect(8, j, 13, 1, "#a8b4cc"); // an open notebook
    r.rect(26, 6, 9, 1, "#1f1c24");
    fill(r, 44, 0, 12, 14, (i, j) => j >= 0 && j < 14 && i >= 3 - Math.floor(j / 5) && i < 9 + Math.floor(j / 5), ramp("#3f6a5a")); r.rect(47, 12, 6, 2, "#fff3c4");
    fill(r, 36, 6, 6, 8, rr(6, 8, 2), ramp("#e9e1cf"));
  }, edge);
}
function deskChair(): Img { return sprite(20, 22, (r) => { shadow(r, 11, 19, 8, 2.5); fill(r, 2, 4, 16, 14, rr(16, 14, 5), ramp("#4a4554")); fill(r, 1, 14, 18, 6, rr(18, 6, 3), ramp("#3a3640")); }, edge); }
function candles(): Img { return sprite(30, 18, (r) => { shadowRect(r, 1, 12, 29, 5); box(r, 0, 4, 30, 6, 4, WALNUT, 1); for (const [x, h] of [[6, 9], [14, 12], [22, 8]] as [number, number][]) r.rect(x, 6 - h + 4, 4, h, "#f3ecda"); }, edge); }
function coatHooks(): Img {
  return sprite(70, 40, (r) => {
    box(r, 0, 0, 70, 5, 2, OAK, 1);
    for (const [x, c, l] of [[6, "#4a6fa8", 30], [20, "#b5643c", 26], [34, "#5a7a3a", 32], [50, "#e6dccb", 22]] as [number, string, number][]) { fill(r, x, 4, 13, l, rr(13, l, 4), ramp(c)); r.rect(x + 6, 6, 1, l - 6, shade(c, -0.2)); }
    fill(r, 60, 4, 8, 6, ell(8, 6), ramp("#b5643c"));
  }, edge);
}
function console_(): Img {
  return sprite(56, 30, (r) => {
    shadowRect(r, 2, 24, 54, 6);
    for (const x of [3, 48]) r.rect(x, 10, 4, 18, "#5a3a20");
    box(r, 0, 4, 56, 8, 4, OAK, 2);
    fill(r, 6, 0, 10, 10, rr(10, 10, 3), ramp("#5a86d6")); for (const [dx, dy, c] of [[-1, -2, "#f2cf4a"], [3, -3, "#e86f8e"], [6, -1, "#f4f1e6"], [2, 0, "#4f9a40"]] as [number, number, string][]) { r.rect(6 + dx + 2, dy + 1, 3, 3, c); }
    fill(r, 30, 5, 12, 6, ell(12, 6), ramp("#d9cfbd")); r.rect(34, 6, 3, 2, "#c99a3c");
  }, edge);
}
function stairs(w: number, h: number): Img { // wooden stairs climbing away from us, with a banister
  return sprite(w + 6, h, (r) => {
    const steps = Math.floor(h / 10);
    for (let k = 0; k < steps; k++) { const y = h - (k + 1) * 10; for (let i = 0; i < w; i++) for (let j = 0; j < 10; j++) r.set(i, y + j, j < 4 ? (j === 0 ? "#d9a46b" : "#c48a55") : j === 9 ? "#4a2f1a" : "#8a5a32"); }
    fill(r, w, 0, 6, h, rr(6, h, 2), WALNUT);
    for (let y = 4; y < h; y += 6) r.rect(w + 2, y, 2, 3, shade("#7a4c2b", 0.25));
    for (let j = 0; j < h; j++) { const t = j / h; r.blend(Math.floor(w * 0.2), j, "#141a30", 0.0 * t); }
  }, edge);
}
function wicker(face: "left" | "right"): Img { return armchair(face, "#d6b07a"); }
function teaTable(): Img {
  return sprite(34, 30, (r) => {
    shadow(r, 18, 24, 14, 4);
    r.rect(15, 12, 4, 14, "#3d3a44"); fill(r, 9, 24, 16, 4, ell(16, 4), IRON);
    fill(r, 0, 0, 34, 18, ell(34, 18), ramp("#e9e3d6"));
    fill(r, 8, 5, 10, 8, rr(10, 8, 3), ramp("#f6f1e6")); r.rect(18, 7, 3, 2, "#f6f1e6"); r.rect(10, 4, 6, 1, "#d9cfbd");
    for (const x of [22, 25]) { fill(r, x - 1, 6, 6, 5, ell(6, 5), ramp("#ffffff")); r.rect(x, 7, 3, 2, "#b5643c"); }
  }, edge);
}
function lemonTree(): Img {
  return sprite(40, 60, (r) => {
    shadow(r, 22, 56, 13, 3.5);
    fill(r, 12, 42, 18, 15, (i, j) => j >= 0 && j < 15 && i >= Math.floor(j / 4) && i < 18 - Math.floor(j / 4), ramp("#c8643c"));
    r.rect(19, 28, 3, 15, "#6b4426");
    for (let k = 0; k < 160; k++) { const a = hash(k, 1, 3) * Math.PI * 2, d = Math.sqrt(hash(k, 2, 3)) * 16, x = 20 + Math.cos(a) * d, y = 20 + Math.sin(a) * d * 0.9; const lit = Math.cos(a) * -0.5 + Math.sin(a) * -0.6; r.set(x, y, d > 14 ? "#2a5a2c" : lit > 0.3 ? "#6fb04f" : lit < -0.3 ? "#3a7a36" : "#519a44"); }
    for (const [x, y] of [[12, 16], [26, 12], [22, 26], [30, 22], [16, 28]]) { r.rect(x, y, 3, 3, "#f2cf4a"); r.set(x, y, "#fff0a6"); }
  }, edge);
}

/* ───────────── the house ───────────── */
export function house(p: Plan) {
  const { W, H, bg } = p;
  p.outside = "#2b241e";
  const SW = 12, NF = 4 * T, SOUTH = 31 * T;
  const IW = 20 * T;        // the interior wall's foot (its face runs from IW to IW + 2T)
  const LOW = IW + 2 * T;   // where the lower rooms' floors begin
  const VX1 = 15 * T, VX2 = 28 * T; // the walls between the study, the hall and the sunroom
  const KX = 25 * T;        // where the kitchen floor begins

  /* floors */
  boards(bg, (x, y) => y >= NF && y < IW && x < KX, 8, ["#b58250", "#ab794a", "#bd8a57"], "#7a5233", 7);
  tiles(bg, (x, y) => y >= NF && y < IW && x >= KX, 16, ["#ece4d3", "#e3d9c5"], "#b9ad97");
  for (let y = NF; y < IW; y += 16) for (let x = KX; x < W; x += 16) if (((x + y) / 16) % 2 === 0) for (let j = 6; j < 10; j++) for (let i = 6; i < 10; i++) if (Math.abs(i - 7.5) + Math.abs(j - 7.5) < 2.2) bg.set(x + i, y + j, "#c98f5a");
  // the study: a deep green carpet; the hall: dark boards; the sunroom: terracotta
  for (let y = LOW; y < SOUTH; y++) for (let x = 0; x < VX1; x++) bg.set(x, y, dith(x, y, vnoise(x / 6, y / 6, 3) * 0.5) ? "#3f6a5a" : "#46735f");
  boards(bg, (x, y) => y >= LOW && y < SOUTH && x >= VX1 && x < VX2, 8, ["#8a5a34", "#7f532f", "#93603a"], "#4a2f1a", 4);
  tiles(bg, (x, y) => y >= LOW && y < SOUTH && x >= VX2, 16, ["#c97a52", "#bf714a", "#d1845a"], "#8e5236");
  // rugs
  rug(bg, 4 * T, 8 * T, 15 * T, 9 * T, "#b85c3f", "#2f4f6a", "#f1d58a", 4);
  rug(bg, 31 * T - 8, 12.6 * T, 10 * T + 16, 5.6 * T, "#3f6a5a", "#d9b24a", "#9cc8a5", 3);
  rug(bg, 3 * T, 25 * T, 8 * T, 4 * T, "#8a6cc9", "#f1ebdf", "#e2d4f5", 3);
  rug(bg, 19.5 * T, 23 * T, 4 * T, 7 * T, "#9b2f34", "#d9b24a", "#f1d58a", 2);
  rug(bg, 32 * T, 24 * T, 8 * T, 5 * T, "#e8dcc2", "#7d9a86", "#b5643c", 3);

  /* the north wall: the living room in sage green, the kitchen in white tile with cupboards */
  for (let y = 0; y < NF; y++) for (let x = 0; x < W; x++) {
    let c: string;
    if (x < KX) {
      c = y > NF - 12 ? (y === NF - 11 ? "#f6f1e6" : y === NF - 1 ? "#6e5a45" : (x % 24 === 0) ? "#d9d0bf" : "#ece4d3") : (x % 12 === 0 && y % 2 ? shade("#8aa58a", 0.05) : y === 0 ? "#6f8a70" : "#8aa58a");
    } else {
      const top = y < 26; // the cupboards
      if (top) { const door = Math.floor((x - KX) / 24), dx = (x - KX) % 24; c = y === 25 ? "#4a5a4c" : dx === 0 || y === 0 ? "#5f7a66" : dx === 1 || y === 1 ? "#a9c2ad" : y > 22 ? "#6f8a74" : "#87a38c"; if (dx === 18 && y > 14 && y < 20) c = "#c99a3c"; void door; }
      else c = (y - 26) % 6 === 0 || ((x + (Math.floor((y - 26) / 6) % 2) * 6) % 12) === 0 ? "#cfc8bb" : (y - 26) % 6 === 1 ? "#ffffff" : "#f1ede4";
    }
    bg.set(x, y, c);
  }
  for (let x = 0; x < W; x++) { bg.set(x, NF, "#3a2e24"); for (let j = 1; j < 6; j++) if (dith(x, j, 1 - j / 6)) bg.blend(x, NF + j, "#141a30", 0.3); }
  // windows with curtains, and the light through them
  const win = (x0: number, w: number, kitchen = false) => {
    for (let y = 6; y < NF - (kitchen ? 22 : 10); y++) for (let x = x0; x < x0 + w; x++) {
      const fx = x - x0, fy = y - 6, inner = fx > 2 && fx < w - 3 && fy > 2;
      bg.set(x, y, !inner ? "#f6f1e6" : fx === Math.floor(w / 2) || fy === 14 ? "#e6dfd0" : fy < 10 ? "#bfe0f2" : (fx + fy) % 11 < 2 ? "#e6f4fb" : "#a6d2ea");
    }
    if (!kitchen) for (const cx of [x0 - 8, x0 + w]) for (let y = 3; y < NF - 6; y++) for (let i = 0; i < 9; i++) bg.set(cx + i, y, y === 3 ? "#7a4c2b" : i % 3 === 0 ? "#b84a3a" : i % 3 === 1 ? "#d06a52" : "#c45a44");
    p.beam([[x0 + 3, NF], [x0 + w - 3, NF], [x0 + w + 30, NF + 70], [x0 + 30, NF + 70]], "#fff0c6", 0.15);
  };
  win(17 * T, 56); win(2 * T - 6, 0); win(33.5 * T, 50, true);
  p.stamp(painting(30, 22, 2), 6.1 * T - 4, 14); p.stamp(painting(26, 34, 5), 15.2 * T, 12);

  // the interior wall between the upper and lower rooms: a top edge, then its face with a skirting board
  const doors: [number, number][] = [[9 * T, 11.5 * T], [20 * T, 24 * T], [33.5 * T, 36 * T]];
  const isDoor = (x: number) => doors.some(([a, b]) => x >= a && x < b);
  for (let x = 0; x < W; x++) {
    if (isDoor(x)) { for (let y = IW - 6; y < LOW; y++) bg.set(x, y, y < IW ? "#8a5a34" : y === IW ? "#5a3a20" : x < 15 * T ? "#46735f" : x < 28 * T ? "#8a5a34" : "#c97a52"); continue; }
    for (let y = IW - 6; y < IW; y++) bg.set(x, y, y === IW - 6 ? "#3a2e24" : y === IW - 5 ? "#d9cfbd" : "#c6bba8");
    for (let y = IW; y < LOW; y++) { const fy = y - IW; bg.set(x, y, fy > 26 ? (fy === 27 ? "#f6f1e6" : "#d9d0bf") : x < VX1 ? (x % 10 < 5 ? "#e4d6be" : "#dccdb3") : x < VX2 ? "#d9c9ae" : "#e9e0cf"); }
    bg.set(x, LOW, "#3a2e24"); for (let j = 1; j < 5; j++) if (dith(x, j, 1 - j / 5)) bg.blend(x, LOW + j, "#141a30", 0.28);
  }
  for (const [a, b] of doors) for (let y = IW - 6; y < LOW; y++) { bg.set(a - 1, y, "#7a4c2b"); bg.set(a - 2, y, "#a8733f"); bg.set(b, y, "#7a4c2b"); bg.set(b + 1, y, "#a8733f"); }
  // the side walls, the south wall, the walls between the lower rooms: seen from above
  const capAt = (x: number, y: number) => x < SW || x >= W - SW || y >= SOUTH || (y >= LOW - 2 && Math.abs(x - VX1) < 4 && !(y > 25.5 * T && y < 28 * T)) || (y >= LOW - 2 && Math.abs(x - VX2) < 4 && !(y > 25.5 * T && y < 28 * T));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!capAt(x, y)) continue;
    const front = y >= SOUTH && x >= 20 * T && x < 23 * T;
    if (front) { bg.set(x, y, y < SOUTH + 4 ? "#8a7a64" : "#2b241e"); continue; }
    const glass = (x >= W - SW && y >= LOW) || (y >= SOUTH && x >= VX2);
    if (glass) { const mull = y >= SOUTH ? x % 32 === 0 || y === SOUTH : y % 32 === 0 || x === W - SW; bg.set(x, y, mull ? "#e9e0cf" : (x - y + 999) % 14 < 2 ? "#cfe3e6" : "#8fb3bb"); continue; }
    const inner = !capAt(x - 1, y) || !capAt(x + 1, y) || !capAt(x, y - 1);
    bg.set(x, y, inner ? "#3a2e24" : (x + y) % 7 === 0 ? "#d2c6b1" : "#c6bba8");
  }
  // light through the sunroom's glass
  p.beam([[W - SW, LOW + 4], [W - SW, SOUTH], [W - SW - 120, SOUTH], [W - SW - 90, LOW + 4]], "#fff4cf", 0.12);

  /* solid parts */
  p.block(0, 0, p.w, 4); p.block(0, 0, 1, p.h); p.block(p.w - 1, 0, 1, p.h); p.block(0, 31, p.w, 1); p.open(20, 31, 3, 1);
  for (let tx = 0; tx < p.w; tx++) if (!isDoor(tx * T + 8)) p.block(tx, 19, 1, 3);
  for (const vx of [15, 28]) for (let ty = 21; ty < 31; ty++) if (ty < 26 || ty > 27) p.block(vx, ty);

  /* the living room */
  const fp = fireplace(); p.put(fp, 10.5 * T - 46, -4, NF + 10); p.block(8, 4, 6, 1);
  p.overs.push((x, t) => { // the fire
    const bx = 10.5 * T - 46 + 34, by = -4 + 52;
    for (let k = 0; k < 9; k++) { const h0 = 6 + ((Math.sin(t / (90 + k * 11) + k * 2) + 1) / 2) * 8; const fx = bx + k * 3; x.fillStyle = "#e0602a"; x.fillRect(fx, by + 10 - h0, 3, h0); x.fillStyle = "#ffb347"; x.fillRect(fx + 1, by + 12 - h0 * 0.7, 1, h0 * 0.6); }
    x.fillStyle = "#fff0a6"; x.fillRect(bx + 10, by + 6, 6, 3);
  });
  p.glow(10.5 * T, NF + 12, 70, "#ff9f4a", 0.22, true);
  const bc = bookcase(4 * T, 70); p.put(bc, 1.2 * T, -6, NF + 2); p.block(1, 4, 4, 1);
  const ct = coffeeTable(); p.put(ct, 10.5 * T - 38, 10.6 * T, 10.6 * T + 26); p.block(8, 11, 5, 1);
  p.spot("passage", 8, 11, 5, 1, "Read the passage");
  const sf = sofa(6); p.put(sf.seat, 7.5 * T, 14 * T + 2, 14 * T + 2); p.put(sf.back, 7.5 * T, 15 * T - 2, 15 * T + 24, true);
  for (let i = 7; i < 14; i++) p.seat(i, 14, 1); for (let i = 7; i < 14; i++) p.block(i, 15);
  p.put(armchair("right"), 4.6 * T, 10 * T, 10 * T + 28); p.seat(5, 10, 3);
  p.put(armchair("left", "#6f9a7a"), 15 * T, 10 * T, 10 * T + 28); p.seat(15, 10, 2);
  p.put(floorLamp(), 15.4 * T, 13 * T, 13 * T + 48); p.block(15, 15); p.glow(15.4 * T + 10, 13 * T + 8, 40, "#ffcf7a", 0.22);
  for (const [x, y, s, tall] of [[23.6, 6.2, 1, true], [1.6, 17.6, 2, true], [23.4, 17.8, 3, false]] as [number, number, number, boolean][]) { const pl = plantPot(s, tall); p.put(pl, x * T - 8, y * T - (tall ? 40 : 28), y * T + 12); p.block(Math.floor(x), Math.floor(y)); }

  /* the kitchen and dining */
  const cr = counterRun(14 * T); p.put(cr, 26 * T, NF - 14, NF + 22); p.block(26, 4, 14, 2);
  p.put(fridge(), 40.6 * T, NF - 34, NF + 22); p.block(40, 4, 3, 2);
  const dt = diningTable(9 * T); p.put(dt, 31 * T, 14 * T, 14 * T + 38); p.block(31, 14, 9, 2);
  for (const x of [32, 34.5, 37]) { p.put(chair("down"), x * T, 12.6 * T, 12.6 * T + 18); p.seat(Math.floor(x), 13, 0); p.put(chair("up"), x * T, 16.3 * T, 16.3 * T + 22); p.seat(Math.floor(x), 16, 1); }
  for (const x of [33, 38]) { p.put(pendant(), x * T - 10, 11 * T - 4, 18 * T, true); p.glow(x * T, 14.6 * T, 44, "#ffd38a", 0.2, true); }
  p.overs.push((x, t) => { for (const cx of [35.5 * T - 40 + 1, 35.5 * T + 30 + 1]) { const f = (Math.sin(t / 160 + cx) + 1) / 2; x.fillStyle = "#ffb347"; x.fillRect(cx - 0 + 0, 14 * T + 6 + (f > 0.5 ? 1 : 0), 1, 2); x.fillStyle = "#fff3b8"; x.fillRect(cx, 14 * T + 5, 1, 1); } });
  for (const [x, y, s] of [[41.8, 18, 5]]) { const pl = plantPot(s, true); p.put(pl, x * T - 8, y * T - 40, y * T + 12); p.block(Math.floor(x), Math.floor(y)); }

  /* the study: the prayer board, a cushion and candles before it; a desk; a reading chair */
  const pb = prayerBoard(); p.put(pb, 2 * T, IW - 18, IW);
  p.put(candles(), 3 * T + 6, LOW + 2, LOW + 18); p.block(3, 22, 3, 1);
  p.put(cushion("#8a6cc9"), 3.5 * T, 23.4 * T, 23.4 * T + 12); p.put(cushion("#b85c3f"), 5 * T, 23.4 * T, 23.4 * T + 12); p.seat(3, 23, 1); p.seat(5, 23, 1);
  p.spot("prayer", 1, 22, 7, 2, "Open the prayer board");
  p.overs.push((x, t) => { for (const [cx, h] of [[3 * T + 6 + 7, 9], [3 * T + 6 + 15, 12], [3 * T + 6 + 23, 8]] as [number, number][]) { const f = (Math.sin(t / 150 + cx) + 1) / 2; x.fillStyle = "#ffb347"; x.fillRect(cx, LOW + 10 - h - 2 + (f > 0.5 ? 1 : 0), 1, 2); x.fillStyle = "#fff3b8"; x.fillRect(cx, LOW + 10 - h - 3, 1, 1); } });
  p.glow(3 * T + 20, LOW + 2, 30, "#ffcf7a", 0.28, true);
  p.put(desk(), 10.4 * T, 23 * T, 23 * T + 34); p.block(10, 23, 4, 2); p.put(deskChair(), 11.4 * T, 25.2 * T, 25.2 * T + 20); p.seat(11, 25, 1);
  p.glow(10.4 * T + 50, 22.4 * T + 12, 30, "#ffe6a8", 0.24);

  /* the hall */
  p.put(console_(), 15.8 * T, 29 * T, 29 * T + 26); p.block(16, 29, 3, 1);
  p.stamp(coatHooks(), 15.6 * T, IW + 4);
  p.put(stairs(3 * T, 7 * T), 24.6 * T, LOW, LOW + 4); p.block(24, 22, 4, 7);
  // the front door, open, and daylight on the floor
  p.put(sprite(5, 34, (r) => { fill(r, 0, 0, 5, 34, rr(5, 34, 1), WALNUT); r.rect(1, 6, 1, 22, shade("#7a4c2b", 0.25)); r.rect(2, 16, 2, 2, "#c99a3c"); }), 23 * T - 5, SOUTH - 34, SOUTH);
  p.glow(21.5 * T, SOUTH + 2, 44, "#fff3d6", 0.18);

  /* the sunroom */
  p.put(teaTable(), 35 * T - 17, 25.6 * T, 25.6 * T + 26); p.block(34, 26, 2, 1);
  p.put(wicker("right"), 32.4 * T, 25 * T, 25 * T + 28); p.seat(32, 25, 3);
  p.put(wicker("left"), 36.6 * T, 25 * T, 25 * T + 28); p.seat(37, 25, 2);
  p.put(lemonTree(), 40.4 * T, 22 * T - 2, 22 * T + 56); p.block(40, 24, 2, 2);
  for (const [x, y, s] of [[42, 29.6, 9]]) { const pl = plantPot(s, s % 2 === 0); p.put(pl, x * T - 8, y * T - (s % 2 === 0 ? 40 : 28), y * T + 12); p.block(Math.floor(x), Math.floor(y)); }
  // hanging plants over the sunroom
  for (const x of [31, 39]) p.put(sprite(26, 34, (r) => { for (let j = 0; j < 12; j++) r.set(13, j, "#6b4426"); fill(r, 6, 10, 14, 9, ell(14, 9), ramp("#c8643c")); for (let k = 0; k < 60; k++) { const a = hash(k, x, 1) * Math.PI, d = hash(k, x, 2) * 12; r.set(13 + Math.cos(a) * d * 1.1, 14 + Math.sin(a) * d * 1.5, hash(k, x, 3) > 0.5 ? "#4f9a40" : "#6fb04f"); } }), x * T, 22.6 * T, H, true);

  p.spawn = [21, 29];
  void SAGE; void CREAM; void BRICK; void box;
}
export type { Raster };
