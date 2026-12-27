"use client";
/**
 * Your account: sign in with an emailed code (or the link in the same email) or Google, or as a guest, and sign out.
 * Without Supabase configured, everything reports signed out.
 */
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, linkResult } from "./supabase";

export type Account = { ready: boolean; session: Session | null; email: string | null; guest: boolean };

const OUT: Account = { ready: false, session: null, email: null, guest: false };
let current: Account = OUT;
const subs = new Set<(a: Account) => void>();
function set(a: Account) { current = a; subs.forEach((f) => f(a)); }
function load(session: Session | null) {
  set(session ? { ready: true, session, email: session.user.email || null, guest: !!session.user.is_anonymous } : { ...OUT, ready: true });
}

// said a moment later, once the sign-in form is showing
const linkFailed = () => window.setTimeout(() => window.dispatchEvent(new CustomEvent("dw-signin-error", { detail: "That sign-in link has expired or was already used. Ask for a new email." })), 800);

let started = false;
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (!supabase) { set({ ...OUT, ready: true }); return; }
  // the link in a sign-in email opens the app with ?token_hash=…&type=…: sign in right here, in any browser
  const q = new URLSearchParams(location.search);
  const th = q.get("token_hash"), ty = q.get("type");
  if (th && ty) {
    history.replaceState(null, "", location.pathname + location.hash);
    supabase.auth.verifyOtp({ token_hash: th, type: (ty === "signup" || ty === "magiclink" ? ty : "email") as "email" })
      .then(({ error }) => {
        if (error) linkFailed();
      });
  }
  // the link in Supabase's own email comes back with the session itself (see supabase.ts)
  else if (linkResult) {
    // the router puts the address it started with back, so clear the session from it again
    window.setTimeout(() => { if (/access_token=|error_description=/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search); }, 0);
    if ("error" in linkResult) linkFailed();
    else supabase.auth.setSession(linkResult).then(({ error }) => { if (error) linkFailed(); });
  }
  supabase.auth.getSession().then(({ data }) => load(data.session));
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") load(session);
    else if (session) set({ ...current, session });
  });
}

export function useAccount(): Account {
  const [a, setA] = useState<Account>(current);
  useEffect(() => { start(); subs.add(setA); setA(current); return () => { subs.delete(setA); }; }, []);
  return a;
}
export function getAccount() { start(); return current; }

/** The access token to send to our own API routes (null when signed out). */
export async function accessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

const back = () => `${location.origin}/`;

/**
 * Send a sign-in code by email. Sent straight to Supabase without a PKCE challenge, so
 * the code (and the email's link, which opens the app with a token) works in any browser or device.
 */
async function requestCode(to: { email: string }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Sign-in is not set up yet.");
  const r = await fetch(`${url}/auth/v1/otp`, {
    method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ ...to, create_user: true }),
  });
  if (r.ok) return;
  const j = await r.json().catch(() => ({}));
  const msg: string = j.msg || j.message || j.error_description || "";
  if (r.status === 429 || /rate limit|security purposes/i.test(msg)) throw new Error("Too many codes just now. Wait a minute and try again.");
  if (r.status >= 500 || /sending .*(email|sms)|magic link/i.test(msg)) throw new Error("We could not send the code just now. Please try again in a few minutes.");
  throw new Error(msg || "The code could not be sent. Try again.");
}
export const sendCode = (email: string) => requestCode({ email: email.trim().toLowerCase() });

const codeError = (m: string) => new Error(/expired|invalid|not found/i.test(m) ? "That code is wrong or has expired. Ask for a new one." : m);
export async function verifyCode(email: string, code: string) {
  if (!supabase) throw new Error("Sign-in is not set up yet.");
  const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.replace(/\s/g, ""), type: "email" });
  if (error) throw codeError(error.message);
}
export async function signInWithGoogle() {
  if (!supabase) throw new Error("Sign-in is not set up yet.");
  const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } });
  if (error) throw new Error(error.message);
}
/** A guest: a real but nameless account that lives only on this device. Signing out loses it for good. */
export async function signInAsGuest() {
  if (!supabase) throw new Error("Sign-in is not set up yet.");
  const { error } = await supabase.auth.signInAnonymously();
  if (!error) return;
  if (error.status === 429) throw new Error("Too many guests just now. Try again in a little while.");
  throw new Error("Guest sign-in isn’t available just now. Please try again, or use your email.");
}
export async function signOut() { await supabase?.auth.signOut(); }

