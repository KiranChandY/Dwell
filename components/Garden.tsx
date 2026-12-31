"use client";
/** A community's garden: each time someone prays for a request here, a plant grows. It sprouts that day and blooms the next, and starts afresh each Monday. */
import { addDays, dayOf, weekOf } from "@/lib/activity";
import type { Prayed } from "@/lib/rooms";

const BLOOMS = ["🌷", "🌻", "🌼", "🌸", "🌿", "🌹", "🌺", "🪻"], MOST = 60;
const seed = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
export function Garden({ prayed, name }: { prayed: Prayed[]; /** nobody, for someone I blocked */ name: (u: string) => string | null }) {
  const today = dayOf(Date.now()), from = weekOf(today), at = (p: Prayed) => new Date(p.created_at).getTime();
  const all = prayed.filter((p) => at(p) >= from && at(p) < addDays(from, 7)).sort((a, b) => at(a) - at(b)), shown = all.slice(-MOST);
  const who = [...new Set([...all].reverse().map((p) => name(p.user_id)).filter((x): x is string => !!x))];
  // each plant keeps its place: spread along the bed by order, in rows from back to front
  const rows = all.length > 24 ? 4 : all.length > 8 ? 3 : 2;
  return (
    <section className="card"><header className="card-head"><h2><span className="em" aria-hidden>🌱</span>This week’s garden</h2></header>
      <div className={`gd${all.length ? "" : " bare"}`} aria-hidden>{shown.map((p, i) => { const s = seed(`${p.prayer_id}${p.user_id}`), row = i % rows; return (
        <i key={`${p.prayer_id}${p.user_id}`} className="em" style={{ left: `${6 + ((Math.floor(i / rows) * 61.8 + row * 27 + 38) % 100) * .88 + (s % 3)}%`, bottom: `${8 + (rows - 1 - row) * (56 / rows)}%`, zIndex: row, fontSize: 24 + row * 4 + (s % 3) * 2, animationDelay: `${Math.min(i * 30, 900)}ms` }}>{dayOf(at(p)) === today ? "🌱" : BLOOMS[s % BLOOMS.length]}</i>); })}</div>
      {all.length ? <p className="gd-say"><strong>{all.length} {all.length === 1 ? "prayer" : "prayers"} this week</strong><small>Planted by {who.length < 3 ? who.join(" and ") || "people here" : `${who[0]}, ${who[1]} and ${who.length - 2} more`}. New ones bloom tomorrow.</small></p>
        : <p className="gd-say"><strong>Ready for planting</strong><small>Pray for a request below, and the first plant grows.</small></p>}
    </section>
  );
}
