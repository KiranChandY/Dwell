"use client";
/** Choose your character: one of the twenty-five drawn people. The others in your rooms see it as your picture. */
import { PEOPLE, faceSrc, bodySrc, lookOf, type Look } from "@/lib/avatar";

export default function AvatarMaker({ look, onChange }: { look: Look; onChange: (l: Look) => void }) {
  return (
    <div className="am">
      <div className="am-stage"><img src={bodySrc(look)} alt={PEOPLE[look.c]} /></div>
      <div className="am-pick" role="radiogroup" aria-label="Character">
        {PEOPLE.map((p, i) => <button key={p} type="button" role="radio" aria-checked={look.c === i} aria-label={p} className={look.c === i ? "on" : ""} onClick={() => onChange(lookOf(i))}><img src={faceSrc(lookOf(i))} alt="" /></button>)}
      </div>
    </div>
  );
}
