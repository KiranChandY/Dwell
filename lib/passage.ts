"use client";
/**
 * Bible text. The World English Bible and the King James Version come with the app, one file per book. The rest
 * (over a thousand, in hundreds of languages) come a chapter at a time from the Free Use Bible API, through
 * /scripture on our own address (see next.config.mjs), so nobody's phone talks to it directly.
 */
import { BOOKS } from "./books.mjs";
import { expandRef, parseRef } from "./refs.mjs";

/** a translation's id */
export type Translation = string;
export type TrInfo = { id: Translation; /** its own name */ name: string; /** a few letters */ short: string; /** in English */ lang: string; /** what its speakers call the language */ own: string; /** where its licence is, to credit it */ url?: string; /** how many books it has */ books?: number };
export type Verse = { chapter: number; verse: number; text: string };
export type Book = { osis: string; name: string; chapters: number };

const ENGLISH = { lang: "English", own: "English" };
export const HERE: TrInfo[] = [{ id: "web", name: "World English Bible", short: "WEB", ...ENGLISH }, { id: "kjv", name: "King James Version", short: "KJV", ...ENGLISH }];
const isHere = (tr: Translation) => HERE.some((x) => x.id === tr);

/** the codes the Free Use Bible API uses, in the same order as BOOKS */
const USFM = "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");
const CHAPTERS = [50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22];
export const isNew = (osis: string) => BOOKS.findIndex((b) => b.osis === osis) >= 39;

/** fetched once and kept while the app is open; a failure is not kept */
const kept = new Map<string, Promise<unknown>>();
function get<T>(url: string): Promise<T> {
  if (!kept.has(url)) {
    const p = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
    kept.set(url, p); p.catch(() => kept.delete(url));
  }
  return kept.get(url) as Promise<T>;
}
const api = (path: string) => `/scripture/${path}`;

type ApiTr = { id: string; name: string; englishName?: string; shortName?: string; language: string; languageName?: string; languageEnglishName?: string; licenseUrl?: string; license?: { attribution?: string } | null; numberOfBooks?: number };
/** every translation with a stated licence: ours first, then whole Bibles before parts */
export async function translations(): Promise<TrInfo[]> {
  const { translations: l } = await get<{ translations: ApiTr[] }>(api("available_translations.json"));
  return [...HERE, ...l.filter((t) => t.license?.attribution && !["ENGWEBP", "eng_kjv"].includes(t.id)).sort((a, b) => Number((b.numberOfBooks ?? 0) >= 66) - Number((a.numberOfBooks ?? 0) >= 66)).map((t) => ({ id: t.id, name: t.name || t.englishName || t.id, short: t.shortName || t.id, lang: t.languageEnglishName || t.languageName || t.language, own: t.languageName || t.languageEnglishName || t.language, url: t.licenseUrl, books: t.numberOfBooks }))];
}

/** the books a translation has, with its own names for them. Many have only the New Testament. */
export async function booksOf(tr: Translation): Promise<Book[]> {
  if (isHere(tr)) return BOOKS.map((b, i) => ({ osis: b.osis, name: b.name, chapters: CHAPTERS[i] }));
  const { books } = await get<{ books: { id: string; name: string; commonName?: string; numberOfChapters: number }[] }>(api(`${encodeURIComponent(tr)}/books.json`));
  return BOOKS.flatMap((b, i) => { const x = books.find((y) => y.id === USFM[i]); return x ? [{ osis: b.osis, name: x.name || x.commonName || b.name, chapters: x.numberOfChapters }] : []; });
}

type Bit = string | { text?: string; lineBreak?: boolean };
type ApiChapter = { chapter: { content: { type: string; number?: number; content?: Bit[] }[] } };
/** a chapter as [verse 1, verse 2, …], leaving out headings and footnotes */
function plain(c: ApiChapter): string[] {
  const out: string[] = [];
  for (const x of c.chapter.content) if (x.type === "verse" && x.number)
    out[x.number - 1] = (x.content ?? []).map((b) => (typeof b === "string" ? b : b.text ?? "")).join(" ").replace(/\s+/g, " ").replace(/ ([,.])/g, "$1").replace(/([\u3000-\u9fff\uff00-\uffef]) (?=[\u3000-\u9fff\uff00-\uffef])/g, "$1").trim();
  return out;
}

/** The verses for an OSIS reference like "John.3" or "John.3.1-21". A book the translation doesn't have is read in the World English Bible: `tr` says which was used. */
export async function readPassage(ref: string, tr: Translation): Promise<{ list: Verse[]; tr: Translation }> {
  const { book, c1, c2 } = parseRef(ref);
  let chapters: string[][] = [];
  if (!isHere(tr)) {
    const b = (await booksOf(tr)).find((x) => x.osis === book);
    if (!b) return readPassage(ref, "web");
    const id = USFM[BOOKS.findIndex((x) => x.osis === book)], to = Math.min(c2, b.chapters);
    await Promise.all(Array.from({ length: Math.max(0, to - c1 + 1) }, async (_, i) => { chapters[c1 + i - 1] = plain(await get<ApiChapter>(api(`${encodeURIComponent(tr)}/${id}/${c1 + i}.json`))); }));
  } else chapters = await get<string[][]>(`/bible/${tr}/${book}.json`);
  return { list: (expandRef(ref, chapters) as Verse[]).filter((v) => v.text), tr };
}
export const getPassage = async (ref: string, tr: Translation) => (await readPassage(ref, tr)).list;

/* ── what this device remembers ── */
const TR_KEY = "dw-translation", AT_KEY = "dw-place";
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
export function savedTranslation(): TrInfo {
  const s = read(TR_KEY), here = HERE.find((x) => x.id === s);
  if (here) return here;
  try { const x = JSON.parse(s ?? ""); if (x && ["id", "name", "short", "lang", "own"].every((k) => typeof x[k] === "string")) return x; } catch { /* nothing saved yet */ }
  return HERE[0];
}
export const saveTranslation = (t: TrInfo) => keep(TR_KEY, isHere(t.id) ? t.id : JSON.stringify(t));
/** the chapter last open in the Bible, like "John.3" */
export function savedPlace(): string { const s = read(AT_KEY) ?? ""; try { const { book, c1 } = parseRef(s); return `${book}.${c1}`; } catch { return "John.1"; } }
/** the verse of it last on screen in reels */
export function savedVerse(): number { try { return parseRef(read(AT_KEY) ?? "").v1 || 1; } catch { return 1; } }
/** a chapter, or a chapter and verse */
export const savePlace = (at: string) => keep(AT_KEY, at);
/** the Bible as a page, or a verse to a screen */
export type View = "page" | "reels";
export const savedView = (): View => (read("dw-bible-view") === "reels" ? "reels" : "page");
export const saveView = (v: View) => keep("dw-bible-view", v);
export const hasSwiped = () => read("dw-swiped") === "1";
export const sawSwipe = () => keep("dw-swiped", "1");
