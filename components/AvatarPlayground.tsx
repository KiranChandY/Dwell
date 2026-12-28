"use client";
/** Try a character in a real room before anyone else sees it: walk, sit down, read, pray. Nothing here is sent anywhere. */
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import RoomWorld from "./RoomWorld";
import { X } from "./icons";
import { STYLES, type Style } from "@/lib/roomworld";
import type { Look } from "@/lib/avatar";
import type { Person } from "@/lib/rooms";

const NONE: never[] = [], NOBODY = new Set<string>();

export default function AvatarPlayground({ look, name = "You", onClose }: { look: Look; name?: string; onClose: () => void }) {
  const [style, setStyle] = useState<Style>("house");
  const people = useMemo(() => ({ me: { user_id: "me", name, avatar: "dove", bio: null, look } as unknown as Person }), [look, name]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="ap" role="dialog" aria-modal="true" aria-label="Try your character">
      <RoomWorld solo roomId="try" style={style} uid="me" people={people} messages={NONE} blockedSet={NOBODY} onSpot={() => {}} />
      <header className="ap-top">
        <div className="ss-seg glass" role="radiogroup" aria-label="Room">
          {(Object.keys(STYLES) as Style[]).map((s) => <button key={s} role="radio" aria-checked={style === s} className={style === s ? "on" : ""} onClick={() => setStyle(s)}>{STYLES[s].short}</button>)}
        </div>
        <button className="round glass" onClick={onClose} aria-label="Close"><X size={20} /></button>
      </header>
    </div>,
    document.body,
  );
}
