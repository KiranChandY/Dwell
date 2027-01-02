"use client";
/**
 * The sound in a room: audio only, people hearing each other directly (peer to peer, WebRTC).
 * The members-only live channel "voice:<room>" says who is in the room now (mic on or off, hand raised), carries the
 * connection setup, and passes on reactions. Nothing is recorded and no audio passes through our servers
 * (a relay passes it on, unrecorded, only when a network blocks direct calls and a relay is set up).
 *
 * Who may speak is kept in the database (dw_set_speaker): the host, and the people the host brings up.
 * You connect only where at least one of the two of you speaks, so listeners are not connected to each other.
 * Safety is on the hearing side: you never hear, or send your voice to, someone who is not a member of the room, and
 * you never hear anyone who is not a speaker, whom you blocked, or whom the host has muted.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { AmenMsg } from "./amen";

/** people in a live room at once: each speaker sends their voice to everyone, so phones set the limit */
export const MAX_LIVE = 20;
export const REACTIONS = ["🙏", "❤️", "🙌", "👏"] as const;
export type Reaction = (typeof REACTIONS)[number];
export type VoiceMeta = { mic: boolean; hand: boolean };
export type VoiceStatus = "off" | "joining" | "on" | "full" | "unsupported" | "error";
export type VoiceRules = { host: string | null; members: Set<string>; speakers: Set<string>; silenced: Set<string>; /** reactions and Amen together */ fun: "all" | "host" | "off" };
/** may this person start some fun here? */
export const mayPlay = (r: VoiceRules, u: string) => !r.silenced.has(u) && (r.fun === "all" || (r.fun === "host" && u === r.host));
type Sig = { from: string; to: string; kind: "offer" | "answer" | "cand" | "want"; sdp?: string; cand?: RTCIceCandidateInit };
type Ctl = { from: string; kind: "muteall" | "mute" | "lower"; to?: string };
type Peer = { pc: RTCPeerConnection; audio: HTMLAudioElement; queue: RTCIceCandidateInit[]; tries: number; timer: number; src?: MediaStreamAudioSourceNode; an?: AnalyserNode };

const OFF: VoiceMeta = { mic: false, hand: false };
const FALLBACK_ICE: RTCIceServer[] = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];
async function iceServers(): Promise<RTCIceServer[]> {
  try {
    const { data } = await supabase!.auth.getSession();
    const r = await fetch("/api/voice/ice", { headers: { authorization: `Bearer ${data.session?.access_token ?? ""}` }, cache: "no-store" });
    if (!r.ok) return FALLBACK_ICE;
    const d = await r.json();
    return Array.isArray(d.iceServers) && d.iceServers.length ? d.iceServers : FALLBACK_ICE;
  } catch { return FALLBACK_ICE; }
}
const supported = () => typeof window !== "undefined" && "RTCPeerConnection" in window;

