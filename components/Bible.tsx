"use client";
/** The Bible: choose a book and chapter, read it in any language there is, and ask about a verse. The Bible tab uses it, and so does a room's passage. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Sheet, typedRef } from "./Rooms";
import { Wait } from "./Wait";
import { AskSheet, ASK_ON } from "./Ask";
import { BookOpenText, Check, ChevronLeft, ChevronRight, Languages, Search, Sparkles } from "./icons";
import { booksOf, HERE, isNew, readPassage, savedPlace, savePlace, savedTranslation, translations, type Book, type TrInfo, type Translation, type Verse } from "@/lib/passage";
import { BOOKS } from "@/lib/books.mjs";

export type SetTr = (t: TrInfo) => void;
const split = (at: string) => { const [b, c] = at.split("."); return [b, Number(c)] as const; };
const english = (osis: string) => BOOKS.find((b) => b.osis === osis)?.name ?? osis;
/** sheets opened from inside a room's panel sit on top of it, not in it */
const Over = ({ children }: { children: ReactNode }) => createPortal(children, document.body);

function useBooks(tr: Translation) {
  const [x, set] = useState<{ tr: Translation; list: Book[] } | null>(null);
  useEffect(() => { let on = true; booksOf(tr).then((list) => on && set({ tr, list }), () => booksOf("web").then((list) => on && set({ tr, list }))); return () => { on = false; }; }, [tr]);
  return x?.tr === tr ? x.list : null;
}

/**
 * A chapter, with buttons for the book and the translation above it. `at` is like "John.3".
 * Tapping a verse opens what can be done with it: `extra` adds to that.
 */
