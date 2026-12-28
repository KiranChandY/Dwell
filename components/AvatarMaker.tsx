"use client";
/**
 * Choose your character: one of the twenty-five drawn characters. A large live figure turns, walks and acts out each
 * animation; "Try it" opens a small room to walk around in.
 */
import { useEffect, useRef, useState } from "react";
import { FW, FH, PEOPLE, drawPerson, faceSrc, lookOf, type Look, type Act, type Dir } from "@/lib/avatar";
import AvatarPlayground from "./AvatarPlayground";

const ANIMS: { id: Act | "sit"; label: string }[] = [
  { id: "idle", label: "Stand" }, { id: "walk", label: "Walk" }, { id: "sit", label: "Sit" }, { id: "wave", label: "Wave" }, { id: "talk", label: "Talk" },
  { id: "read", label: "Read" }, { id: "pray", label: "Pray" }, { id: "worship", label: "Worship" }, { id: "clap", label: "Clap" },
];

/** the big figure */
function Stage({ look, dir, anim, scale }: { look: Look; dir: Dir; anim: Act | "sit"; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1), s = scale * dpr, start = performance.now();
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    c.width = Math.round(FW * s); c.height = Math.round(FH * s); c.style.width = `${FW * scale}px`; c.style.height = `${FH * scale}px`;
    const x = c.getContext("2d")!; let raf = 0;
    const loop = (now: number) => {
      x.setTransform(s, 0, 0, s, 0, 0); x.clearRect(0, 0, FW, FH);
      x.fillStyle = "rgba(0,0,0,.16)"; x.beginPath(); x.ellipse(FW / 2, FH - 3, 11, 1.8, 0, 0, Math.PI * 2); x.fill();
      drawPerson(x, look, FW / 2, FH - 3, { face: dir === 2 ? -1 : 1, act: anim === "sit" ? "idle" : anim, t: still ? 0 : now - start + 1, sit: anim === "sit", pose: dir === 0 ? "front" : dir === 1 ? "back" : undefined });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [look, dir, anim, scale]);
  return <canvas ref={ref} className="am-canvas" role="img" aria-label="Your character" />;
}

export default function AvatarMaker({ look, onChange, name }: { look: Look; onChange: (l: Look) => void; name?: string }) {
  const [turn, setTurn] = useState(0);
  const [anim, setAnim] = useState<Act | "sit">("idle");
  // the ways each can be seen from, turning to the right
  const ways: Dir[] = anim === "walk" ? [0, 3, 1, 2] : anim === "idle" ? [0, 1] : [3, 2], dir = ways[((turn % ways.length) + ways.length) % ways.length];
  const [play, setPlay] = useState(false);
  const [wide, setWide] = useState(false);
  useEffect(() => { const m = window.matchMedia("(min-width: 720px)"); const f = () => setWide(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);

  return (
    <div className="am">
      <div className="am-stage">
        <button className="am-turn l" onClick={() => setTurn(turn - 1)} aria-label="Turn left"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        <Stage look={look} dir={dir} anim={anim} scale={wide ? 5 : 4} />
        <button className="am-turn r" onClick={() => setTurn(turn + 1)} aria-label="Turn right"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        <div className="am-tools">
          <button className="go" onClick={() => setPlay(true)}>Try it</button>
        </div>
      </div>
      <div className="am-anims" role="radiogroup" aria-label="Animation">
        {ANIMS.map((a) => <button key={a.id} role="radio" aria-checked={anim === a.id} className={anim === a.id ? "on" : ""} onClick={() => setAnim(a.id)}>{a.label}</button>)}
      </div>

      <div className="am-group"><span>Choose your character</span>
        <div className="am-pick" role="radiogroup" aria-label="Character">
          {PEOPLE.map((p, i) => <button key={p.name} role="radio" aria-checked={look.c === i} aria-label={p.name} className={look.c === i ? "on" : ""} onClick={() => onChange(lookOf(i))}><img src={faceSrc(lookOf(i))} alt="" /></button>)}
        </div>
      </div>
      {play && <AvatarPlayground look={look} name={name} onClose={() => setPlay(false)} />}
    </div>
  );
}
