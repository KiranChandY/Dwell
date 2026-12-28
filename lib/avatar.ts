/**
 * People's characters: the twenty-five the app's designer drew (public/people/1.webp to 25.webp), with a
 * head-and-shoulders picture beside each (1-face.webp to 25-face.webp).
 * A character is a Look, saved as JSON on the person's profile: which of the twenty-five it is.
 */
export type Look = { v: 4; c: number };
export const PEOPLE = [
  "Green cap", "Teal hoodie", "Blue sweater and round glasses", "Striped rugby shirt", "Cream headscarf",
  "Burgundy cardigan and moustache", "Braided ponytail and blue sweater", "Green jacket", "Pink sweater and purple glasses", "Yellow cardigan and hair bun",
  "Orange sweater", "Green cardigan", "Yellow hoodie and glasses", "Blue overalls", "Lilac sweater and buns",
  "Navy beanie", "Long braid", "Orange hoodie and glasses", "Yellow jacket", "Purple T-shirt and headphones",
  "Blue beanie and denim jacket", "Braided ponytail and green sweater", "Coral hoodie and purple glasses", "Yellow cardigan and wavy hair", "Purple jacket and headphones",
];
export const lookOf = (c: number): Look => ({ v: 4, c });
const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % PEOPLE.length; };
/** a steady character for someone who chose an earlier character */
const lookFor = (id: string): Look => lookOf(hash(id));
/** a look from anywhere (the database, an older version of characters, nothing) that is always safe to draw */
export function cleanLook(v: unknown): Look | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (o.v === 4) return Number.isInteger(o.c) && (o.c as number) >= 0 && (o.c as number) < PEOPLE.length ? lookOf(o.c as number) : null;
  // someone who chose one of the earlier characters keeps a steady one of these until they choose again
  return o.v === 3 || o.v === 2 ? lookFor(Object.keys(o).sort().map((k) => k + o[k]).join()) : null;
}
export const faceSrc = (l: Look) => `/people/${l.c + 1}-face.webp`;
export const bodySrc = (l: Look) => `/people/${l.c + 1}.webp`;
