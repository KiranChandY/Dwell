"use client";
/** A room as a card: what it is, who is in it now, gathered around the first of them. */
import { Avatar } from "./Rooms";
import { KIND_EM } from "./Discover";
import { ChevronRight } from "./icons";
import { KINDS, type GroupRoom, type Person, type RoomKind } from "@/lib/rooms";
import type { Lately } from "@/lib/activity";

type Face = Pick<Person, "avatar"> & { user_id: string; look?: unknown };
export type CardOf = { id: string; em: string; kind: RoomKind; from: string; pub: boolean; name: string; here: number; faces: Face[]; line: string; at: number };

/** "Ann", "Ann and Ben", "Ann, Ben and 3 others" */
const list = (names: string[], total: number) => { const more = total - 2, ps = names; return total > 2 && ps.length > 1 ? `${ps[0]}, ${ps[1]} and ${more} ${more === 1 ? "other" : "others"}` : ps.slice(0, 2).join(" and "); };
/** the people in a room now, other than me: their faces, and a line that says so */
export function inside(ids: string[], d: Lately, uid: string) {
  const ps = ids.filter((id) => id !== uid && d.people[id]).map((id) => d.people[id]), me = ids.includes(uid);
  const line = ps.length ? `${list(ps.map((p) => p.name), ps.length)} ${ps.length > 1 ? "are" : "is"} here` : me ? "Only you are here" : "No one here right now";
  return { faces: ps as Face[], here: ps.length + (me ? 1 : 0), line, me };
}
/** an open room in one of my communities */
export function cardOf(r: GroupRoom, d: Lately, uid: string): CardOf {
  const x = inside(r.here, d, uid);
  return { id: r.id, em: KIND_EM[r.kind], kind: r.kind, from: d.rooms.find((g) => g.id === r.group_id)?.name ?? KINDS[r.kind].label, pub: false, name: r.name, here: x.here, faces: x.faces.length ? x.faces : x.me && d.people[uid] ? [d.people[uid]] : [], line: x.line, at: 0 };
}

function Cluster({ people, total }: { people: Face[]; total: number }) {
  if (!people.length) return null;
  const few = people.slice(0, total > 5 ? 4 : 5), more = total - few.length;
  return <span className={`cluster c${few.length + (more > 0 ? 1 : 0)}`} aria-hidden>{few.map((p, i) => <Avatar key={p.user_id} p={p} size={i ? 36 : 56} />)}{more > 0 && <i>+{more}</i>}</span>;
}
export function RoomCard({ x, onTap }: { x: CardOf; onTap: () => void }) {
  return (
    <button className={`card fr${x.here ? " fr-on" : ""}`} onClick={onTap}>
      <span className="fr-main">
        <small className="fr-kind"><span className="em" aria-hidden>{x.em}</span>{"\u2060"} {x.from}{x.pub && " · Public"}</small>
        <strong>{x.name}</strong>
        <small className="fr-line"><i className="dot" style={{ background: x.here ? undefined : x.at ? "var(--c-orange)" : "var(--ink-3)" }} />{x.line}</small>
        {x.here > 0 && <span className="fr-go">Join <ChevronRight size={16} /></span>}
      </span>
      <Cluster people={x.faces} total={Math.max(x.here, x.faces.length)} />
    </button>
  );
}
