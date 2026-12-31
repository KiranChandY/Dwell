"use client";
/** Praying alone: a short psalm and a prayer for the day. It counts towards your streak, and only you can see it. */
import { Wait } from "./Wait";
import { useEffect, useState } from "react";
import { Sheet } from "./Rooms";
import { chapterName, psalmRef } from "./Remind";
import { HandsPraying } from "./icons";
import { prayAlone, why } from "@/lib/rooms";
import { getPassage, type Translation, type Verse } from "@/lib/passage";

/** one for each day of the week, from Sunday */
const PRAYERS = [
  "Lord, thank you for today. Help me to rest in you, and to be glad in what you have made. Amen.",
  "Father, I give you this week. Lead me in what I do, and let my words be kind. Amen.",
  "Lord, you know what is on my mind. I give it to you. Please give me your peace. Amen.",
  "Father, thank you for bringing me this far. Give me strength for what is left, and joy in it. Amen.",
  "Lord, show me someone who needs help today, and give me the courage to go to them. Amen.",
  "Jesus, thank you for loving me. Forgive me where I have gone wrong, and make my heart new. Amen.",
  "Father, thank you for the people I love. Watch over them, and keep us close to you. Amen.",
];

export function AloneSheet({ tr, prayed, onClose, onDone }: { tr: Translation; /** I have prayed it today, and am reading it again */ prayed?: boolean; onClose: () => void; onDone: () => void }) {
  const [ref] = useState(psalmRef), [prayer] = useState(() => PRAYERS[new Date().getDay()]);
  const [list, setList] = useState<Verse[] | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { let live = true; getPassage(ref, tr).then((x) => live && setList(x), () => live && setList([])); return () => { live = false; }; }, [ref, tr]);
  const done = async () => { setBusy(true); setErr(""); try { await prayAlone(); onDone(); } catch (e) { setErr(why(e)); setBusy(false); } };
  return (
    <Sheet title={chapterName(ref)} onClose={onClose}>
      {!list ? <Wait /> : <>
        {list.length ? <div className="read">{list.map((v) => <p key={v.verse}><b>{v.verse}</b> {v.text}</p>)}</div> : <p className="none">The psalm couldn’t be loaded. You can still pray.</p>}
        <div className="alone"><strong><span className="em" aria-hidden>🙏</span> A prayer for today</strong><p>{prayer}</p></div>
        {err && <p className="rm-err" role="alert">{err}</p>}
        {prayed ? <><p className="ss-note">You prayed this today 🔥</p><button className="ss-secondary" onClick={onClose}>Close</button></>
          : <button className="ss-primary" disabled={busy} onClick={done}><HandsPraying size={20} /> I prayed</button>}</>}
    </Sheet>
  );
}
