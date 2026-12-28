"use client";
/**
 * Phone notifications (web push): when a room is about to start, or its host starts it.
 * The database decides who gets them (supabase/migrations) and sends them through /api/push.
 * On iPhone and iPad, web notifications work only in the app added to the Home Screen (iOS 16.4 and later).
 */
import { supabase } from "./supabase";

export type PushState = "unsupported" | "needs-install" | "blocked" | "off" | "on";

const db = () => { if (!supabase) throw new Error("This is not available right now."); return supabase; };
const must = <T,>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };
export function whyN(e: unknown): string {
  const m = (e as { message?: string })?.message || "";
  return /sign in|time|day|zone|wait|notification|phone|blocked|set up/i.test(m) ? m : "Something went wrong. Please try again.";
}

const ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
/** on an iPhone or iPad, in the browser rather than the Home Screen app */
export const needsHomeScreen = () => ios() && !standalone();
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function registration() {
  const r = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
  await navigator.serviceWorker.ready;
  return r;
}

export async function pushState(): Promise<PushState> {
  if (typeof window === "undefined") return "unsupported";
  if (ios() && !standalone()) return "needs-install";
  if (!supported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  try {
    const r = await navigator.serviceWorker.getRegistration();
    const s = await r?.pushManager.getSubscription();
    return s && Notification.permission === "granted" ? "on" : "off";
  } catch { return "off"; }
}

const toBytes = (b64: string) => {
  const s = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(s), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
};

/** asks the phone for permission, then registers it for notifications */
export async function turnOn(): Promise<PushState> {
  const key = must(await db().rpc("dw_push_public_key")) as string | null;
  if (!key) throw new Error("Notifications are still being set up. Please try again in a few minutes.");
  const p = await Notification.requestPermission();
  if (p !== "granted") return p === "denied" ? "blocked" : "off";
  const r = await registration();
  let s = await r.pushManager.getSubscription();
  if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
  const j = s.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  must(await db().rpc("dw_save_push", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }));
  return "on";
}
export async function turnOff(): Promise<PushState> {
  const r = await navigator.serviceWorker.getRegistration();
  const s = await r?.pushManager.getSubscription();
  if (s) { await db().rpc("dw_drop_push", { p_endpoint: s.endpoint }); await s.unsubscribe().catch(() => {}); }
  return "off";
}
export async function sendTest() { return must(await db().rpc("dw_push_test")) as number; }

