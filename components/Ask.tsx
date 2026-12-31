"use client";
/** Ask about a verse. The answer comes from an AI service (app/api/ask); nothing asked or answered is saved. */
import { useEffect, useRef, useState } from "react";
import { Sheet } from "./Rooms";
import { ArrowUp } from "./icons";
import { supabase } from "@/lib/supabase";

export const ASK_ON = process.env.NEXT_PUBLIC_ASK_ON === "1";
const FIRST = ["What does this mean?", "What was happening here?", "How can I live this out?", "Help me pray this"];
type Turn = { who: "me" | "ai"; text: string };

export function AskSheet({ where, verse, passage, onClose }: { where: string; verse: string; passage: string; onClose: () => void }) {
  const [turns, setTurns] = useState<Turn[]>([]), [q, setQ] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const stop = useRef<AbortController | null>(null), end = useRef<HTMLDivElement>(null);
  useEffect(() => () => stop.current?.abort(), []);
  const ask = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    const so = [...turns, { who: "me" as const, text: t }];
    setTurns([...so, { who: "ai", text: "" }]); setQ(""); setErr(""); setBusy(true);
    requestAnimationFrame(() => end.current?.scrollIntoView({ block: "nearest" }));
    let said = "", sorry = "The answer didn’t come through. Try again.";
    const ctl = (stop.current = new AbortController());
    try {
      const token = (await supabase!.auth.getSession()).data.session?.access_token;
      const r = await fetch("/api/ask", { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ ref: where, passage, turns: so }) });
      if (!r.ok || !r.body) { sorry = (await r.json().catch(() => null))?.error ?? sorry; throw new Error("no"); }
      const rd = r.body.getReader(), dec = new TextDecoder();
      for (;;) { const { done, value } = await rd.read(); if (done) break; said += dec.decode(value, { stream: true }); setTurns([...so, { who: "ai", text: said }]); }
    } catch {
      if (ctl.signal.aborted) return;
      setErr(said ? "The answer was cut short. You can ask again." : sorry);
      if (!said) { setTurns(turns); setQ(t); }
    }
    setBusy(false);
  };
  return (
    <Sheet title={where} onClose={onClose}>
      <blockquote className="ask-of" dir="auto">{verse}</blockquote>
      {turns.length > 0 && <div className="ask-talk" aria-live="polite" aria-busy={busy}>{turns.map((t, i) => <div key={i} className={t.who === "me" ? "q" : "a"} dir="auto">{t.text || <span className="wait one" role="status" aria-label="Thinking"><i /></span>}</div>)}</div>}
      {!turns.length && <div className="picks in">{FIRST.map((f) => <button key={f} className="chip" disabled={busy} onClick={() => ask(f)}>{f}</button>)}</div>}
      {err && <p className="rm-err" role="alert">{err}</p>}
      <form className="rm-code" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <input value={q} maxLength={500} onChange={(e) => setQ(e.target.value)} placeholder={turns.length ? "Ask something else" : "Ask your own question"} aria-label="Your question" />
        <button type="submit" disabled={busy || !q.trim()} aria-label="Ask"><ArrowUp size={20} /></button>
      </form>
      <p className="ss-note" ref={end}>Answers come from AI and can be wrong. Check them with your Bible and people you trust. Your question goes to an AI service, so leave out private details.</p>
    </Sheet>
  );
}