export function useVoice(roomId: string, uid: string, rules: VoiceRules) {
  const [status, setStatus] = useState<VoiceStatus>("off");
  const [present, setPresent] = useState<Record<string, VoiceMeta>>({});  // everyone in the room now, me included
  const [talking, setTalking] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState<Set<string>>(new Set());          // people we could not connect to
  const [notice, setNotice] = useState("");
  const [needTap, setNeedTap] = useState(false);                          // the browser waits for a tap before it plays sound
  const [reacts, setReacts] = useState<Record<string, { r: Reaction; n: number }>>({});
  const [meta, setMeta] = useState<VoiceMeta>(OFF);

  const chan = useRef<RealtimeChannel | null>(null);
  const peers = useRef(new Map<string, Peer>());
  const local = useRef<MediaStream | null>(null);
  const ice = useRef<RTCIceServer[]>(FALLBACK_ICE);
  const ctx = useRef<AudioContext | null>(null);
  const localAn = useRef<AnalyserNode | null>(null);
  const asked = useRef(new Set<string>());                                // people I am about to ask to connect
  const fresh = useRef(false);
  const attempt = useRef(0);                                              // leaving while still joining cancels the join
  const amenTo = useRef<((m: AmenMsg) => void) | null>(null);
  const metaRef = useRef(meta); metaRef.current = meta;
  const rule = useRef(rules); rule.current = rules;
  const on = status === "on";
  const canSpeak = rules.speakers.has(uid) && !rules.silenced.has(uid);

  const track = () => chan.current?.track({ ...metaRef.current, at: Date.now() });
  const sig = (s: Omit<Sig, "from">) => chan.current?.send({ type: "broadcast", event: "sig", payload: { ...s, from: uid } });
  const micTrack = () => local.current?.getAudioTracks()[0] ?? null;
  const hear = (id: string) => { const r = rule.current; return r.members.has(id) && r.speakers.has(id) && !r.silenced.has(id); };
  const linked = (id: string) => { const r = rule.current; return r.members.has(id) && r.members.has(uid) && (r.speakers.has(id) || r.speakers.has(uid)); };
  const play = (a: HTMLAudioElement) => { a.play().catch((e) => { if (e?.name === "NotAllowedError") setNeedTap(true); }); };

  const closePeer = useCallback((id: string) => {
    const p = peers.current.get(id); if (!p) return;
    window.clearTimeout(p.timer);
    try { p.src?.disconnect(); } catch {}
    p.pc.onicecandidate = null; p.pc.ontrack = null; p.pc.onconnectionstatechange = null;
    p.pc.close(); p.audio.srcObject = null; p.audio.remove();
    peers.current.delete(id);
  }, []);

  const makePeer = useCallback((id: string, tries = 0): Peer => {
    closePeer(id);
    const pc = new RTCPeerConnection({ iceServers: ice.current });
    const audio = document.createElement("audio");
    audio.autoplay = true; audio.setAttribute("playsinline", ""); audio.muted = !hear(id);
    document.body.appendChild(audio);
    const p: Peer = { pc, audio, queue: [], tries, timer: 0 };
    pc.onicecandidate = (e) => { if (e.candidate) sig({ to: id, kind: "cand", cand: e.candidate.toJSON() }); };
    pc.ontrack = (e) => {
      const st = e.streams[0] ?? new MediaStream([e.track]);
      audio.srcObject = st; play(audio);
      const c = ctx.current;
      if (c) { try { p.src = c.createMediaStreamSource(st); p.an = c.createAnalyser(); p.an.fftSize = 512; p.src.connect(p.an); } catch {} }
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === "connected") { window.clearTimeout(p.timer); p.tries = 0; setFailed((f) => { if (!f.has(id)) return f; const n = new Set(f); n.delete(id); return n; }); }
      if (s === "failed") retry(id, p.tries);
    };
    peers.current.set(id, p);
    return p;
  }, [closePeer]); // eslint-disable-line react-hooks/exhaustive-deps

  // the person with the smaller id starts each connection; the other answers
  const call = useCallback(async (id: string, tries = 0) => {
    try {
      const p = makePeer(id, tries);
      const tr = p.pc.addTransceiver("audio", { direction: "sendrecv" });
      p.timer = window.setTimeout(() => { if (p.pc.connectionState !== "connected") retry(id, tries); }, 15000);
      await tr.sender.replaceTrack(micTrack());
      const offer = await p.pc.createOffer();
      await p.pc.setLocalDescription(offer);
      sig({ to: id, kind: "offer", sdp: offer.sdp });
    } catch { /* closed while starting; the timer tries again if they are still here */ }
  }, [makePeer]); // eslint-disable-line react-hooks/exhaustive-deps

  function retry(id: string, tries: number) {
    if (!peers.current.has(id) || !linked(id)) return;
    if (tries >= 2) { setFailed((f) => new Set(f).add(id)); return; }
    if (uid > id) return;                       // the other side starts again
    window.setTimeout(() => { if (peers.current.has(id)) call(id, tries + 1); }, 1500);
  }

  const onSig = useCallback(async (s: Sig) => {
    if (!s || s.to !== uid || s.from === uid || !linked(s.from)) return;
    try {
      if (s.kind === "want") {
        if (uid < s.from) call(s.from);
      } else if (s.kind === "offer") {
        const p = makePeer(s.from);
        await p.pc.setRemoteDescription({ type: "offer", sdp: s.sdp });
        const tr = p.pc.getTransceivers()[0];
        if (tr) { tr.direction = "sendrecv"; await tr.sender.replaceTrack(micTrack()); }
        const ans = await p.pc.createAnswer();
        await p.pc.setLocalDescription(ans);
        sig({ to: s.from, kind: "answer", sdp: ans.sdp });
        for (const c of p.queue.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
      } else if (s.kind === "answer") {
        const p = peers.current.get(s.from);
        if (!p || p.pc.signalingState !== "have-local-offer") return;
        await p.pc.setRemoteDescription({ type: "answer", sdp: s.sdp });
        for (const c of p.queue.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
      } else if (s.kind === "cand" && s.cand) {
        const p = peers.current.get(s.from);
        if (!p) return;
        if (p.pc.remoteDescription) await p.pc.addIceCandidate(s.cand).catch(() => {});
        else p.queue.push(s.cand);
      }
    } catch { /* a broken setup is retried by the side that started it */ }
  }, [uid, makePeer, call]); // eslint-disable-line react-hooks/exhaustive-deps

  const dropMic = useCallback(() => {
    local.current?.getTracks().forEach((t) => t.stop()); local.current = null;
    try { localAn.current?.disconnect(); } catch {} localAn.current = null;
    for (const p of peers.current.values()) p.pc.getTransceivers()[0]?.sender.replaceTrack(null).catch(() => {});
  }, []);

  const leave = useCallback(() => {
    attempt.current++;
    dropMic();
    for (const id of [...peers.current.keys()]) closePeer(id);
    if (chan.current && supabase) { chan.current.untrack().catch(() => {}); supabase.removeChannel(chan.current); }
    chan.current = null;
    ctx.current?.close().catch(() => {}); ctx.current = null;
    setPresent({}); setTalking(new Set()); setFailed(new Set()); setReacts({}); setNeedTap(false);
    metaRef.current = OFF; setMeta(OFF); setStatus("off");
  }, [closePeer, dropMic]);

  // who is here, and who speaks → connect to the people we should hear or be heard by, drop the rest
  const sync = useCallback(() => {
    const c = chan.current; if (!c) return;
    // the first list of who is here tells whether there is space for one more listener
    if (fresh.current) {
      fresh.current = false;
      if (Object.keys(c.presenceState()).filter((k) => k !== uid).length >= MAX_LIVE && !rule.current.speakers.has(uid)) { leave(); setStatus("full"); return; }
    }
    const st = c.presenceState() as Record<string, (VoiceMeta & { at: number })[]>;
    const next: Record<string, VoiceMeta> = {};
    for (const [id, metas] of Object.entries(st)) { const m = metas[metas.length - 1]; if (m) next[id] = { mic: !!m.mic, hand: !!m.hand }; }
    setPresent(next);
    for (const id of [...peers.current.keys()]) if (!next[id] || !linked(id)) closePeer(id);
    setFailed((f) => { const n = new Set([...f].filter((id) => next[id] && linked(id))); return n.size === f.size ? f : n; });
    for (const id of Object.keys(next)) {
      if (id === uid || peers.current.has(id) || !linked(id)) continue;
      if (uid < id) call(id);
      // they start this one; if they have not (they saw the change later than we did), ask them to
      else if (!asked.current.has(id)) { asked.current.add(id); window.setTimeout(() => { asked.current.delete(id); if (chan.current === c && !peers.current.has(id) && linked(id) && id in c.presenceState()) sig({ to: id, kind: "want" }); }, 3000); }
    }
  }, [uid, call, closePeer, leave]); // eslint-disable-line react-hooks/exhaustive-deps

  const showReact = useCallback((id: string, r: Reaction) => {
    const n = Date.now() + Math.random();
    setReacts((x) => ({ ...x, [id]: { r, n } }));
    window.setTimeout(() => setReacts((x) => { if (x[id]?.n !== n) return x; const y = { ...x }; delete y[id]; return y; }), 3200);
  }, []);

  /** come into the room: listening, or speaking with the mic still off. The mic is asked for only when you turn it on. */
  const join = useCallback(async () => {
    if (!supabase) return;
    if (!supported()) { setStatus("unsupported"); return; }
    if (chan.current) { supabase.removeChannel(chan.current); chan.current = null; }
    const mine = ++attempt.current, s = supabase;
    setStatus("joining"); setNotice("");
    try {
      if (!ctx.current) { const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; ctx.current = new AC(); }
      ctx.current.resume().catch(() => {});
      ice.current = await iceServers();
      await s.realtime.setAuth().catch(() => {});
      if (mine !== attempt.current) return;
      metaRef.current = OFF; setMeta(OFF);
      const c = s.channel(`voice:${roomId}`, { config: { private: true, broadcast: { self: false }, presence: { key: uid } } });
      chan.current = c; fresh.current = true;
      c.on("broadcast", { event: "sig" }, ({ payload }) => onSig(payload as Sig))
        .on("broadcast", { event: "react" }, ({ payload }) => {
          const p = payload as { from: string; r: Reaction };
          if (p && REACTIONS.includes(p.r) && rule.current.members.has(p.from) && mayPlay(rule.current, p.from)) showReact(p.from, p.r);
        })
        .on("broadcast", { event: "amen" }, ({ payload }) => amenTo.current?.(payload as AmenMsg))
        .on("broadcast", { event: "ctl" }, ({ payload }) => {
          const k = payload as Ctl;
          if (!k || k.from !== rule.current.host || k.from === uid || (k.to && k.to !== uid)) return;
          if (k.kind === "lower") { setMeta((x) => ({ ...x, hand: false })); setNotice("The host lowered your hand for now."); return; }
          if (!metaRef.current.mic) return;
          local.current?.getAudioTracks().forEach((t) => (t.enabled = false)); setMeta((x) => ({ ...x, mic: false }));
          setNotice("The host turned your microphone off. Unmute when it’s your turn.");
        })
        .on("presence", { event: "sync" }, sync)
        .subscribe((st) => {
          if (chan.current !== c) return;
          if (st === "SUBSCRIBED") {
            track(); setStatus("on");
          } else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") setStatus("error");
        });
    } catch { if (mine === attempt.current) setStatus("error"); }
  }, [roomId, uid, onSig, sync, showReact]); // eslint-disable-line react-hooks/exhaustive-deps

  /** mic on or off; the browser asks for the microphone the first time */
  const setMic = useCallback(async (v: boolean) => {
    const mine = attempt.current;
    if (v && !local.current) {
      if (!navigator.mediaDevices?.getUserMedia) { setNotice("This browser can’t use a microphone. Try Chrome or Safari."); return; }
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        // left the room, or was moved to listening, while the browser was asking
        if (mine !== attempt.current || !rule.current.speakers.has(uid) || rule.current.silenced.has(uid)) { s.getTracks().forEach((t) => t.stop()); return; }
        local.current = s;
        const c = ctx.current;
        if (c) { try { const src = c.createMediaStreamSource(s); const an = c.createAnalyser(); an.fftSize = 512; src.connect(an); localAn.current = an; } catch {} }
        for (const p of peers.current.values()) await p.pc.getTransceivers()[0]?.sender.replaceTrack(micTrack()).catch(() => {});
      } catch { setNotice("Your microphone is blocked. Allow it in your browser’s settings to talk."); return; }
    }
    local.current?.getAudioTracks().forEach((t) => (t.enabled = v));
    setMeta((x) => ({ ...x, mic: v && !!local.current }));
  }, [uid]);

  const setHand = useCallback((v: boolean) => setMeta((x) => ({ ...x, hand: v })), []);
  const hostSend = useCallback((kind: Ctl["kind"], to?: string) => { chan.current?.send({ type: "broadcast", event: "ctl", payload: { from: uid, kind, to } }); }, [uid]);
  const lastReact = useRef(0);
  const amenSend = useCallback((m: AmenMsg) => { chan.current?.send({ type: "broadcast", event: "amen", payload: m }); }, []);
  const amenListen = useCallback((f: (m: AmenMsg) => void) => { amenTo.current = f; }, []);
  const react = useCallback((r: Reaction) => {
    if (Date.now() - lastReact.current < 600 || !mayPlay(rule.current, uid)) return;
    lastReact.current = Date.now();
    chan.current?.send({ type: "broadcast", event: "react", payload: { from: uid, r } }); showReact(uid, r);
  }, [uid, showReact]);

  // tell the others whenever my state changes
  useEffect(() => { if (on) track(); }, [meta, on]); // eslint-disable-line react-hooks/exhaustive-deps

  // moved back to listening: the microphone is let go; brought up: the hand goes down
  useEffect(() => {
    if (!on) return;
    if (!canSpeak) { dropMic(); setMeta((x) => (x.mic ? { ...x, mic: false } : x)); }
    else setMeta((x) => (x.hand ? { ...x, hand: false } : x));
  }, [canSpeak, on, dropMic]);

  // the host's changes, and people joining or being removed, change whom I am connected to and hear
  useEffect(() => { if (on && !fresh.current) sync(); for (const [id, p] of peers.current) p.audio.muted = !hear(id); }, [rules, on, sync]); // eslint-disable-line react-hooks/exhaustive-deps

  // a browser may hold sound back until the first tap, and a call or a lock screen can pause it
  useEffect(() => {
    if (!on) return;
    const wake = () => { if (ctx.current?.state !== "running") ctx.current?.resume().catch(() => {}); for (const p of peers.current.values()) if (p.audio.paused && p.audio.srcObject) play(p.audio); setNeedTap(false); };
    const vis = () => { if (document.visibilityState === "visible") wake(); };
    window.addEventListener("pointerup", wake); document.addEventListener("visibilitychange", vis);
    return () => { window.removeEventListener("pointerup", wake); document.removeEventListener("visibilitychange", vis); };
  }, [on]);

  // who is talking: a quick look at each voice's level, a few times a second
  useEffect(() => {
    if (!on) return;
    const buf = new Uint8Array(512);
    const loud = (an?: AnalyserNode | null) => {
      if (!an) return false;
      an.getByteTimeDomainData(buf);
      let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
      return Math.sqrt(sum / buf.length) > 0.035;
    };
    const t = window.setInterval(() => {
      const n = new Set<string>();
      if (metaRef.current.mic && loud(localAn.current)) n.add(uid);
      for (const [id, p] of peers.current) if (!p.audio.muted && loud(p.an)) n.add(id);
      setTalking((old) => (old.size === n.size && [...n].every((x) => old.has(x)) ? old : n));
    }, 180);
    return () => window.clearInterval(t);
  }, [on, uid]);

  useEffect(() => () => leave(), [roomId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(""), 5000); return () => window.clearTimeout(t); }, [notice]);

  return { status, present: on ? { ...present, [uid]: meta } : present, talking, failed, meta, canSpeak, notice, needTap, reacts, join, leave, setMic, setHand, hostSend, react, amenSend, amenListen };
}