export function Reader({ at, onAt, tr, setTr, mark, extra, head, foot }: { at: string; onAt: (at: string) => void; tr: Translation; setTr: SetTr; /** the verse a room is on */ mark?: number; extra?: (verse: number) => ReactNode; /** stays in reach above the buttons */ head?: ReactNode; foot?: ReactNode }) {
  const [book, c] = split(at), key = `${tr}:${at}`;
  const books = useBooks(tr);
  const [got, setGot] = useState<{ key: string; list: Verse[]; tr: Translation } | null>(null);
  const [tries, setTries] = useState(0);
  const [on, setOn] = useState<number | null>(null);
  const [open, setOpen] = useState<"book" | "tr" | "ask" | null>(null);
  const marked = useRef<HTMLDivElement>(null), page = useRef<HTMLElement>(null), was = useRef(at);
  useEffect(() => { let live = true; setOn(null); readPassage(at, tr).then((x) => live && setGot({ key, ...x }), () => live && setGot({ key, list: [], tr })); return () => { live = false; }; }, [key, tries]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = got?.key === key ? got.list : null, info = savedTranslation();
  const seen = useRef("");   // glide between verses of an open chapter, but open a chapter already there
  useEffect(() => {
    if (!list || !mark) return;
    const first = seen.current !== key;
    const go = () => { seen.current = key; marked.current?.scrollIntoView({ block: "start", behavior: first || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); };
    const t = window.setTimeout(go, first ? 50 : 0);   // a room's sheet has no height until it has been drawn
    return () => window.clearTimeout(t);
  }, [list, mark, key]);
  // a new chapter opens at its first verse, or at the one the room is on
  useEffect(() => { if (was.current === at) return; was.current = at; if (!mark) page.current?.closest(".home, .rm-side-scroll")?.scrollTo(0, 0); }, [at, mark]);
  const i = books?.findIndex((b) => b.osis === book) ?? -1, here = books?.[i];
  const next = here && c < here.chapters ? `${book}.${c + 1}` : books?.[i + 1] && i >= 0 ? `${books[i + 1].osis}.1` : null;
  const prev = c > 1 ? `${book}.${c - 1}` : i > 0 ? `${books![i - 1].osis}.${books![i - 1].chapters}` : null;
  const named = (r: string) => { const [b, n] = split(r); return `${books?.find((x) => x.osis === b)?.name ?? english(b)} ${n}`; };
  return (
    <>
      <div className="bb-bar">{head}<div>
        <button className="chip big" onClick={() => setOpen("book")} aria-label={`${named(at)}. Choose a book and chapter`}><BookOpenText size={20} /><span dir="auto">{named(at)}</span></button>
        <button className="chip big" onClick={() => setOpen("tr")} aria-label={`${info.name}. Choose a language and translation`}><Languages size={20} /><span dir="auto">{info.short}</span></button>
      </div></div>
      <section className="card bb-page" ref={page}>
        {!list ? <Wait /> : !list.length ? <div className="now"><p>This chapter couldn’t be loaded.</p><button className="ss-secondary" onClick={() => setTries(tries + 1)}>Try again</button></div> : <>
          {got!.tr !== tr && <p className="ss-note">{info.name} doesn’t have {english(book)}, so this is the World English Bible.</p>}
          <div className="read tap">{list.map((v) => <div key={v.verse} ref={v.verse === mark ? marked : undefined} className={`${v.verse === mark ? "mark" : ""}${v.verse === on ? " on" : ""}`}>
            <button dir="auto" aria-expanded={v.verse === on} onClick={() => setOn(v.verse === on ? null : v.verse)}><b>{v.verse}</b> {v.text}</button>
            {v.verse === on && (extra || ASK_ON) && <div className="bb-do">{extra?.(v.verse)}{ASK_ON && <button className="rm-small-btn ghost" onClick={() => setOpen("ask")}><Sparkles size={20} /> Ask about it</button>}</div>}
          </div>)}</div>
          {got!.tr === tr && <p className="ss-note" dir="auto">{info.name}{info.url && <> · <a className="link" href={/^https:/.test(info.url) ? info.url : undefined} target="_blank" rel="noopener noreferrer">Licence</a></>}</p>}</>}
        {foot}
      </section>
      <div className="bb-turn">
        {prev ? <button className="ss-secondary" onClick={() => onAt(prev)}><ChevronLeft size={20} /><span dir="auto">{named(prev)}</span></button> : <span />}
        {next && <button className="ss-secondary" onClick={() => onAt(next)}><span dir="auto">{named(next)}</span><ChevronRight size={20} /></button>}
      </div>
      {open === "book" && <Over><BookSheet books={books} at={at} onClose={() => setOpen(null)} onPick={(r) => { setOpen(null); onAt(r); }} /></Over>}
      {open === "tr" && <Over><TrSheet tr={tr} onClose={() => setOpen(null)} onPick={(t) => { setOpen(null); setTr(t); }} /></Over>}
      {open === "ask" && list && on && <Over><AskSheet where={`${english(book)} ${c}:${on}`} verse={list.find((v) => v.verse === on)!.text} passage={`${info.name}, ${info.lang}\n${list.filter((v) => Math.abs(v.verse - on) <= 12).map((v) => `${v.verse} ${v.text}`).join("\n")}`} onClose={() => setOpen(null)} /></Over>}
    </>
  );
}

export function BibleTab({ tr, setTr, onSend }: { tr: Translation; setTr: SetTr; /** sends a verse to a friend, on a card */ onSend?: (ref: string) => void }) {
  const [at, setAt] = useState(savedPlace);
  const go = (r: string) => { setAt(r); savePlace(r); };
  return <><header className="top"><h1>Bible</h1></header><div className="bb">
    <Reader at={at} onAt={go} tr={tr} setTr={setTr} extra={onSend && ((v) => <button className="rm-small-btn ghost" onClick={() => onSend(`${at}.${v}`)}><span className="em" aria-hidden>💌</span> Send to a friend</button>)} /></div></>;
}

/** books, then chapters. Typing finds a book, or goes straight to "John 3". */
function BookSheet({ books, at, onClose, onPick }: { books: Book[] | null; at: string; onClose: () => void; onPick: (at: string) => void }) {
  const [now] = split(at);
  const [book, setBook] = useState<Book | null>(null), [q, setQ] = useState(""), [part, setPart] = useState<"old" | "new">(isNew(now) ? "new" : "old");
  const typed = typedRef(q), go = typed && books?.find((b) => b.osis === typed.split(".")[0]), ch = typed ? Number(typed.split(".")[1]) : 0;
  const flat = (s: string) => s.toLowerCase().replace(/\s/g, "");
  const both = !!books && books.some((b) => isNew(b.osis)) && books.some((b) => !isNew(b.osis));
  const list = books?.filter((b) => (q ? flat(b.name).includes(flat(q)) || flat(english(b.osis)).includes(flat(q)) : !both || isNew(b.osis) === (part === "new")));
  if (book) return <Sheet title={book.name} onClose={onClose}>
    <button className="link inv-back" onClick={() => setBook(null)}><ChevronLeft size={16} /> Books</button>
    <div className="bb-ch">{Array.from({ length: book.chapters }, (_, i) => <button key={i} className={at === `${book.osis}.${i + 1}` ? "on" : ""} onClick={() => onPick(`${book.osis}.${i + 1}`)} aria-label={`Chapter ${i + 1}`}>{i + 1}</button>)}</div>
  </Sheet>;
  return (
    <Sheet title="Choose a passage" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (go && ch >= 1 && ch <= go.chapters) onPick(`${go.osis}.${ch}`); else if (list?.length === 1) { setQ(""); setBook(list[0]); } }}>
        <label className="find in"><Search size={20} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a book, or John 3" aria-label="Find a book" /></label></form>
      {!books ? <Wait /> : <>
        {!q && both && <div className="ss-seg">{([["old", "Old Testament"], ["new", "New Testament"]] as const).map(([k, l]) => <button key={k} className={part === k ? "on" : ""} aria-pressed={part === k} onClick={() => setPart(k)}>{l}</button>)}</div>}
        {go && ch >= 1 && ch <= go.chapters && <button className="ss-primary" onClick={() => onPick(`${go.osis}.${ch}`)}>Open {go.name} {ch}</button>}
        <div className="bb-books">{list!.map((b) => <button key={b.osis} dir="auto" className={b.osis === now ? "on" : ""} onClick={() => (b.chapters === 1 ? onPick(`${b.osis}.1`) : (setQ(""), setBook(b)))}>{b.name}</button>)}</div>
        {!list!.length && !go && <p className="none">No book matches that.</p>}</>}
    </Sheet>
  );
}

