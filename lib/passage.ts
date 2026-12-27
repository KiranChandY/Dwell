"use client";
/** Bible text for reading together: public-domain translations served as static files, one book per file. */
import { expandRef } from "./refs.mjs";

export type Translation = "web" | "kjv";
export const TRANSLATIONS: Record<Translation, string> = { web: "World English Bible", kjv: "King James Version" };
export type Verse = { chapter: number; verse: number; text: string };

const books = new Map<string, Promise<string[][]>>();
function book(tr: Translation, osis: string) {
  const k = `${tr}:${osis}`;
  if (!books.has(k)) {
    const p = fetch(`/bible/${tr}/${osis}.json`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<string[][]>; });
    books.set(k, p); p.catch(() => books.delete(k));
  }
  return books.get(k)!;
}

/** The verses for an OSIS reference like "John.3" or "John.3.1-21". */
export async function getPassage(ref: string, tr: Translation): Promise<Verse[]> {
  return expandRef(ref, await book(tr, ref.split(".")[0]));
}

const TR_KEY = "dw-translation";
export function savedTranslation(): Translation { try { return localStorage.getItem(TR_KEY) === "kjv" ? "kjv" : "web"; } catch { return "web"; } }
export function saveTranslation(t: Translation) { try { localStorage.setItem(TR_KEY, t); } catch { /* private mode */ } }
