"use client";
/**
 * Choose your character: one of the twelve drawn characters. A large live figure turns, walks and acts out each
 * animation; "Try it" opens a small room to walk around in.
 */
import { useEffect, useRef, useState } from "react";
import { TIMING, FW, FH, FOOT, frame, headURL, type Look, type Dir, type Act } from "@/lib/avatar";
import { PRESETS } from "@/lib/avatarPresets";
import AvatarPlayground from "./AvatarPlayground";

const TURN: Dir[] = [0, 3, 1, 2]; // facing you, right, away, left
const ANIMS: { id: Act | "sit"; label: string }[] = [
  { id: "idle", label: "Stand" }, { id: "walk", label: "Walk" }, { id: "sit", label: "Sit" }, { id: "wave", label: "Wave" }, { id: "talk", label: "Talk" },
  { id: "read", label: "Read" }, { id: "pray", label: "Pray" }, { id: "worship", label: "Worship" }, { id: "clap", label: "Clap" },
];

/** the big figure, drawn on a canvas at a whole-number scale */
function Stage({ look, dir, anim, scale }: { look: Look; dir: Dir; anim: Act | "sit"; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [f, setF] = useState(0);
  const act: Act = anim === "sit" ? "idle" : anim;
  useEffect(() => {
    setF(0);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setF((n) => n + 1), TIMING[act][1]);
    return () => window.clearInterval(id);
  }, [act]);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const dpr = Math.min(3, Math.round(window.devicePixelRatio || 1)), s = scale * dpr;
    c.width = FW * s; c.height = FH * s; c.style.width = `${FW * scale}px`; c.style.height = `${FH * scale}px`;
    const x = c.getContext("2d")!; x.imageSmoothingEnabled = false; x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = "rgba(0,0,0,.16)"; x.beginPath(); x.ellipse(c.width / 2, (FOOT + 0.5) * s, 10 * s, 1.8 * s, 0, 0, Math.PI * 2); x.fill();
    x.drawImage(frame(look, dir, act, f, anim === "sit"), 0, 0, c.width, c.height);
  }, [look, dir, act, anim, f, scale]);
  return <canvas ref={ref} className="am-canvas" role="img" aria-label="Your character" />;
}

export default function AvatarMaker({ look, onChange, name }: { look: Look; onChange: (l: Look) => void; name?: string }) {
  const [turn, setTurn] = useState(0);
  const [anim, setAnim] = useState<Act | "sit">("idle");
  const [play, setPlay] = useState(false);
  const [wide, setWide] = useState(false);
  useEffect(() => { const m = window.matchMedia("(min-width: 720px)"); const f = () => setWide(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  const dir = TURN[turn];

  return (
    <div className="am">
      <div className="am-stage">
        <button className="am-turn l" onClick={() => setTurn((t) => (t + 3) % 4)} aria-label="Turn left"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        <Stage look={look} dir={dir} anim={anim} scale={wide ? 5 : 4} />
        <button className="am-turn r" onClick={() => setTurn((t) => (t + 1) % 4)} aria-label="Turn right"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        <div className="am-tools">
          <button className="go" onClick={() => setPlay(true)}>Try it</button>
        </div>
      </div>
      <div className="am-anims" role="radiogroup" aria-label="Animation">
        {ANIMS.map((a) => <button key={a.id} role="radio" aria-checked={anim === a.id} className={anim === a.id ? "on" : ""} onClick={() => { setAnim(a.id); if (a.id !== "walk" && a.id !== "sit" && a.id !== "talk" && a.id !== "idle") setTurn(0); }}>{a.label}</button>)}
      </div>

      <div className="am-group"><span>Choose your character</span>
        <div className="am-pick" role="radiogroup" aria-label="Character">
          {PRESETS.map((p) => {
            const on = JSON.stringify(p.look) === JSON.stringify(look);
            return <button key={p.name} role="radio" aria-checked={on} aria-label={p.name} className={on ? "on" : ""} onClick={() => onChange(p.look)}><img src={headURL(p.look, 64)} alt="" /></button>;
          })}
        </div>
      </div>
      {play && <AvatarPlayground look={look} name={name} onClose={() => setPlay(false)} />}
    </div>
  );
}