/** the languages this device is set to, in English */
const mine = () => { try { const d = new Intl.DisplayNames(["en"], { type: "language" }); return new Set(["English", ...navigator.languages.map((l) => d.of(l.split("-")[0]) ?? "")]); } catch { return new Set(["English"]); } };
/** widely spoken languages come before the rest, which go by name */
const COMMON = ["English", "Spanish", "Portuguese", "French", "Hindi", "Telugu", "Tamil", "Malayalam", "Kannada", "Marathi", "Bangla", "Gujarati", "Punjabi", "Urdu", "Arabic", "Chinese", "Korean", "Filipino", "Indonesian", "Vietnamese", "Russian", "German", "Italian", "Swahili", "Amharic", "Yoruba", "Igbo", "Hausa"];
const SHOW = 60;

/** languages, then the translations in one */
export function TrSheet({ tr, onClose, onPick }: { tr: Translation; onClose: () => void; onPick: SetTr }) {
  const [all, setAll] = useState<TrInfo[] | null>(null), [bad, setBad] = useState(false), [q, setQ] = useState("");
  const [lang, setLang] = useState<string | null>(null), [near] = useState(mine), [now] = useState(savedTranslation);
  useEffect(() => { let on = true; translations().then((x) => on && setAll(x), () => { if (on) { setAll(HERE); setBad(true); } }); return () => { on = false; }; }, []);
  const langs = useMemo(() => {
    const m = new Map<string, { lang: string; own: string; list: TrInfo[] }>();
    for (const t of all ?? []) { const x = m.get(t.lang) ?? { lang: t.lang, own: t.own, list: [] }; x.list.push(t); m.set(t.lang, x); }
    const top = (l: string) => (l === now.lang ? 0 : near.has(l) ? 1 : COMMON.includes(l) ? 2 + COMMON.indexOf(l) : 99);
    return [...m.values()].sort((a, b) => top(a.lang) - top(b.lang) || a.lang.localeCompare(b.lang));
  }, [all, near, now]);
  const s = q.trim().toLowerCase(), has = (x: string) => x.toLowerCase().includes(s);
  const found = s ? langs.filter((l) => has(l.lang) || has(l.own)) : langs, names = s ? (all ?? []).filter((t) => has(t.name) || t.short.toLowerCase() === s).slice(0, 20) : [];
  const row = (t: TrInfo, from?: boolean) => <li key={t.id}><button className="row" aria-pressed={t.id === tr} onClick={() => onPick(t)}><span className="row-main wrap"><strong dir="auto">{t.name}</strong><small>{from ? t.lang : t.short}{t.books && t.books < 66 ? ` · ${t.books === 27 ? "New Testament" : t.books === 1 ? "1 book" : `${t.books} books`}` : ""}</small></span>{t.id === tr && <Check size={20} />}</button></li>;
  if (lang) return <Sheet title={lang} onClose={onClose}>
    <button className="link inv-back" onClick={() => setLang(null)}><ChevronLeft size={16} /> Languages</button>
    <ul className="rows">{langs.find((l) => l.lang === lang)!.list.map((t) => row(t))}</ul>
  </Sheet>;
  return (
    <Sheet title="Language and translation" onClose={onClose}>
      <label className="find in"><Search size={20} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a language or translation" aria-label="Find a language or translation" /></label>
      {bad && <p className="rm-err" role="alert">The other languages couldn’t be loaded. Check your connection and open this again.</p>}
      {!all ? <Wait /> : <>
        <ul className="rows">{found.slice(0, SHOW).map((l) => (
          <li key={l.lang}><button className="row" onClick={() => (l.list.length === 1 ? onPick(l.list[0]) : setLang(l.lang))}><span className="row-main wrap"><strong>{l.lang}</strong><small>{l.own !== l.lang && <><span dir="auto">{l.own}</span> · </>}{l.list.length === 1 ? <span dir="auto">{l.list[0].name}</span> : `${l.list.length} translations`}</small></span>{l.list.length > 1 ? <ChevronRight size={20} /> : l.list[0].id === tr && <Check size={20} />}</button></li>))}
          {names.map((t) => row(t, true))}</ul>
        {found.length > SHOW && <p className="ss-note">{found.length - SHOW} more languages. Type to find yours.</p>}
        {!found.length && !names.length && <p className="none">Nothing matches that. Try the language’s English name.</p>}</>}
      <p className="ss-note">These are the translations that are free to share. NIV, ESV and some others need their publisher’s permission.</p>
    </Sheet>
  );
}
