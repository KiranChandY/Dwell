/**
 * People's characters: the twenty-five the app's designer drew (public/people/1.webp to 25.webp), with a
 * head-and-shoulders picture beside each (1-face.webp to 25-face.webp).
 * A character is a Look, saved as JSON on the person's profile: which of the twenty-five it is, and the colour behind it.
 */
export type Look = { v: 4; c: number; /** the colour behind it, one of COLOURS */ b: number };
/** what .tint0, .tint1 … are, in globals.css */
export const COLOURS = ["Cream", "Pink", "Peach", "Mint", "Pale blue", "Lilac", "Coral", "Gold", "Blue", "Teal"];
export const PEOPLE = [
  "Green cap", "Teal hoodie", "Blue sweater and round glasses", "Striped rugby shirt", "Cream headscarf",
  "Burgundy cardigan and moustache", "Braided ponytail and blue sweater", "Green jacket", "Pink sweater and purple glasses", "Yellow cardigan and hair bun",
  "Orange sweater", "Green cardigan", "Yellow hoodie and glasses", "Blue overalls", "Lilac sweater and buns",
  "Navy beanie", "Long braid", "Orange hoodie and glasses", "Yellow jacket", "Purple T-shirt and headphones",
  "Blue beanie and denim jacket", "Braided ponytail and green sweater", "Coral hoodie and purple glasses", "Yellow cardigan and wavy hair", "Purple jacket and headphones",
];
/** without a colour of their own, a character has the one it always had */
export const lookOf = (c: number, b = c % 6): Look => ({ v: 4, c, b });
export const anyLook = () => lookOf(Math.floor(Math.random() * PEOPLE.length), Math.floor(Math.random() * COLOURS.length));
export const same = (x: Look | null, y: Look | null) => !!x && !!y && x.c === y.c && x.b === y.b;
/** my character in a colour none of these people have it in, or null if they have them all */
export function freeLook(l: Look, others: (Look | null)[]): Look | null {
  for (let i = 1; i < COLOURS.length; i++) { const x = lookOf(l.c, (l.b + i) % COLOURS.length); if (!others.some((o) => same(o, x))) return x; }
  return null;
}
const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % PEOPLE.length; };
/** a steady character for someone who chose an earlier character */
const lookFor = (id: string): Look => lookOf(hash(id));
/** a look from anywhere (the database, an older version of characters, nothing) that is always safe to draw */
export function cleanLook(v: unknown): Look | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const upTo = (x: unknown, n: number) => Number.isInteger(x) && (x as number) >= 0 && (x as number) < n;
  if (o.v === 4) return upTo(o.c, PEOPLE.length) ? lookOf(o.c as number, upTo(o.b, COLOURS.length) ? (o.b as number) : undefined) : null;
  // someone who chose one of the earlier characters keeps a steady one of these until they choose again
  return o.v === 3 || o.v === 2 ? lookFor(Object.keys(o).sort().map((k) => k + o[k]).join()) : null;
}
export const faceSrc = (l: Look) => `/people/${l.c + 1}-face.webp`;
export const bodySrc = (l: Look) => `/people/${l.c + 1}.webp`;
