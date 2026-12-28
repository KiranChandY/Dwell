"use client";
/** Public rooms anyone on Dwell can join. What shows here is decided by the database (dw_public_rooms): never a private room, a code, or what is said inside. */
import { useEffect, useState } from "react";
import { Avatar, when } from "./Rooms";
import { PlusIcon, Search } from "./icons";
import { KINDS, blocked, publicRooms, why, type PublicRoom, type RoomKind } from "@/lib/rooms";

export const KIND_EM = { prayer: "🙏", study: "📖", quiet: "🌙" } as const;
const people = (x: number) => `${x} ${x === 1 ? "person" : "people"}`;
export const soon = (r: { starts_at: string | null }) => !!r.starts_at && new Date(r.starts_at).getTime() > Date.now();

export function Discover({ onFind, onOpen, onCreate }: { onFind: (r: PublicRoom) => void; onOpen: (id: string) => void; onCreate: () => void }) {
  const [kind, setKind] = useState<RoomKind | "group" | null>(null);
  const [q, setQ] = useState("");
  const [list, setList] = useState<PublicRoom[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    const load = () => publicRooms(kind, q).then((r) => { if (live) { const no = blocked(); setList(r.filter((x) => !no.has(x.host))); setErr(""); } }, (e) => { if (live) setErr(why(e)); });
    const first = window.setTimeout(load, q ? 300 : 0), again = window.setInterval(() => { if (document.visibilityState === "visible") load(); }, 30000);
    return () => { live = false; window.clearTimeout(first); window.clearInterval(again); };
  }, [kind, q]);
  return (
    <>
      <label className="find"><Search size={20} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder="Search communities and rooms" aria-label="Search public rooms" /></label>
      <div className="picks" role="group" aria-label="Kind of room">
        <button className={`chip${kind ? "" : " on"}`} aria-pressed={!kind} onClick={() => setKind(null)}>All</button>
        <button className={`chip${kind === "group" ? " on" : ""}`} aria-pressed={kind === "group"} onClick={() => setKind("group")}><span className="em" aria-hidden>⛪</span>Communities</button>
        {(["study", "prayer", "quiet"] as const).map((k) => <button key={k} className={`chip${kind === k ? " on" : ""}`} aria-pressed={kind === k} onClick={() => setKind(k)}><span className="em" aria-hidden>{KIND_EM[k]}</span>{KINDS[k].label}</button>)}
      </div>
      {err && <p className="rm-err card pad" role="alert">{err}</p>}
      {!list ? !err && <div className="rm-empty"><span className="rm-dot-pulse" /></div> : (
        <div className="deck">
          {list.map((r) => (
            <section key={r.id} className="card pub">
              <span className={`pub-pic em${r.is_group ? "" : ` k-${r.kind}`}`} aria-hidden>{r.is_group ? "⛪" : KIND_EM[r.kind]}</span>
              <div>
                <h2>{r.name}</h2>
                <small><i className="dot" style={{ background: r.here ? undefined : soon(r) ? "var(--c-orange)" : "var(--ink-3)" }} />{r.here ? `${r.here} ${r.is_group ? "in a room" : "here"} now` : soon(r) ? `Starts ${when(r.starts_at!)}` : r.is_group ? "Community" : "No one here right now"}</small>
                {r.about && <p>{r.about}</p>}
                <small className="pub-host"><Avatar p={{ avatar: r.host_avatar ?? "dove", look: r.host_look }} size={24} /><span>{r.host_name ?? "Someone"} {r.is_group ? "leads" : "hosts"} · {people(r.members)}</span></small>
              </div>
              {r.joined ? <button className="ss-secondary" onClick={() => onOpen(r.id)}>Open</button> : <button className="ss-primary" onClick={() => onFind(r)}>Join</button>}
            </section>
          ))}
          {!list.length && <section className="card"><p className="none">{q || kind ? "Nothing public matches that." : "Nothing public yet. Start a room, and anyone on Dwell can find it here."}</p></section>}
          <section className="card wide"><button className="ss-secondary" onClick={onCreate}><PlusIcon size={20} /> Start a public room</button></section>
        </div>
      )}
    </>
  );
}
