/**
 * What a room is made of while it is being drawn: the ground (one raster), the things standing on it (sorted
 * with the people by where they touch the ground), which tiles are solid, the seats, the two places to use
 * (the passage and the prayer wall), lights, and the small animations. Each room in lib/rooms/ fills one in.
 */
import { Raster, mk, hash, dith, rgb, type C2, type Img } from "./roomkit";
import type { Dir } from "./avatar";

export const T = 16;
export type SpotKind = "passage" | "prayer";
export type Thing = { x: number; y: number; img: Img; sortY: number; fg?: boolean };
export type Spot = { kind: SpotKind; tx: number; ty: number; w: number; h: number; label: string };
type Glow = { x: number; y: number; r: number; c: string; a: number; flicker?: boolean };

export class Plan {
  W: number; H: number; bg: Raster; solid: Uint8Array;
  things: Thing[] = []; seats: Record<string, Dir> = {}; spots: Spot[] = []; spawn: [number, number] = [0, 0];
  anims: ((x: C2, t: number) => void)[] = []; overs: ((x: C2, t: number) => void)[] = [];
  glows: Glow[] = []; beams: { pts: [number, number][]; c: string; a: number }[] = [];
  outside = "#1f3a1c";
  constructor(public w: number, public h: number) { this.W = w * T; this.H = h * T; this.bg = new Raster(this.W, this.H); this.solid = new Uint8Array(w * h); }
  put(img: Img, x: number, y: number, sortY = y + img.height, fg = false) { this.things.push({ x: Math.round(x), y: Math.round(y), img, sortY, fg }); }
  /** paints a sprite straight onto the ground (for things nobody can walk behind) */
  stamp(img: Img, x: number, y: number) { const c = this.bg.canvas(), g = c.getContext("2d")!; g.drawImage(img, Math.round(x), Math.round(y)); this.bg.img = g.getImageData(0, 0, this.W, this.H); this.bg.d = new Uint32Array(this.bg.img.data.buffer); }
  block(tx: number, ty: number, w = 1, h = 1, v = 1) { for (let j = ty; j < ty + h; j++) for (let i = tx; i < tx + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.solid[j * this.w + i] = v; }
  open(tx: number, ty: number, w = 1, h = 1) { this.block(tx, ty, w, h, 0); }
  seat(tx: number, ty: number, d: Dir) { this.seats[`${tx},${ty}`] = d; }
  spot(kind: SpotKind, tx: number, ty: number, w: number, h: number, label: string) { this.spots.push({ kind, tx, ty, w, h, label }); }
  glow(x: number, y: number, r: number, c = "#ffcf7a", a = 0.32, flicker = false) { this.glows.push({ x, y, r, c, a, flicker }); }
  /** a shaft of light through a window, as a polygon on the floor */
  beam(pts: [number, number][], c: string, a = 0.22) { this.beams.push({ pts, c, a }); }

  /** the light layer: pools of lamplight and shafts of sunlight, dithered, drawn over everything with 'lighter' */
  lights(): { still: Img | null; flick: Img | null } {
    const make = (list: Glow[], beams: Plan["beams"]) => {
      if (!list.length && !beams.length) return null;
      const c = mk(this.W, this.H), x = c.getContext("2d")!, img = x.createImageData(this.W, this.H), d = img.data;
      const add = (i: number, j: number, col: number[], a: number) => { if (i < 0 || j < 0 || i >= this.W || j >= this.H) return; const k = (j * this.W + i) * 4; const na = Math.min(1, d[k + 3] / 255 + a); for (let q = 0; q < 3; q++) d[k + q] = Math.max(d[k + q], col[q]); d[k + 3] = Math.round(na * 255); };
      for (const g of list) {
        const col = rgb(g.c);
        for (let j = Math.floor(g.y - g.r); j <= g.y + g.r; j++) for (let i = Math.floor(g.x - g.r); i <= g.x + g.r; i++) {
          const dd = Math.hypot(i + 0.5 - g.x, (j + 0.5 - g.y) * 1.25) / g.r; if (dd > 1) continue;
          const t = (1 - dd) * (1 - dd), lv = t > 0.55 ? 3 : t > 0.25 ? 2 : t > 0.06 ? 1 : dith(i, j, t / 0.06) ? 1 : 0;
          if (lv) add(i, j, col, g.a * lv / 3);
        }
      }
      for (const b of beams) {
        const col = rgb(b.c), xs = b.pts.map((p) => p[0]), ys = b.pts.map((p) => p[1]);
        const inside = (px: number, py: number) => { let s = false; for (let k = 0, l = b.pts.length - 1; k < b.pts.length; l = k++) { const [xi, yi] = b.pts[k], [xj, yj] = b.pts[l]; if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) s = !s; } return s; };
        const y0 = Math.min(...ys), y1 = Math.max(...ys);
        for (let j = Math.floor(y0); j <= y1; j++) for (let i = Math.floor(Math.min(...xs)); i <= Math.max(...xs); i++) {
          if (!inside(i + 0.5, j + 0.5)) continue;
          const f = 1 - (j - y0) / (y1 - y0 + 1) * 0.6;
          if (dith(i, j, Math.min(1, f + 0.15)) || hash(i, j, 3) > 0.6) add(i, j, col, b.a * f);
        }
      }
      x.putImageData(img, 0, 0); return c;
    };
    return { still: make(this.glows.filter((g) => !g.flicker), this.beams), flick: make(this.glows.filter((g) => g.flicker), []) };
  }
}

/** a sprite drawn into a raster, optionally outlined round its edge */
export function sprite(w: number, h: number, f: (r: Raster) => void, line?: (n: number) => string | number) {
  const r = new Raster(w, h); f(r); if (line) r.outline(line); return r.canvas();
}
