/**
 * The stone chapel: a whole church inside.
 *  - the east end: a tall wall with a rose window, four lancets in coloured glass and a plain wooden cross
 *  - a raised chancel up two broad steps behind a rail: the altar, the lectern (the passage), a grand piano,
 *    and the prayer corner, with a board of prayers and a stand of candles
 *  - the nave: eight rows of pews either side of a red runner, under brass chandeliers, between columns
 *  - the side aisles: a stone font; a children's corner with a rug and cushions; sunlight through the windows
 *  - the entrance hall: open doors, a welcome table with a guest book, a coat rack, shelves of Bibles
 * God is never drawn; the cross is the only symbol. Original art (docs/animation-style.md).
 */
import { Plan, T, sprite } from "../roomplan";
import { ramp, shade, mix, fill, box, rr, ell, shadow, shadowRect, slabs, marble, boards, rug, hash, dith, type Img, type Raster, type Ramp } from "../roomkit";

const STONE = ramp("#b8ad9b"), DARK_STONE = ramp("#7d7365"), OAK = ramp("#a8733f"), WALNUT = ramp("#7a4c2b"), BRASS = ramp("#c99a3c"), RED = ramp("#9b2f34"), IRON = ramp("#3d3a44");
const edge = (n: number) => { const r = n & 255, g = (n >> 8) & 255, b = (n >> 16) & 255; return mix(mix(`#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`, "#1a1022", 0.45), "#20203f", 0.3); };

