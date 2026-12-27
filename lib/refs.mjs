import { BOOK_BY_OSIS } from "./books.mjs";

/**
 * Parse an OSIS-style range used in content files.
 *   "Gen.11"         whole chapter
 *   "Gen.39-41"      chapter range
 *   "Gen.11.1-9"     verses within a chapter
 *   "Gen.6.9-9.17"   cross-chapter range
 *   "John.3.16"      single verse
 * Returns { book, c1, v1, c2, v2 } where v1/v2 may be null (whole chapter).
 */
export function parseRef(ref) {
  const m = /^([1-3]?[A-Za-z]+)\.(.+)$/.exec(ref);
  if (!m || !BOOK_BY_OSIS[m[1]]) throw new Error(`Bad ref: ${ref}`);
  const book = m[1];
  const [start, end] = m[2].split("-");
  const s = start.split(".").map(Number);
  const c1 = s[0];
  const v1 = s.length > 1 ? s[1] : null;
  let c2 = c1, v2 = v1;
  if (end) {
    const e = end.split(".").map(Number);
    if (e.length === 2) [c2, v2] = e;
    else if (v1 == null) c2 = e[0];
    else v2 = e[0];
  }
  if ([c1, c2].some((n) => !Number.isInteger(n) || n < 1)) throw new Error(`Bad ref: ${ref}`);
  return { book, c1, v1, c2, v2 };
}

export function refLabel(ref) {
  const { book, c1, v1, c2, v2 } = parseRef(ref);
  const name = BOOK_BY_OSIS[book].name;
  if (v1 == null) return c1 === c2 ? `${name} ${c1}` : `${name} ${c1}–${c2}`;
  if (c1 === c2) return v1 === v2 ? `${name} ${c1}:${v1}` : `${name} ${c1}:${v1}–${v2}`;
  return `${name} ${c1}:${v1}–${c2}:${v2}`;
}

/** Expand a ref to [{chapter, verse}] using a chapters array (chapters[c-1][v-1] = text). */
export function expandRef(ref, chapters) {
  const { c1, v1, c2, v2 } = parseRef(ref);
  const out = [];
  for (let c = c1; c <= c2; c++) {
    const verses = chapters[c - 1];
    if (!verses) break;
    const from = c === c1 && v1 != null ? v1 : 1;
    const to = c === c2 && v2 != null ? v2 : verses.length;
    for (let v = from; v <= to && v <= verses.length; v++) out.push({ chapter: c, verse: v, text: verses[v - 1] });
  }
  return out;
}

/** "Matt.4.13" (single-verse OSIS from the geocoding data) -> "Matthew 4:13" */
export function osisLabel(osis) {
  const [b, c, v] = osis.split(".");
  return `${BOOK_BY_OSIS[b]?.name ?? b} ${c}${v ? ":" + v : ""}`;
}
