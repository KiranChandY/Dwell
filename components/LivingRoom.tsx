"use client";
/**
 * The full-width picture at the top of the home screen: one of the real rooms, with people sitting, praying, reading
 * and walking about in it. It is only scenery (these are not real members), so it has no names and can't be tapped.
 */
import { useEffect, useRef } from "react";
import { drawRoom, free, path, preview, ready, roomMap, seatAt, heading, T, type Body, type Style } from "@/lib/roomworld";
import { lookOf, PEOPLE, type Look } from "@/lib/avatar";

type Extra = Body & { route: [number, number][]; rest: number };
/** where the camera looks, as a part of the room's width and height: on a phone, on a wide screen */
const LOOK: Record<Style, [number, number, number, number]> = { chapel: [0.5, 0.5, 0.42, 0.36], garden: [0.5, 0.5, 0.42, 0.42], house: [0.5, 0.42, 0.42, 0.42] };

export default function LivingRoom({ style, me }: { style: Style; me?: Look | null }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const mine = me ? me.c : -1;
  useEffect(() => {
    const c = cv.current, box = c?.parentElement; if (!c || !box) return;
    const m = roomMap(style), still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // someone different in each place; you walk around too, once you have a character
    let n = style === "chapel" ? 1 : style === "garden" ? 9 : 17;
    const next = () => { n = (n + 3) % PEOPLE.length; if (n === mine) n = (n + 1) % PEOPLE.length; return lookOf(n); };
    const seats = Object.values(m.seats), people: Extra[] = [];
    seats.forEach((s, i) => { if (i % 5 < 2) people.push({ id: `s${i}`, name: "", look: next(), x: (s.tx + 0.5) * T, y: (s.ty + 0.8) * T, dir: s.dir, moving: false, act: i % 3 === 0 ? "pray" : i % 4 === 1 ? "read" : null, route: [], rest: Infinity }); });
    const open = (i: number, j: number) => free(m, (i + 0.5) * T, (j + 0.8) * T) && !seatAt(m, (i + 0.5) * T, (j + 0.8) * T);
    const somewhere = (): [number, number] => { for (let k = 0; k < 200; k++) { const i = Math.floor(m.w * (0.25 + Math.random() * 0.5)), j = Math.floor(m.h * (0.2 + Math.random() * 0.55)); if (open(i, j)) return [i, j]; } return m.spawn; };
    for (let i = 0; i < 2; i++) { const [a, b] = somewhere(); people.push({ id: `w${i}`, name: "", look: i === 0 && mine >= 0 ? lookOf(mine) : next(), x: (a + 0.5) * T, y: (b + 0.8) * T, dir: 0, moving: false, act: null, route: [], rest: 600 + i * 1800 }); }
    let raf = 0, last = 0, seen = true;
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }); io.observe(c);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!seen || now - last < 30) return; // thirty pictures a second is plenty for scenery
      const dt = Math.min(0.06, (now - last) / 1000); last = now;
      if (!still) for (const p of people) {
        if (p.rest === Infinity) continue;
        if (!p.route.length) { p.moving = false; p.rest -= dt * 1000; if (p.rest < 0) { p.route = path(m, [Math.floor(p.x / T), Math.floor(p.y / T)], somewhere()); p.rest = 1800 + Math.random() * 3200; } continue; }
        const [i, j] = p.route[0], ex = (i + 0.5) * T - p.x, ey = (j + 0.8) * T - p.y, d = Math.hypot(ex, ey), s = 36 * dt;
        p.moving = true; if (d > 0.5) p.dir = heading(ex, ey, p.dir);
        if (d <= s) { p.x += ex; p.y += ey; p.route.shift(); } else { p.x += (ex / d) * s; p.y += (ey / d) * s; }
      }
      const dpr = Math.min(2, window.devicePixelRatio || 1), cw = box.clientWidth, ch = box.clientHeight;
      if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
      const W = m.w * T, H = m.h * T, l = LOOK[style], wide = cw > ch;
      drawRoom(c.getContext("2d")!, m, people, { x: W * l[wide ? 2 : 0], y: H * l[wide ? 3 : 1] }, still ? 0 : now, cw, ch, Math.max(cw / W, ch / H), dpr);
      if (ready(style)) c.style.opacity = "1";
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [style, mine]);
  return (
    <div className="hero-room" aria-hidden>
      <span className="hero-first" style={{ backgroundImage: `url(${preview(style)})` }} />
      <canvas ref={cv} />
      <span className="hero-sun" />
      <span className="hero-fade" />
    </div>
  );
}
