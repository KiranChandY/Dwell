"use client";
/**
 * Voice in a room: audio only, people talking to each other directly (peer to peer, WebRTC).
 * The members-only live channel "voice:<room>" says who is in voice (mic on or off, listening only, hand
 * raised) and carries the connection setup. Nothing is recorded and no audio passes through our servers
 * (a relay passes it on, unrecorded, only when a network blocks direct calls and a relay is set up).
 * Small groups: up to MAX people in voice at once, since everyone connects to everyone.
 * Voice has groups: "all" is the room's voice; any other group is a nearby talk, two or three people who met in
 * the room and both agreed to talk. You connect only to the people in your own group.
 *
 * Safety on the listener's side: you never hear someone you blocked, or someone the host has muted.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export const MAX_VOICE = 8;
export type VoiceMeta = { mic: boolean; listen: boolean; hand: boolean; group: string };
const CAP = 16; // everyone on the voice channel, in every group
export type VoiceStatus = "off" | "joining" | "on" | "full" | "denied" | "unsupported" | "error";
type Sig = { from: string; to: string; kind: "offer" | "answer" | "cand"; sdp?: string; cand?: RTCIceCandidateInit };
type Ctl = { from: string; kind: "muteall" | "lowerhands" };
type Peer = { pc: RTCPeerConnection; audio: HTMLAudioElement; queue: RTCIceCandidateInit[]; tries: number; timer: number; src?: MediaStreamAudioSourceNode; an?: AnalyserNode };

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

export function voiceSupported() {
  return typeof window !== "undefined" && "RTCPeerConnection" in window && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * @param silenced people whose audio is never played here (blocked by me, or muted by the host)
 * @param hostId the room's host, the only one whose "mute everyone" and "lower hands" are followed
 * @param forceListen I have been muted by the host: listening only
 */
