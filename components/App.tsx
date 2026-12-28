"use client";
/** Dwell: one screen. Your rooms (or sign in), a room when you open one, and Settings. Links: #room/CODE, #create, #reminder, #reports. */
import { useEffect, useState } from "react";
import Rooms from "./Rooms";
import Settings from "./Settings";
import { useLightSync } from "@/lib/light";
import { savedTranslation, saveTranslation, type Translation } from "@/lib/passage";

const codeFrom = (h: string) => /^#room\/([A-Za-z0-9]{8})$/.exec(h)?.[1]?.toUpperCase() ?? null;

export default function App() {
  const [code, setCode] = useState<string | null>(null);
  const [intent, setIntent] = useState<"create" | "today" | "reports" | null>(null);
  const [settings, setSettings] = useState(false);
  useLightSync();
  const [tr, setTrState] = useState<Translation>("web");
  useEffect(() => {
    setTrState(savedTranslation());
    const read = () => {
      const h = location.hash;
      const c = codeFrom(h);
      if (c) setCode(c);
      else if (h === "#reminder") { setIntent("today"); history.replaceState(null, "", location.pathname); }
      else if (h === "#reports") { setIntent("reports"); history.replaceState(null, "", location.pathname); }
      else if (h === "#create") { setIntent("create"); history.replaceState(null, "", location.pathname); }
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const setTr = (t: Translation) => { setTrState(t); saveTranslation(t); };
  return (
    <>
      <Rooms code={code} clearCode={() => setCode(null)} intent={intent} clearIntent={() => setIntent(null)} onSettings={() => setSettings(true)} tr={tr} />
      {settings && <Settings onClose={() => setSettings(false)} tr={tr} setTr={setTr} />}
    </>
  );
}
