"use client";
/**
 * A room's panel (voice, passage, chat, prayer), opened from the dock over the full-screen room.
 * On a phone it is a bottom sheet you drag between two heights (middle and full); drag it down, or tap the
 * close button, to put it away and have the whole room again. Typing opens it fully. On a wide screen it is
 * a floating card on the right.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent as PE } from "react";

export type Snap = "mid" | "full";

export function useNarrow() {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 899px)").matches);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 899px)");
    const on = () => setNarrow(m.matches);
    on(); m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return narrow;
}

export default function RoomSheet({ top, children, snap, setSnap, onInset, onClose, tab }: {
  top: ReactNode; children: ReactNode; snap: Snap; setSnap: (s: Snap) => void;
  /** how much of the room the sheet covers now, and at its middle height (to size the room) */
  onInset: (now: number, mid: number) => void;
  onClose: () => void;
  /** which tab is showing: a new one starts from its top */
  tab?: string;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (scroll.current) scroll.current.scrollTop = 0; }, [tab]);
  const narrow = useNarrow();
  const sheet = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);     // height of the space the sheet sits in
  const [topH, setTopH] = useState(100);
  const [drag, setDrag] = useState<number | null>(null);
  const g = useRef<{ y: number; h: number; moved: boolean; ly: number; lt: number; v: number } | null>(null);
  const swallow = useRef(false);

  useEffect(() => {
    const el = sheet.current, parent = el?.parentElement, t = topRef.current;
    if (!parent || !t) return;
    const ro = new ResizeObserver(() => { setRoom(parent.clientHeight); setTopH(t.offsetHeight); });
    ro.observe(parent); ro.observe(t);
    return () => ro.disconnect();
  }, []);

  const H = { mid: Math.max(topH + 180, Math.round(room * 0.56)), full: room - 8 };
  const h = drag ?? H[snap];
  useEffect(() => { onInset(narrow ? h : 0, narrow ? H.mid : 0); }, [h, narrow, H.mid]); // eslint-disable-line react-hooks/exhaustive-deps

  const down = (e: PE) => {
    if (!narrow || (e.target as HTMLElement).closest("button:not(.rm-grab)")) return;
    g.current = { y: e.clientY, h, moved: false, ly: e.clientY, lt: performance.now(), v: 0 };
  };
  const move = (e: PE) => {
    const s = g.current; if (!s) return;
    const dy = e.clientY - s.y;
    if (!s.moved && Math.abs(dy) > 6) { s.moved = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
    if (!s.moved) return;
    const now = performance.now();
    s.v = (e.clientY - s.ly) / Math.max(1, now - s.lt); s.ly = e.clientY; s.lt = now;
    setDrag(Math.max(80, Math.min(H.full, s.h - dy)));
  };
  const up = () => {
    const s = g.current; g.current = null;
    if (!s?.moved) return;
    swallow.current = true; window.setTimeout(() => (swallow.current = false), 0);
    const cur = drag ?? h;
    setDrag(null);
    if ((s.v > 0.45 && s.h <= H.mid + 4) || cur < H.mid - 90) { onClose(); return; } // pulled down: put it away
    if (s.v < -0.45) setSnap("full");
    else if (s.v > 0.45) setSnap("mid");
    else setSnap(Math.abs(H.full - cur) < Math.abs(H.mid - cur) ? "full" : "mid");
  };
  const grab = narrow ? { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up } : {};

  return (
    <div ref={sheet} className={`rm-side glass-2${narrow ? " sheet" : " card"}${drag !== null ? " dragging" : ""}`}
      style={narrow && room ? { height: h } : undefined} data-snap={snap}
      onClickCapture={(e) => { if (swallow.current) { e.stopPropagation(); e.preventDefault(); } }}>
      {narrow && (
        <button className="rm-grab" {...grab} aria-label={snap === "full" ? "Show more of the room" : "Show more of the panel"}
          onClick={() => setSnap(snap === "full" ? "mid" : "full")}><i /></button>
      )}
      <div className="rm-side-top" ref={topRef} {...grab}>{top}</div>
      <div className="rm-side-scroll" ref={scroll}
        onFocusCapture={(e) => { const t = e.target as HTMLElement; if (narrow && (t.tagName === "TEXTAREA" || t.tagName === "INPUT")) setSnap("full"); }}>
        {children}
      </div>
    </div>
  );
}