/* ───────────── props ───────────── */
function glass(r: Raster, a: number, b: number, w: number, h: number, inside: (i: number, j: number) => boolean, pal: string[], seed: number) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!inside(i, j)) continue;
    const cell = Math.floor(i / 4) + Math.floor(j / 5) * 7, c = pal[Math.floor(hash(cell, seed, 3) * pal.length)];
    const lead = i % 4 === 0 || j % 5 === 0;
    r.set(a + i, b + j, lead ? "#2e2a33" : j % 5 === 1 && i % 4 === 1 ? shade(c, 0.35) : c);
  }
}
function lancet(w: number, h: number, pal: string[], seed: number): Img {
  return sprite(w + 4, h + 4, (r) => {
    const arch = (i: number, j: number) => i >= 0 && i < w && j >= 0 && j < h && !(j < w / 2 && Math.hypot(i + 0.5 - w / 2, j - w / 2) > w / 2);
    for (let j = 0; j < h + 4; j++) for (let i = 0; i < w + 4; i++) if (arch(i - 2, j - 2) || arch(i - 1, j - 2) || arch(i - 3, j - 2) || arch(i - 2, j - 1) || arch(i - 2, j - 3)) r.set(i, j, "#d9cfbd");
    glass(r, 2, 2, w, h, arch, pal, seed);
    for (let i = 1; i < w + 3; i++) { r.set(i, h + 2, "#8b8170"); r.set(i, h + 3, "#6e6555"); }
  });
}
function rose(R: number): Img {
  const S = R * 2 + 6;
  return sprite(S, S, (r) => {
    const c = S / 2;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const dx = i + 0.5 - c, dy = j + 0.5 - c, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (d > R + 3) continue;
      if (d > R) { r.set(i, j, d > R + 2 ? "#8b8170" : "#ddd3c1"); continue; }
      const petal = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 12), pr = d / R;
      const lead = Math.abs(((a + Math.PI) / (Math.PI * 2)) * 12 - petal - 0.5) > 0.44 || Math.abs(pr - 0.38) < 0.05 || Math.abs(pr - 0.72) < 0.04;
      let col = pr < 0.38 ? (pr < 0.16 ? "#f6d77a" : "#e0a83a") : pr < 0.72 ? (petal % 2 ? "#3d6fc2" : "#b8343c") : (petal % 3 === 0 ? "#3f9a62" : petal % 3 === 1 ? "#5a86d6" : "#7c4fb0");
      if (lead) col = "#2e2a33"; else if (dx + dy < -R * 0.3) col = shade(col, 0.18);
      r.set(i, j, col);
    }
  });
}
function cross(): Img { return sprite(22, 40, (r) => { fill(r, 8, 0, 6, 40, rr(6, 40, 1), WALNUT); fill(r, 0, 9, 22, 6, rr(22, 6, 1), WALNUT); r.rect(9, 1, 1, 37, shade("#7a4c2b", 0.25)); r.rect(1, 10, 20, 1, shade("#7a4c2b", 0.25)); }); }
function altar(w: number): Img { // stone, a white cloth with a gold band falling over the front, candles, the open Bible
  return sprite(w, 44, (r) => {
    shadowRect(r, 3, 38, w - 2, 6, 0.32);
    box(r, 0, 10, w, 12, 20, STONE, 2);
    for (let i = 4; i < w - 4; i += 12) fill(r, i, 26, 8, 12, rr(8, 12, 1), ramp("#a69b89"));
    fill(r, 2, 9, w - 4, 13, rr(w - 4, 13, 2), ramp("#f3efe6"), { flat: true });
    fill(r, w / 2 - 12, 9, 24, 24, rr(24, 24, 1), ramp("#f3efe6"));
    r.rect(w / 2 - 10, 22, 20, 2, "#d9b24a"); r.rect(w / 2 - 10, 29, 20, 2, "#d9b24a");
    r.rect(w / 2 - 1, 24, 3, 5, "#d9b24a"); r.rect(w / 2 - 3, 25, 7, 2, "#d9b24a");
    // the open Bible on a cushion
    fill(r, w / 2 - 11, 8, 22, 9, rr(22, 9, 2), RED);
    r.rect(w / 2 - 10, 9, 10, 6, "#fbf6e8"); r.rect(w / 2, 9, 10, 6, "#efe5cf"); r.rect(w / 2, 9, 1, 7, "#8a6a44");
    for (let j = 10; j < 15; j += 2) { r.rect(w / 2 - 8, j, 7, 1, "#c9bea5"); r.rect(w / 2 + 2, j, 7, 1, "#c9bea5"); }
    // candlesticks and two vases of lilies
    for (const cx of [10, w - 12]) { fill(r, cx - 2, 2, 5, 12, rr(5, 12, 1), BRASS); r.rect(cx - 1, -4 + 4, 3, 5, "#f6f0e2"); }
    for (const cx of [22, w - 24]) { fill(r, cx - 3, 6, 7, 8, rr(7, 8, 2), ramp("#e7e3da")); for (const [dx, dy] of [[-3, -1], [0, -3], [3, -1], [-1, 1], [2, 1]]) { r.set(cx + dx, 6 + dy, "#ffffff"); r.set(cx + dx + 1, 6 + dy, "#f2e8c9"); r.set(cx + dx, 7 + dy, "#4f8a3a"); } }
  }, edge);
}
function lectern(): Img { // a carved wooden lectern with an open Bible
  return sprite(30, 46, (r) => {
    shadow(r, 17, 41, 13, 4);
    box(r, 5, 18, 20, 4, 18, WALNUT, 1);
    for (let j = 25; j < 38; j += 4) r.rect(8, j, 14, 1, shade("#7a4c2b", -0.25));
    r.rect(12, 26, 6, 1, "#d9b24a"); r.rect(14, 23, 2, 8, "#d9b24a");
    box(r, 2, 38, 26, 4, 4, WALNUT, 1);
    box(r, 0, 4, 30, 12, 5, OAK, 2);
    fill(r, 4, 2, 22, 12, rr(22, 12, 1), RED);
    r.rect(5, 3, 10, 9, "#fbf6e8"); r.rect(15, 3, 10, 9, "#efe5cf"); r.rect(15, 3, 1, 10, "#8a6a44");
    for (let j = 4; j < 11; j += 2) { r.rect(6, j, 8, 1, "#c9bea5"); r.rect(17, j, 7, 1, "#c9bea5"); }
    r.rect(19, 11, 1, 6, "#c9a23a");
  }, edge);
}
function piano(): Img { // a grand piano seen from above, lid up, and its bench
  return sprite(66, 56, (r) => {
    shadow(r, 36, 44, 30, 9, 0.3);
    const body = (i: number, j: number) => { if (i < 0 || j < 0 || i >= 58 || j >= 40) return false; if (j < 12) return true; const t = (j - 12) / 28; return i < 58 - t * t * 26 - (t > 0.8 ? (t - 0.8) * 60 : 0); };
    fill(r, 2, 4, 58, 40, body, ramp("#2a2630"), { lip: 0 });
    for (let j = 6; j < 40; j++) for (let i = 6; i < 50; i++) if (body(i - 2, j - 4) && body(i + 4, j + 2) && (i + j) % 11 === 0) r.set(i, j, "#4a4554");
    // inside, under the open lid: the gold frame and the strings
    for (let j = 9; j < 40; j++) for (let i = 6; i < 56; i++) { if (!body(i - 2 + 4, j - 4 + 3) || !body(i - 2 - 2, j - 4 - 3)) continue; const gold = (i * 3 + j * 2) % 23 < 2 || j % 9 === 0; r.set(i, j, gold ? "#c99a3c" : i % 2 ? "#8a6a3a" : "#a8823e"); }
    for (let j = 8; j < 40; j++) { const t = (j - 8) / 32; r.set(Math.round(54 - t * t * 22), j, "#6a6478"); }
    // keys
    r.rect(4, 0, 50, 6, "#f4f1ea"); for (let i = 5; i < 53; i += 3) r.set(i, 5, "#9b968a");
    for (let i = 6; i < 52; i += 3) if (i % 21 !== 0 && i % 21 !== 9) r.rect(i, 0, 2, 3, "#1e1b24");
    r.rect(3, 6, 52, 1, "#1a1720");
    // music stand with an open book
    r.rect(18, 8, 18, 5, "#1a1720"); r.rect(19, 9, 8, 3, "#f4efdf"); r.rect(27, 9, 8, 3, "#ece4cf");
    // legs
    for (const [x, y] of [[6, 44], [50, 30], [24, 48]]) r.rect(x, y - 1, 3, 4, "#1a1720");
    // the bench, in front of the keys (towards us)
    box(r, 14, 46, 30, 6, 4, ramp("#2a2630"), 1);
  }, edge);
}
function pew(len: number) {
  const w = len * T;
  const seat = sprite(w, 14, (r) => { box(r, 0, 2, w, 8, 3, OAK, 2); fill(r, 3, 2, w - 6, 6, rr(w - 6, 6, 2), RED, { flat: true }); for (let i = 18; i < w - 6; i += 18) r.rect(i, 3, 1, 4, shade("#9b2f34", -0.25)); });
  const back = sprite(w, 18, (r) => {
    box(r, 0, 3, w, 5, 8, WALNUT, 2);
    for (let i = 8; i < w - 8; i += 16) r.rect(i, 10, 10, 1, shade("#7a4c2b", 0.18));
    for (const x of [0, w - 6]) { fill(r, x, 0, 6, 17, rr(6, 17, 2), WALNUT); r.rect(x + 1, 2, 1, 12, shade("#7a4c2b", 0.25)); }
    // a shelf for Bibles on the back
    for (let i = 10; i < w - 10; i += 24) { r.rect(i, 9, 6, 3, "#2f4f8a"); r.rect(i + 7, 9, 5, 3, "#8a2f34"); }
  }, edge);
  return { seat, back };
}
function column(): Img {
  return sprite(30, 64, (r) => {
    shadowRect(r, 8, 54, 22, 8, 0.3);
    box(r, 2, 52, 26, 6, 5, STONE, 1);
    for (let j = 8; j < 54; j++) for (let i = 7; i < 23; i++) {
      const u = (i - 7) / 16, c = u < 0.18 ? "#dcd3c2" : u < 0.45 ? "#cbc1ae" : u < 0.75 ? "#b3a895" : "#968b78";
      r.set(i, j, (i === 7 || i === 22) ? "#5e5648" : (i - 7) % 4 === 2 && u > 0.2 ? shade(c, -0.06) : c);
    }
    box(r, 3, 2, 24, 5, 5, STONE, 1);
    r.rect(5, 10, 20, 1, "#8b8170");
  }, edge);
}
function font(): Img { // an eight-sided stone font on a stem
  return sprite(36, 44, (r) => {
    shadow(r, 20, 39, 15, 4);
    box(r, 12, 18, 12, 3, 16, STONE, 1);
    box(r, 8, 34, 20, 3, 3, STONE, 1);
    const oct = (i: number, j: number) => i >= 0 && j >= 0 && i < 36 && j < 20 && Math.abs(i + 0.5 - 18) + Math.abs(j + 0.5 - 10) * 1.6 < 22 && Math.abs(i + 0.5 - 18) < 17 && Math.abs(j + 0.5 - 10) < 9.6;
    fill(r, 0, 2, 36, 20, oct, STONE);
    for (let j = 6; j < 18; j++) for (let i = 5; i < 31; i++) if (Math.abs(i + 0.5 - 18) + Math.abs(j - 10.5) * 1.7 < 15 && Math.abs(i + 0.5 - 18) < 12) r.set(i, j, j < 9 ? "#3d6f86" : hash(i, j, 2) > 0.9 ? "#a9d6e6" : "#5f9cb8");
    for (let j = 20; j < 26; j++) for (let i = 2; i < 34; i++) if (Math.abs(i + 0.5 - 18) < 16 - (j - 20) * 0.6) r.set(i, j, j === 25 ? "#6e6555" : (i % 9 === 0) ? "#8b8170" : "#a69b89");
  }, edge);
}
function votives(): Img { // a tiered iron stand of small candles in red and amber glass
  return sprite(52, 34, (r) => {
    shadowRect(r, 2, 28, 50, 6, 0.3);
    for (let tier = 0; tier < 3; tier++) { const y = 6 + tier * 8; box(r, tier * 3, y, 52 - tier * 6, 4, 3, IRON, 1); }
    for (let i = 1; i < 52; i += 1) if (i % 6 === 0) r.rect(i, 28, 1, 5, "#2a2830");
  }, edge);
}
export function prayerBoard(): Img { // a cork board in an oak frame, thick with folded notes
  return sprite(78, 46, (r) => {
    box(r, 0, 0, 78, 40, 4, OAK, 2);
    for (let j = 4; j < 37; j++) for (let i = 4; i < 74; i++) r.set(i, j, hash(i, j, 3) > 0.8 ? "#b98d5a" : "#c99c66");
    const cols = ["#fbf3d6", "#f7e1e6", "#e2eef9", "#eef6df", "#ffffff", "#fff0b8"];
    for (let k = 0; k < 22; k++) {
      const x = 6 + Math.floor(hash(k, 1, 9) * 60), y = 6 + Math.floor(hash(k, 2, 9) * 24), c = cols[k % cols.length];
      r.rect(x + 1, y + 1, 9, 8, "#8a6a44"); r.rect(x, y, 9, 8, c); r.rect(x, y, 9, 1, shade(c, 0.3));
      for (let j = y + 3; j < y + 7; j += 2) r.rect(x + 2, j, 5 - (j % 4), 1, "#a99d86");
      r.set(x + 4, y + 1, ["#d8434f", "#3f7ad6", "#3f9a52"][k % 3]);
    }
    r.rect(30, -0 + 0, 18, 3, "#d9b24a");
  }, edge);
}
function chandelier(): Img { // a brass ring of candles, seen from below the chains
  return sprite(44, 30, (r) => {
    for (let j = 0; j < 10; j++) r.set(22, j, j % 2 ? "#6e5a2a" : "#a88433");
    for (let j = 0; j < 14; j++) for (let i = 0; i < 44; i++) { const d = Math.hypot((i + 0.5 - 22) / 20, (j + 0.5 - 7) / 6); if (d <= 1 && d > 0.72) r.set(i, j + 12, j < 7 ? "#e0b44c" : "#a07a2c"); }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, x = Math.round(22 + Math.cos(a) * 17), y = Math.round(19 + Math.sin(a) * 5); r.rect(x - 1, y - 6, 3, 5, "#f6f0e2"); r.set(x, y - 8, "#ffd36b"); r.set(x, y - 7, "#ffb347"); r.set(x, y - 9, "#fff3b8"); }
  });
}
export function plantPot(seed: number, tall = false): Img { // a leafy plant in a glazed pot
  const W2 = 28, H2 = tall ? 52 : 40;
  return sprite(W2, H2, (r) => {
    shadow(r, 15, H2 - 4, 10, 3);
    const greens = [ramp("#3f8a3a"), ramp("#4f9a40"), ramp("#5fae4a")];
    const n = tall ? 11 : 8;
    for (let k = 0; k < n; k++) {
      const ang = -Math.PI / 2 + (k / (n - 1) - 0.5) * 2.6 + (hash(seed, k, 3) - 0.5) * 0.3, len = (tall ? 16 : 11) + hash(seed, k, 4) * 6;
      const bx = 14, by = H2 - 15, lx = bx + Math.cos(ang) * len, ly = by + Math.sin(ang) * len * (tall ? 1.4 : 1);
      const G = greens[k % 3];
      for (let s = 0; s < 1; s += 0.05) { const x = bx + (lx - bx) * s, y = by + (ly - by) * s, wdt = Math.sin(s * Math.PI) * 2.6; for (let q = -wdt; q <= wdt; q += 0.5) r.set(x - Math.sin(ang) * q, y + Math.cos(ang) * q, q < -wdt + 1 ? G.l : q > wdt - 1 ? G.d : G.b); }
    }
    fill(r, 6, H2 - 15, 16, 13, (i, j) => j >= 0 && j < 13 && i >= Math.floor(j / 4) && i < 16 - Math.floor(j / 4), ramp("#c8643c"));
    box(r, 5, H2 - 17, 18, 2, 2, ramp("#d97a4f"), 1);
  }, edge);
}
export function lilyPot(): Img {
  return sprite(24, 40, (r) => {
    shadow(r, 13, 36, 9, 3);
    for (let k = 0; k < 7; k++) { const x = 6 + k * 2, top = 8 + (k % 3) * 4; for (let j = top; j < 28; j++) r.set(x + (j % 7 === 0 ? 1 : 0), j, j % 3 ? "#4f8a3a" : "#3f7a30"); }
    for (const [x, y] of [[5, 8], [12, 5], [18, 9], [9, 12], [16, 14]]) { for (const [dx, dy] of [[0, 0], [-2, 1], [2, 1], [-1, 2], [1, 2], [0, 3]]) r.set(x + dx, y + dy, dy === 0 ? "#ffffff" : dy === 3 ? "#e6dfcf" : "#f6f2ea"); r.set(x, y + 2, "#e8b24a"); }
    box(r, 4, 26, 16, 3, 9, ramp("#e9e4da"), 1);
  }, edge);
}
export function table(w: number, h: number, cloth?: string): Img {
  return sprite(w, h + 10, (r) => {
    shadowRect(r, 2, h + 4, w - 2, 6);
    for (const x of [2, w - 6]) fill(r, x, h - 2, 4, 10, rr(4, 10, 1), WALNUT);
    box(r, 0, 0, w, h, 3, OAK, 2);
    if (cloth) fill(r, 3, 1, w - 6, h - 2, rr(w - 6, h - 2, 1), ramp(cloth), { flat: true });
  }, edge);
}
function guestTable(): Img {
  const img = table(4 * T, 20, "#f1ece0");
  const r2 = sprite(64, 30, (r) => {
    // guest book, a pen, a candle in a jar, a small vase
    fill(r, 18, 4, 22, 12, rr(22, 12, 1), ramp("#2f4f8a")); r.rect(19, 5, 10, 9, "#fbf6e8"); r.rect(29, 5, 10, 9, "#f0e7d2"); r.rect(29, 5, 1, 10, "#2f4f8a"); for (let j = 6; j < 13; j += 2) r.rect(20, j, 8, 1, "#b9ae96");
    r.rect(36, 8, 6, 1, "#1f1c24");
    fill(r, 8, 3, 6, 8, rr(6, 8, 2), ramp("#d9cfa0")); r.set(10, 2, "#ffd36b"); r.set(10, 1, "#fff3b8");
    fill(r, 48, 4, 6, 8, rr(6, 8, 2), ramp("#5a86d6")); for (const [dx, dy] of [[0, -2], [-2, -1], [2, -1]]) { r.set(51 + dx, 4 + dy, "#f2cf4a"); r.set(51 + dx, 5 + dy, "#e86f8e"); }
  });
  const c = sprite(64, 30, () => {}); const g = c.getContext("2d")!; g.drawImage(img, 0, 0); g.drawImage(r2, 0, 0); return c;
}
function coatRack(): Img {
  return sprite(26, 52, (r) => {
    shadow(r, 14, 48, 10, 3);
    fill(r, 11, 6, 4, 42, rr(4, 42, 1), WALNUT); fill(r, 5, 45, 16, 4, rr(16, 4, 1), WALNUT);
    for (const [x, y, c] of [[3, 8, "#4a6fa8"], [15, 10, "#b5643c"], [8, 14, "#5a7a3a"]] as [number, number, string][]) fill(r, x, y, 9, 20, rr(9, 20, 3), ramp(c));
    fill(r, 7, 0, 12, 8, rr(12, 8, 3), ramp("#6b4a2e"));
  }, edge);
}
export function shelf(w: number): Img { // a low shelf of Bibles and hymn books
  return sprite(w, 34, (r) => {
    shadowRect(r, 2, 28, w - 2, 6);
    box(r, 0, 0, w, 4, 26, WALNUT, 2);
    const books = ["#2f4f8a", "#8a2f34", "#2f6a4a", "#2f4f8a", "#5a3f7a", "#8a2f34"];
    for (const sy of [6, 17]) { r.rect(3, sy, w - 6, 9, "#3a2416"); let i = 4; while (i < w - 6) { const bw = 3, c = books[Math.floor(hash(i, sy, 3) * books.length)]; r.rect(i, sy + 1, bw, 8, c); r.set(i, sy + 1, shade(c, 0.35)); r.set(i + 1, sy + 4, "#d9b24a"); i += bw + (hash(i, sy, 4) > 0.85 ? 2 : 0); } r.rect(2, sy + 9, w - 4, 2, "#a8733f"); }
  }, edge);
}
export function cushion(c: string): Img { return sprite(16, 12, (r) => { shadow(r, 9, 9, 7, 2.5); fill(r, 0, 0, 16, 10, rr(16, 10, 4), ramp(c)); r.set(8, 4, shade(c, -0.3)); }, edge); }
function blocks(): Img {
  return sprite(26, 16, (r) => {
    for (const [x, y, c, l] of [[0, 6, "#e0604a", "A"], [8, 7, "#4f86d9", "B"], [16, 5, "#f2c94c", "C"], [5, 0, "#5aa866", ""]] as [number, number, string, string][]) { box(r, x, y, 8, 4, 4, ramp(c), 1); if (l) r.rect(x + 3, y + 5, 2, 2, "#fff"); }
  });
}
function lowTable(): Img { return sprite(40, 24, (r) => { shadowRect(r, 2, 18, 38, 5); for (const x of [3, 33]) r.rect(x, 12, 4, 8, "#7a4c2b"); box(r, 0, 2, 40, 10, 3, ramp("#d9a46b"), 2); for (const [x, c] of [[8, "#e86f8e"], [18, "#4f86d9"], [26, "#f2c94c"]] as [number, string][]) r.rect(x, 4, 7, 5, c); }, edge); }
function rail(w: number): Img { // the chancel rail: oak, turned balusters
  return sprite(w, 22, (r) => {
    shadowRect(r, 1, 18, w, 4, 0.25);
    for (let i = 3; i < w - 3; i += 6) { fill(r, i, 6, 4, 13, rr(4, 13, 1), OAK); r.set(i + 1, 10, shade("#a8733f", 0.3)); }
    box(r, 0, 2, w, 4, 3, WALNUT, 1);
    for (const x of [0, w - 6]) fill(r, x, 0, 6, 20, rr(6, 20, 1), WALNUT);
  }, edge);
}

