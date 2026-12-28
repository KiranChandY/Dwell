"use client";
/** Reports people have sent, and what to do about each one. Only the people who look after Dwell can load it. */
import { useCallback, useEffect, useState } from "react";
import { Avatar, Sheet } from "./Rooms";
import { REASONS } from "./Room";
import { Flag, HandsPraying } from "./icons";
import { ago } from "@/lib/activity";
import { why } from "@/lib/rooms";
import { actOn, listReports, type Outcome, type Report } from "@/lib/reports";

const WHAT = { room: "Room", person: "Person", message: "Message", prayer: "Prayer request" } as const;
const DID: Record<Outcome, string> = { fine: "Nothing wrong", content: "Removed what was written", member: "Removed from the room", room: "Ended the room", suspended: "Suspended from Dwell" };

export function Reports({ onClose }: { onClose: () => void }) {
  const [done, setDone] = useState(false);
  const [list, setList] = useState<Report[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(0);
  const load = useCallback(() => listReports(done).then((l) => { setList(l); setErr(""); }, (e) => { setList([]); setErr(why(e)); }), [done]);
  useEffect(() => { setList(null); load(); }, [load]);
  const act = async (r: Report, what: Outcome | "restore") => {
    const who = r.target_name ?? (r.kind === "room" ? "the host" : "this person"), room = r.room_name ?? "the room";
    if (what === "room" && !confirm(`End "${room}" for everyone? It can’t be opened again.`)) return;
    if (what === "member" && !confirm(`Remove ${who} from "${room}"? They won’t be able to join it again.${r.is_host ? " They host it, so it passes to another member, or ends if it is public." : ""}`)) return;
    if (what === "suspended" && !confirm(`Suspend ${who} from Dwell? They leave every room and can’t join or create one. Public rooms they host end. You can let them back later, but they won’t be put back in their rooms.`)) return;
    setBusy(r.id); setErr("");
    try { await actOn(r.id, what); await load(); } catch (e) { setErr(why(e)); }
    setBusy(0);
  };
  return (
    <Sheet title="Reports" onClose={onClose}>
      <div className="ss-seg"><button className={done ? "" : "on"} aria-pressed={!done} onClick={() => setDone(false)}>To read</button><button className={done ? "on" : ""} aria-pressed={done} onClick={() => setDone(true)}>Done</button></div>
      {err && <p className="rm-err" role="alert">{err}</p>}
      {!list ? <div className="rm-empty"><span className="rm-dot-pulse" /></div> : <>
        {!list.length && !err && <p className="none">{done ? "Reports you’ve dealt with show here for about six months." : "Nothing to read. New reports show here."}</p>}
        {list.map((r) => {
          const about = r.kind !== "room" && !r.target_is_me && (r.target_name || r.anonymous);
          return (
            <section key={r.id} className={`report${r.reason === "minor-safety" ? " urgent" : ""}`} aria-label={`Report about a ${WHAT[r.kind].toLowerCase()}`}>
              <header>
                {r.target_name ? <Avatar p={{ avatar: r.target_avatar ?? "dove", look: r.target_look }} size={40} /> : <span className="rm-av anon" style={{ width: 40, height: 40 }}>{r.kind === "prayer" ? <HandsPraying size={20} /> : <Flag size={20} />}</span>}
                <span><strong>{REASONS.find(([k]) => k === r.reason)?.[1] ?? "Something else"}</strong>
                  <small>{WHAT[r.kind]}{(r.kind !== "room" || r.target_name) && ` · ${r.target_name ?? (r.anonymous ? "Shared without a name" : "Someone who left Dwell")}${r.is_host ? " (host)" : ""}`} · {ago(new Date(r.created_at).getTime())}</small></span>
              </header>
              {r.said && <blockquote>{r.said}</blockquote>}
              {r.note && <p>“{r.note}”</p>}
              <small>In {r.room_name ?? "a room"}{r.room_public ? " · Public" : ""}{r.room_ended ? " · Ended" : ""}<br />Reported by {r.reporter_name ?? "someone"}{r.others > 0 && `, and ${r.others} ${r.others === 1 ? "other person has" : "others have"} reported ${r.kind === "room" ? "this room" : "them"}`}</small>
              {r.done_at ? <p className="report-done"><strong>{r.outcome ? DID[r.outcome] : "Done"}</strong> · {ago(new Date(r.done_at).getTime())}{r.suspended && r.outcome === "suspended" && <button className="link" disabled={!!busy} onClick={() => act(r, "restore")}>Let them back</button>}</p> : (
                <div className="report-do">
                  <button className="rm-small-btn ghost" disabled={!!busy} onClick={() => act(r, "fine")}>Nothing wrong</button>
                  {r.content_up && <button className="rm-small-btn ghost" disabled={!!busy} onClick={() => act(r, "content")}>Remove {r.kind === "prayer" ? "request" : "message"}</button>}
                  {about && r.in_room && !r.room_ended && <button className="rm-small-btn ghost" disabled={!!busy} onClick={() => act(r, "member")}>Remove from room</button>}
                  {!r.room_ended && <button className="rm-small-btn ghost bad" disabled={!!busy} onClick={() => act(r, "room")}>End room</button>}
                  {about && !r.suspended && <button className="rm-small-btn ghost bad" disabled={!!busy} onClick={() => act(r, "suspended")}>Suspend</button>}
                  {r.kind === "room" && !r.target_name && <button className="rm-small-btn ghost bad" disabled={!!busy} onClick={() => act(r, "suspended")}>Suspend host</button>}
                </div>
              )}
            </section>
          );
        })}
        {!done && list.length > 0 && <p className="ss-note">You see only what was reported, not the rest of the room. The people involved aren’t told who reported them.</p>}
      </>}
    </Sheet>
  );
}