export function useVoice(roomId: string, uid: string, hostId: string | null, silenced: Set<string>, forceListen: boolean) {
  const [status, setStatus] = useState<VoiceStatus>("off");
  const [all, setAll] = useState<Record<string, VoiceMeta>>({});            // everyone on the voice channel, me included
  const [talking, setTalking] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState<Set<string>>(new Set());          // people we could not connect to
  const [notice, setNotice] = useState("");
  const [meta, setMeta] = useState<VoiceMeta>({ mic: false, listen: true, hand: false, group: "all" });

  const chan = useRef<RealtimeChannel | null>(null);
  const peers = useRef(new Map<string, Peer>());
  const local = useRef<MediaStream | null>(null);
  const ice = useRef<RTCIceServer[]>(FALLBACK_ICE);
  const ctx = useRef<AudioContext | null>(null);
  const localAn = useRef<AnalyserNode | null>(null);
  const metaRef = useRef(meta); metaRef.current = meta;
  const silencedRef = useRef(silenced); silencedRef.current = silenced;
  const hostRef = useRef(hostId); hostRef.current = hostId;
  const on = status === "on";

  const track = () => chan.current?.track({ ...metaRef.current, at: Date.now() });
  const sig = (s: Omit<Sig, "from">) => chan.current?.send({ type: "broadcast", event: "sig", payload: { ...s, from: uid } });
  const micTrack = () => local.current?.getAudioTracks()[0] ?? null;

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
    audio.autoplay = true; audio.setAttribute("playsinline", ""); audio.muted = silencedRef.current.has(id);
    document.body.appendChild(audio);
    const p: Peer = { pc, audio, queue: [], tries, timer: 0 };
    pc.onicecandidate = (e) => { if (e.candidate) sig({ to: id, kind: "cand", cand: e.candidate.toJSON() }); };
    pc.ontrack = (e) => {
      const st = e.streams[0] ?? new MediaStream([e.track]);
      audio.srcObject = st; audio.play().catch(() => {});
      const c = ctx.current;
      if (c) { try { p.src = c.createMediaStreamSource(st); p.an = c.createAnalyser(); p.an.fftSize = 512; p.src.connect(p.an); } catch {} }
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === "connected") { window.clearTimeout(p.timer); setFailed((f) => { if (!f.has(id)) return f; const n = new Set(f); n.delete(id); return n; }); }
      if (s === "failed") retry(id, p.tries);
    };
    peers.current.set(id, p);
    return p;
  }, [closePeer]); // eslint-disable-line react-hooks/exhaustive-deps

  // the person with the smaller id starts each connection; the other answers
  const call = useCallback(async (id: string, tries = 0) => {
    const p = makePeer(id, tries);
    const tr = p.pc.addTransceiver("audio", { direction: "sendrecv" });
    await tr.sender.replaceTrack(micTrack());
    const offer = await p.pc.createOffer();
    await p.pc.setLocalDescription(offer);
    sig({ to: id, kind: "offer", sdp: offer.sdp });
    p.timer = window.setTimeout(() => { if (p.pc.connectionState !== "connected") retry(id, tries); }, 15000);
  }, [makePeer]); // eslint-disable-line react-hooks/exhaustive-deps

  function retry(id: string, tries: number) {
    if (uid > id) return;                       // the other side starts again
    if (tries >= 2) { setFailed((f) => new Set(f).add(id)); return; }
    window.setTimeout(() => { if (peers.current.has(id)) call(id, tries + 1); }, 1500);
  }

  const onSig = useCallback(async (s: Sig) => {
    if (!s || s.to !== uid || s.from === uid) return;
    try {
      if (s.kind === "offer") {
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
  }, [uid, makePeer]); // eslint-disable-line react-hooks/exhaustive-deps

  // who is in voice → connect to new people, drop people who left
  const sync = useCallback(() => {
    const c = chan.current; if (!c) return;
    const st = c.presenceState() as Record<string, (VoiceMeta & { at: number })[]>;
    const next: Record<string, VoiceMeta> = {};
    for (const [id, metas] of Object.entries(st)) { const m = metas[metas.length - 1]; if (m) next[id] = { mic: !!m.mic, listen: !!m.listen, hand: !!m.hand, group: typeof m.group === "string" ? m.group : "all" }; }
    if (next[uid]) next[uid] = { ...metaRef.current };
    setAll(next);
    const g = metaRef.current.group, mine = (id: string) => next[id]?.group === g;
    for (const id of [...peers.current.keys()]) if (!mine(id)) closePeer(id);
    for (const id of Object.keys(next)) if (id !== uid && mine(id) && !peers.current.has(id) && uid < id) call(id);
  }, [uid, call, closePeer]);

  const leave = useCallback(() => {
    for (const id of [...peers.current.keys()]) closePeer(id);
    local.current?.getTracks().forEach((t) => t.stop()); local.current = null;
    try { localAn.current?.disconnect(); } catch {} localAn.current = null;
    if (chan.current && supabase) { chan.current.untrack().catch(() => {}); supabase.removeChannel(chan.current); }
    chan.current = null;
    ctx.current?.close().catch(() => {}); ctx.current = null;
    setAll({}); setTalking(new Set()); setFailed(new Set());
    setMeta({ mic: false, listen: true, hand: false, group: "all" }); metaRef.current = { mic: false, listen: true, hand: false, group: "all" };
    setStatus((s) => (s === "denied" || s === "full" || s === "unsupported" ? s : "off"));
  }, [closePeer]);

  const getMic = async () => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    local.current = s;
    const c = ctx.current;
    if (c) { try { const src = c.createMediaStreamSource(s); const an = c.createAnalyser(); an.fftSize = 512; src.connect(an); localAn.current = an; } catch {} }
    for (const p of peers.current.values()) { const tr = p.pc.getTransceivers()[0]; if (tr) await tr.sender.replaceTrack(micTrack()).catch(() => {}); }
  };

  /** join voice, with the mic on or listening only */
  const join = useCallback(async (listenOnly: boolean, group = "all") => {
    if (!supabase) return;
    if (!voiceSupported()) { setStatus("unsupported"); return; }
    setStatus("joining"); setNotice("");
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx.current = new AC(); ctx.current.resume().catch(() => {});
      const speak = !listenOnly && !forceListen;
      if (speak) {
        try { await getMic(); } catch { setStatus("denied"); ctx.current?.close().catch(() => {}); ctx.current = null; return; }
      }
      ice.current = await iceServers();
      await supabase.realtime.setAuth().catch(() => {});
      const m: VoiceMeta = { mic: speak, listen: !speak, hand: false, group };
      setMeta(m); metaRef.current = m;
      const s = supabase;
      await new Promise<void>((resolve) => {
        const open = (priv: boolean) => {
          const c = s.channel(`voice:${roomId}`, { config: { private: priv, broadcast: { self: false }, presence: { key: uid } } });
          c.on("broadcast", { event: "sig" }, ({ payload }) => onSig(payload as Sig))
            .on("broadcast", { event: "ctl" }, ({ payload }) => {
              const k = payload as Ctl;
              if (!k || k.from !== hostRef.current || k.from === uid || metaRef.current.group !== "all") return;
              if (k.kind === "muteall") { local.current?.getAudioTracks().forEach((t) => (t.enabled = false)); setMeta((x) => ({ ...x, mic: false })); setNotice("The host muted everyone. Unmute when it’s your turn."); }
              if (k.kind === "lowerhands") setMeta((x) => ({ ...x, hand: false }));
            })
            .on("presence", { event: "sync" }, sync)
            .subscribe((st) => {
              if (st === "SUBSCRIBED") {
                const n = Object.keys(c.presenceState()).filter((k) => k !== uid).length;
                if (n >= (group === "all" ? MAX_VOICE : CAP)) { setStatus("full"); s.removeChannel(c); chan.current = null; local.current?.getTracks().forEach((t) => t.stop()); local.current = null; resolve(); return; }
                c.track({ ...metaRef.current, at: Date.now() }); setStatus("on"); resolve();
              } else if (st === "CHANNEL_ERROR" && priv) { s.removeChannel(c); open(false); }
              else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") { setStatus("error"); resolve(); }
            });
          chan.current = c;
        };
        open(true);
      });
    } catch { setStatus("error"); }
  }, [roomId, uid, forceListen, onSig, sync]); // eslint-disable-line react-hooks/exhaustive-deps

  /** mic on or off (getting the mic first if I was listening only) */
  const setMic = useCallback(async (v: boolean) => {
    if (v && forceListen) return;
    if (v && !local.current) { try { await getMic(); } catch { setNotice("Your microphone is blocked. Allow it in your browser’s settings to talk."); return; } }
    local.current?.getAudioTracks().forEach((t) => (t.enabled = v));
    setMeta((x) => ({ ...x, mic: v, listen: !local.current }));
  }, [forceListen]); // eslint-disable-line react-hooks/exhaustive-deps

  const setHand = useCallback((v: boolean) => setMeta((x) => ({ ...x, hand: v })), []);
  /** move to another group (the room's voice, or a nearby talk) without leaving voice */
  const setGroup = useCallback((g: string) => {
    const m = { ...metaRef.current, group: g, hand: false };
    metaRef.current = m; setMeta(m); track(); sync();
  }, [sync]); // eslint-disable-line react-hooks/exhaustive-deps
  const hostSend = useCallback((kind: Ctl["kind"]) => {
    chan.current?.send({ type: "broadcast", event: "ctl", payload: { from: uid, kind } });
    setNotice(kind === "muteall" ? "Everyone is muted. They can unmute when it’s their turn." : "All hands are lowered.");
  }, [uid]);

  // tell the others whenever my state changes
  useEffect(() => { if (on) track(); }, [meta, on]); // eslint-disable-line react-hooks/exhaustive-deps

  // muted by the host while talking: back to listening
  useEffect(() => { if (forceListen && on && metaRef.current.mic) { local.current?.getAudioTracks().forEach((t) => (t.enabled = false)); setMeta((x) => ({ ...x, mic: false })); } }, [forceListen, on]);

  // never play people I blocked or the host muted
  useEffect(() => { for (const [id, p] of peers.current) p.audio.muted = silenced.has(id); }, [silenced, all]);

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
      for (const [id, p] of peers.current) if (!silencedRef.current.has(id) && loud(p.an)) n.add(id);
      setTalking((old) => (old.size === n.size && [...n].every((x) => old.has(x)) ? old : n));
    }, 180);
    return () => window.clearInterval(t);
  }, [on, uid]);

  // leave when the room closes
  useEffect(() => () => leave(), [roomId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(""), 5000); return () => window.clearTimeout(t); }, [notice]);

  // the people in my group: the ones I can hear and who hear me
  const present: Record<string, VoiceMeta> = {};
  for (const [id, m] of Object.entries(all)) if (m.group === meta.group || id === uid) present[id] = id === uid ? meta : m;
  return { status, present, all, talking, failed, meta, notice, join, leave, setMic, setHand, setGroup, hostSend, setStatus };
}
