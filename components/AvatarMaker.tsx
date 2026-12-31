"use client";
/** Choose your character, one of the twenty-five drawn people, and the colour behind it. The others in your rooms see it as your picture. */
import { COLOURS, PEOPLE, faceSrc, bodySrc, lookOf, type Look } from "@/lib/avatar";

export default function AvatarMaker({ look, onChange, twin }: { look: Look; onChange: (l: Look) => void; /** someone in your rooms who looks the same */ twin?: string }) {
  return (
    <div className="am">
      <div className={`am-stage tint${look.b}`}><img src={bodySrc(look)} alt={`${PEOPLE[look.c]}, on ${COLOURS[look.b].toLowerCase()}`} /></div>
      <div className="am-tints" role="radiogroup" aria-label="Colour">
        {COLOURS.map((n, i) => <button key={n} type="button" role="radio" aria-checked={look.b === i} aria-label={n} className={`tint${i}`} onClick={() => onChange(lookOf(look.c, i))} />)}
      </div>
      {twin && <p className="am-twin" role="status">{twin} looks the same. Try another colour.</p>}
      <div className="am-pick" role="radiogroup" aria-label="Character">
        {PEOPLE.map((p, i) => <button key={p} type="button" role="radio" aria-checked={look.c === i} aria-label={p} className={look.c === i ? "on" : ""} onClick={() => onChange(lookOf(i, look.b))}><img src={faceSrc(lookOf(i))} alt="" /></button>)}
      </div>
    </div>
  );
}