/* ───────────── the chapel ───────────── */
export function chapel(p: Plan) {
  const { W, H, bg } = p;
  p.outside = "#2a2420";
  const SW = 24;                 // side walls, px
  const NF = 5 * T;              // the north wall's face height
  const CH0 = NF, CH1 = 11 * T;  // chancel
  const NAVE1 = 28.5 * T;        // the end of the nave, where the entrance hall begins
  const SOUTH = 32 * T;
  const AX0 = 18.5 * T, AX1 = 21.5 * T; // the aisle
  const COLW = 8 * T + 8, COLE = 31 * T + 8;

  /* floors */
  const inRoom = (x: number, y: number) => x >= SW && x < W - SW && y >= NF && y < SOUTH;
  slabs(bg, (x, y) => inRoom(x, y), 32, 16, ["#c9bfad", "#c1b6a3", "#d0c7b6"], "#8f8574", 3);
  boards(bg, (x, y) => inRoom(x, y) && y < CH1, 8, ["#9c6a3e", "#93623a", "#a57244"], "#5e3d22", 6);
  marble(bg, (x, y) => inRoom(x, y) && y >= CH1 + T && y < NAVE1 && x >= COLW + 12 && x < COLE - 12, 16);
  // the nave's border: a band of dark stone
  for (let y = CH1 + T; y < NAVE1; y++) for (let x = COLW + 8; x < COLE - 8; x++) if (x < COLW + 12 || x >= COLE - 12 || y >= NAVE1 - 4) bg.set(x, y, (x + y) % 4 ? "#6f6658" : "#7d7466");
  // the red runner up the aisle, over the steps, to the altar
  rug(bg, AX0 | 0, CH0 + 2 * T, AX1 - AX0, SOUTH - CH0 - 2 * T - 4, "#9b2f34", "#c9a24a", "#c9a24a", 1);
  // the chancel steps: two broad stone treads across the whole church
  for (let x = SW; x < W - SW; x++) for (let j = 0; j < T; j++) {
    const y = CH1 + j, k = j < 8 ? 0 : 1, w2 = j % 8;
    if (x >= AX0 && x < AX1 && w2 > 1) { bg.set(x, y, w2 < 3 ? "#7a2328" : (x - AX0) < 2 || (AX1 - x) <= 2 ? "#c9a24a" : "#9b2f34"); continue; }
    bg.set(x, y, w2 === 0 ? "#e6dfd1" : w2 < 3 ? "#d8cfbe" : w2 < 6 ? "#a99f8d" : w2 === 7 ? "#6e6555" : "#978d7b");
    void k;
  }
  for (let x = SW; x < W - SW; x++) for (let j = 0; j < 5; j++) if (dith(x, j, 1 - j / 5)) bg.blend(x, CH1 + T + j, "#141a30", 0.28);
  // rugs: the children's corner, the doormat
  rug(bg, 33 * T, 19 * T, 5 * T, 5 * T, "#3f7a6a", "#e2b543", "#f1d58a", 4);
  rug(bg, AX0 - 8, SOUTH - 2 * T, AX1 - AX0 + 16, 2 * T - 2, "#6b4a2e", "#3d2a1a", "#a07a4a", 2);

  /* the north wall: wainscot, ashlar, the windows and the cross */
  for (let y = 0; y < NF; y++) for (let x = 0; x < W; x++) {
    let c: string;
    if (y >= NF - 16) { const pnl = Math.floor(x / 32), px2 = x % 32, py = y - (NF - 16); c = py === 0 ? "#5a3a20" : py === 1 ? "#a8733f" : py === 15 ? "#3a2416" : px2 === 0 || px2 === 31 ? "#5a3a20" : px2 === 1 || py === 2 ? "#8f5f33" : py > 12 ? "#6e4527" : hash(pnl, 1, 2) > 0.5 ? "#7d5030" : "#83552f"; }
    else { const row = Math.floor(y / 9), off = row % 2 ? 11 : 0, blk = Math.floor((x + off) / 22), base = ["#c2b8a6", "#bbb09d", "#c8bfae"][Math.floor(hash(blk, row, 5) * 3)];
      c = y % 9 === 0 || (x + off) % 22 === 0 ? "#8b8170" : y % 9 === 1 ? shade(base, 0.12) : y % 9 === 8 ? shade(base, -0.08) : base; }
    bg.set(x, y, c);
  }
  for (const px of [8.2, 15.6, 24.4, 31.8]) for (let y = 0; y < NF - 16; y++) for (let i = 0; i < 12; i++) { const x = px * T + i - 6; bg.set(x, y, i === 0 || i === 11 ? "#8b8170" : i === 1 ? "#ddd4c3" : i > 8 ? "#aaa08e" : y % 18 === 0 ? "#a69c8a" : "#cfc6b4"); }
  for (let x = 0; x < W; x++) { bg.set(x, 0, "#6e6555"); bg.set(x, 1, "#d8cfbe"); bg.set(x, 2, "#bdb3a1"); bg.set(x, 3, "#8b8170"); }
  for (let x = 0; x < W; x++) { bg.set(x, NF, "#2e2620"); bg.set(x, NF + 1, "#4a3e33"); for (let j = 2; j < 7; j++) if (dith(x, j, 1 - j / 7)) bg.blend(x, NF + j, "#141a30", 0.3); }
  const pals = [["#3d6fc2", "#5a86d6", "#2f4f8a", "#e0a83a", "#b8343c"], ["#b8343c", "#e0a83a", "#f6d77a", "#3d6fc2"], ["#3f9a62", "#5a86d6", "#f6d77a", "#7c4fb0"], ["#7c4fb0", "#3d6fc2", "#b8343c", "#e0a83a"]];
  [3.6, 10.6, 26.6, 33.6].forEach((tx, k) => p.stamp(lancet(24, 54, pals[k], k + 1), tx * T, 4));
  p.stamp(rose(25), W / 2 - 28, 2);
  p.stamp(cross(), W / 2 - 11, NF - 38);
  // the side walls and the south wall, seen from above: a thick cap of stone with windows set in it
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const side = x < SW || x >= W - SW, south = y >= SOUTH;
    if (!side && !south) continue;
    if (south && !side && x >= AX0 && x < AX1) { bg.set(x, y, y < SOUTH + 6 ? "#8f8574" : "#2a2420"); continue; } // the doorway, onto the dark outside
    const inner = side ? (x < SW ? SW - 1 - x : x - (W - SW)) : y - SOUTH;
    const row = Math.floor(y / 8), blk = Math.floor((x + (row % 2) * 6) / 12);
    let c = hash(blk, row, 7) > 0.5 ? "#8a8070" : "#80766a";
    if (y % 8 === 0 || (x + (row % 2) * 6) % 12 === 0) c = "#6a6154";
    if (inner === 0 || (south && y === SOUTH)) c = "#4a4238"; else if (inner === 1) c = "#a39887";
    bg.set(x, y, c);
  }
  // windows in the side walls (glass seen edge-on) and the sunlight they let in, from the west, the afternoon side
  for (const wy of [14, 20, 26]) {
    for (const xs of [[0, SW], [W - SW, W]]) for (let y = wy * T - 16; y < wy * T + 16; y++) for (let x = xs[0]; x < xs[1]; x++) {
      const fy = y - (wy * T - 16), inner = x < SW ? SW - 1 - x : x - (W - SW);
      let c = fy < 3 || fy > 28 ? (fy === 0 || fy === 31 ? "#5e5648" : "#d9cfbd") : inner < 2 ? "#e6ddcb" : x % 4 === 0 ? "#3a3640" : fy % 7 === 0 ? "#3a3640" : (x + fy) % 9 < 2 ? "#eaf3fb" : fy % 7 < 3 ? "#a8c8e8" : "#bcd6ef";
      if (inner > SW - 3) c = "#6a6154";
      bg.set(x, y, c);
    }
    p.beam([[SW, wy * T - 12], [SW, wy * T + 12], [SW + 230, wy * T + 12 + 120], [SW + 230, wy * T - 12 + 100]], "#fff0c6", 0.16);
    p.beam([[W - SW, wy * T - 12], [W - SW, wy * T + 12], [W - SW - 60, wy * T + 40], [W - SW - 60, wy * T + 14]], "#dfeaff", 0.08);
  }
  // coloured light from the lancets onto the chancel floor
  [[4, "#7fa8ff"], [11, "#ffb37a"], [27, "#9fe0a8"], [34, "#c9a2ff"]].forEach(([tx, c]) => { const x = (tx as number) * T + 2; p.beam([[x, NF], [x + 18, NF], [x + 30, CH1 - 6], [x + 10, CH1 - 6]], c as string, 0.14); });
  p.glow(W / 2, NF + 22, 60, "#ffd9a0", 0.16);

  /* solid parts */
  p.block(0, 0, p.w, 5); p.block(0, 0, 2, p.h); p.block(p.w - 2, 0, 2, p.h); p.block(0, 32, p.w, 2); p.open(19, 32, 2, 2);

  /* the chancel */
  const al = altar(6 * T); p.put(al, W / 2 - 3 * T, CH0 + 4, CH0 + 44); p.block(17, 5, 6, 3);
  const lc = lectern(); p.put(lc, 12 * T - 7, CH0 + 34, CH0 + 80); p.block(12, 7, 2, 2);
  p.spot("passage", 12, 7, 2, 2, "Read the passage");
  const pn = piano(); p.put(pn, 3 * T - 6, CH0 + 22, CH0 + 78); p.block(2, 6, 4, 3);
  p.seat(4, 9, 1);
  // the prayer corner: the board on the wall, the candles before it
  const pb = prayerBoard(); p.put(pb, 28.7 * T, NF - 54, NF);
  const VX = 29.4 * T; const vt = votives(); p.put(vt, VX, CH0 + 10, CH0 + 44); p.block(29, 5, 4, 2);
  p.spot("prayer", 29, 5, 4, 2, "Open the prayer wall");
  for (let k = 0; k < 18; k++) { const tier = k % 3, i = Math.floor(k / 3); p.glow(VX + 4 + tier * 3 + i * 7, CH0 + 13 + tier * 8, 6, "#ffb347", 0.3, true); }
  p.overs.push((x, t) => {
    for (let k = 0; k < 18; k++) {
      const tier = k % 3, i = Math.floor(k / 3), cx = VX + 4 + tier * 3 + i * 7 + (tier === 2 ? 2 : 0), cy = CH0 + 13 + tier * 8;
      x.fillStyle = k % 4 === 0 ? "#b8343c" : "#d98a2c"; x.fillRect(cx - 1, cy, 3, 3);
      const f = (Math.sin(t / (140 + k * 13) + k) + 1) / 2; x.fillStyle = "#ffd36b"; x.fillRect(cx, cy - 2 + (f > 0.5 ? 1 : 0), 1, 2 - (f > 0.5 ? 1 : 0)); x.fillStyle = "#fff3b8"; x.fillRect(cx, cy - 2, 1, 1);
    }
    // the altar candles
    for (const cx of [W / 2 - 3 * T + 10, W / 2 + 3 * T - 12]) { const f = (Math.sin(t / 170 + cx) + 1) / 2; x.fillStyle = "#ffb347"; x.fillRect(cx, CH0 + 2 + (f > 0.5 ? 1 : 0), 1, 2); x.fillStyle = "#fff3b8"; x.fillRect(cx, CH0 + 1, 1, 1); }
  });
  for (const cx of [W / 2 - 3 * T + 10, W / 2 + 3 * T - 12]) p.glow(cx, CH0 + 4, 18, "#ffcf7a", 0.3, true);
  for (const [x, y] of [[8.2, 9.6], [30.6, 9.6]]) { const l = lilyPot(); p.put(l, x * T, y * T - 26, y * T + 12); p.block(Math.floor(x + 0.5), Math.floor(y)); }
  // the rail across the front of the chancel, open in the middle; kneelers along it
  const rw = AX0 - (COLW - 8) - 8; p.put(rail(rw), COLW - 8, CH1 - 18, CH1 - 2); p.put(rail(rw), AX1 + 8, CH1 - 18, CH1 - 2);
  for (let tx = 8; tx < 18; tx++) p.block(tx, 10); for (let tx = 22; tx < 32; tx++) p.block(tx, 10);

  /* the nave */
  for (let k = 0; k < 5; k++) {
    const row = 14 + k * 3;
    for (const x0 of [10, 22]) {
      const pw = pew(8);
      p.put(pw.seat, x0 * T, row * T + 2, row * T + 2);
      p.put(pw.back, x0 * T, row * T + 10, row * T + 32, true);
      for (let i = x0; i < x0 + 8; i++) p.seat(i, row, 1);
      for (let i = x0; i < x0 + 8; i++) p.block(i, row + 1);
    }
  }
  for (const [x, y] of [[14, 15.5], [26, 15.5], [14, 23.5], [26, 23.5]]) { const c = chandelier(); p.put(c, x * T - 22, y * T - 30, y * T + 200, true); p.glow(x * T, y * T - 14, 40, "#ffcf7a", 0.18, true); }
  // the columns
  for (const cy of [13, 18, 23]) for (const cx of [COLW, COLE]) { const c = column(); p.put(c, cx - 15, cy * T - 46, cy * T + 12); p.block(Math.floor(cx / T), cy); }

  /* the side aisles */
  const fn = font(); p.put(fn, 5 * T - 18, 14 * T - 30, 14 * T + 14); p.block(4, 13, 3, 2);
  for (const [x, y, s] of [[2.6, 12, 3], [36.6, 12, 5], [36.6, 26.2, 6]]) { const pl = plantPot(s, s % 2 === 0); p.put(pl, x * T - 6, y * T - (s % 2 === 0 ? 40 : 28), y * T + 12); p.block(Math.floor(x), Math.floor(y)); }
  // a side table with a candle and flowers
  const st = table(3 * T, 14, "#e9e1cf"); p.put(st, 3.5 * T, 21 * T, 21 * T + 20); p.block(3, 21, 4, 1);
  p.overs.push((x, t) => { const f = (Math.sin(t / 190) + 1) / 2; x.fillStyle = "#f6f0e2"; x.fillRect(4.5 * T, 21 * T - 2, 3, 6); x.fillStyle = "#ffb347"; x.fillRect(4.5 * T + 1, 21 * T - 4 + (f > 0.5 ? 1 : 0), 1, 2); });
  p.glow(4.5 * T + 1, 21 * T - 2, 16, "#ffcf7a", 0.28, true);
  // the children's corner
  p.put(lowTable(), 34.5 * T, 21 * T - 2, 21 * T + 20); p.block(34, 21, 3, 1);
  [[33.4, 20, "#e86f8e"], [37, 20.2, "#4f86d9"], [33.6, 23, "#f2c94c"], [36.8, 23, "#5aa866"]].forEach(([x, y, c]) => { p.put(cushion(c as string), (x as number) * T, (y as number) * T, (y as number) * T + 10); p.seat(Math.floor(x as number), Math.floor(y as number), 0); });
  p.put(blocks(), 35.4 * T, 23.6 * T, 23.6 * T + 14);

  /* the entrance hall */
  p.put(guestTable(), 9 * T, 29.6 * T, 29.6 * T + 26); p.block(9, 29, 4, 2);
  p.put(coatRack(), 3 * T, 28.4 * T, 28.4 * T + 52); p.block(3, 30);
  // the doors, swung open against the hall
  for (const x of [AX0 - 6, AX1 + 1]) p.put(sprite(5, 34, (r) => { fill(r, 0, 0, 5, 34, rr(5, 34, 1), WALNUT); r.rect(1, 6, 1, 22, shade("#7a4c2b", 0.25)); r.rect(2, 16, 2, 2, "#c99a3c"); }), x, SOUTH - 32, SOUTH);
  p.glow(W / 2, SOUTH + 6, 40, "#fff3d6", 0.16);

  p.spawn = [20, 30];

  // dust drifting in the sunbeams
  p.overs.push((x, t) => {
    x.fillStyle = "rgba(255,246,214,.7)";
    for (let k = 0; k < 36; k++) {
      const wy = [14, 20, 26][k % 3] * T, s = ((t / 9000 + hash(k, 1, 2)) % 1);
      const bx = SW + 10 + s * 200, by = wy - 6 + s * 110 + Math.sin(t / 900 + k) * 6 + hash(k, 2, 2) * 14;
      if ((k + Math.floor(t / 400)) % 4) x.fillRect(Math.round(bx), Math.round(by), 1, 1);
    }
  });
}
export type { Ramp };
void ell;
