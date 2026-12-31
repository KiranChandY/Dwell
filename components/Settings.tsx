"use client";
/** Your character and name, the Bible translation, notifications, and your account. */
import { useEffect, useState } from "react";
import { Bell, BookOpenText, Moon, SignOut, Trash2, UserCircle } from "./icons";
import { ProfileForm, Sheet } from "./Rooms";
import { RemindersSwitch } from "./Remind";
import { useMe } from "@/lib/rooms";
import { useAccount, signOut } from "@/lib/account";
import { supabase } from "@/lib/supabase";
import { useLight, type Light } from "@/lib/light";
import { pushState, turnOn, turnOff, sendTest, whyN, type PushState } from "@/lib/notify";
import { TrSheet, type SetTr } from "./Bible";
import { savedTranslation, type Translation } from "@/lib/passage";

export default function Settings({ onClose, tr, setTr }: { onClose: () => void; tr: Translation; setTr: SetTr }) {
  const { me, uid } = useMe();
  const { light, setLight } = useLight();
  const a = useAccount();
  const [translating, setTranslating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [push, setPush] = useState<PushState | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { pushState().then(setPush); }, []);
  const toggle = async (on: boolean) => {
    setBusy(true); setMsg("");
    try { setPush(await (on ? turnOn() : turnOff())); } catch (e) { setMsg(whyN(e)); }
    setBusy(false);
  };
  const test = async () => {
    setMsg("");
    try { const n = await sendTest(); setMsg(n ? "Sent. It should arrive in a few seconds." : "This device isn’t registered yet. Turn notifications off and on again."); } catch (e) { setMsg(whyN(e)); }
  };
  const leave = async () => {
    if (a.guest && !confirm("Sign out as a guest? You won’t be able to get back to this character or its rooms.")) return;
    await signOut(); onClose();
  };
  const remove = async () => {
    if (!confirm("Delete your Dwell account? Your character, messages and prayer requests are deleted, and rooms you host pass to someone else or end. If someone reported something you wrote, that report is kept. This can’t be undone.")) return;
    setBusy(true);
    try { const r = await supabase?.rpc("dw_delete_me"); if (r?.error) throw r.error; await signOut(); location.replace("/"); }
    catch { setMsg("Your account could not be deleted just now. Please try again."); setBusy(false); }
  };

  if (editing) return <Sheet title="Your character" onClose={() => setEditing(false)}><ProfileForm me={me} done={() => setEditing(false)} cancel={() => setEditing(false)} /></Sheet>;
  const pushNote: Record<PushState, string> = {
    on: "You’ll hear when a room starts, or a friend nudges you.",
    off: "Get a notification when a room starts, or a friend nudges you.",
    blocked: "Notifications are blocked for Dwell in this browser’s settings.",
    "needs-install": "On iPhone and iPad, add Dwell to your Home Screen first (Share, then Add to Home Screen).",
    unsupported: "This browser can’t show notifications.",
  };
  if (translating) return <TrSheet tr={tr} onClose={() => setTranslating(false)} onPick={(t) => { setTr(t); setTranslating(false); }} />;
  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className="rm-menu">
        <button className="pf-row" onClick={() => setEditing(true)}><UserCircle size={20} /><span><strong>{me?.name ?? "Your character"}</strong><small>Change your name, character and short line</small></span></button>

        <div className="dw-set">
          <span className="dw-set-k"><BookOpenText size={20} /><span><strong>Bible translation</strong><small>For the passage you read together</small></span></span>
          <button className="ss-secondary" onClick={() => setTranslating(true)}><span dir="auto">{savedTranslation().name}</span></button>
        </div>

        <div className="dw-set">
          <span className="dw-set-k"><Moon size={20} /><span><strong>Light</strong><small>Auto follows your device. At night, lamps light the rooms</small></span></span>
          <div className="ss-seg">
            {([["day", "Day"], ["night", "Night"], ["auto", "Auto"]] as [Light, string][]).map(([k, l]) => <button key={k} className={light === k ? "on" : ""} aria-pressed={light === k} onClick={() => setLight(k)}>{l}</button>)}
          </div>
        </div>

        {push !== null && (
          <div className="dw-set">
            <label className="toggle">
              <Bell size={20} />
              <span className="toggle-text"><strong>Notifications</strong><small>{pushNote[push]}</small></span>
              <input type="checkbox" checked={push === "on"} disabled={busy || push === "unsupported" || push === "needs-install" || push === "blocked"} onChange={(e) => toggle(e.target.checked)} />
              <span className="switch" aria-hidden />
            </label>
            {push === "on" && <button className="rm-small-btn ghost" onClick={test}>Send me a test</button>}
          </div>
        )}
        {uid && me && <RemindersSwitch from={uid} title="Nudges and invites" note="Friends can nudge you to pray, read or meet, and invite you to rooms" />}
        {msg && <p className="ss-note" role="status">{msg}</p>}

        <p className="ss-note">{a.guest ? "You’re here as a guest. You can only get back to your character and rooms on this device." : `Signed in as ${a.email}`}</p>
        <button className="pf-row" onClick={leave}><SignOut size={20} /><span><strong>Sign out</strong>{a.guest && <small>You won’t be able to get back to this character or its rooms</small>}</span></button>
        <button className="pf-row danger" disabled={busy} onClick={remove}><Trash2 size={20} /><span><strong>{a.guest ? "Delete my guest profile" : "Delete my account"}</strong><small>Everything you shared in rooms goes with it</small></span></button>
      </div>
    </Sheet>
  );
}
