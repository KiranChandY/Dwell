/** Ready-made characters to start from: the twelve characters the app's designer drew. Each is a full Look. */
import { BLANK, type Look } from "./avatar";

const P = (name: string, l: Partial<Look>): { name: string; look: Look } => ({ name, look: { ...BLANK, ...l } });

export const PRESETS = [
  P("Eli", { sk: 1, h: 0, hc: 5, br: 1, g: 1, t: 0, tc: 0, t2: 2, n: 1, b: 0, pc: 0, sc: 1 }),
  P("Maya", { sk: 2, h: 1, hc: 3, t: 1, tc: 0, t2: 1, b: 1, pc: 5, sc: 6 }),
  P("Jordan", { sk: 6, h: 2, hc: 0, br: 2, t: 2, tc: 5, t2: 1, b: 2, pc: 7, sc: 0 }),
  P("Grace", { sk: 1, h: 3, hc: 7, hat: 3, hk: 2, t: 3, tc: 8, t2: 1, n: 1, b: 1, pc: 4, sc: 7 }),
  P("Ravi", { sk: 4, h: 4, hc: 2, g: 1, t: 4, tc: 4, t2: 1, b: 3, pc: 1, sc: 5 }),
  P("Abena", { sk: 6, h: 5, hc: 1, hat: 4, hk: 3, e: 2, t: 5, tc: 10, t2: 1, n: 1, b: 4, pc: 8, sc: 3 }),
  P("Sam", { sk: 2, h: 6, hc: 4, g: 1, t: 6, tc: 3, t2: 1, b: 3, pc: 3, sc: 7 }),
  P("Amira", { sk: 3, h: 1, hc: 3, hat: 5, hk: 4, t: 7, tc: 0, t2: 9, b: 5, pc: 10, sc: 2 }),
  P("Lucia", { sk: 3, h: 7, hc: 2, hat: 1, hk: 0, g: 2, t: 8, tc: 13, t2: 1, b: 6, pc: 6, sc: 5 }),
  P("Pastor Joe", { sk: 6, h: 8, hc: 8, g: 1, br: 4, t: 9, tc: 12, t2: 7, b: 7, pc: 2, sc: 4 }),
  P("Ruby", { sk: 2, h: 9, hc: 6, fr: 1, t: 10, tc: 6, t2: 0, b: 8, pc: 11, sc: 0 }),
  P("Marcus", { sk: 3, h: 10, hc: 0, hat: 2, hk: 1, t: 11, tc: 11, t2: 1, n: 1, b: 9, pc: 9, sc: 8 }),
];

/** For now everyone is one of the twelve: a saved look that isn't one becomes the closest of them. */
export function asPreset(look: Look | null | undefined): Look | null {
  if (!look) return null;
  let best = PRESETS[0].look, score = -1;
  for (const p of PRESETS) {
    let s = 0;
    for (const k of Object.keys(p.look) as (keyof Look)[]) if (p.look[k] === look[k]) s += k === "h" || k === "t" || k === "hat" ? 3 : 1;
    if (s > score) { score = s; best = p.look; }
  }
  return best;
}
/** a steady one of the twelve for someone who hasn't chosen */
export function presetFor(id: string): Look { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return PRESETS[Math.abs(h) % PRESETS.length].look; }
