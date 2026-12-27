"use client";
/** Sign in with a 6-digit code sent by email (the email also has a one-tap link), or with Google. */
import { useEffect, useState } from "react";
import { Check, EnvelopeSimple, GoogleLogo } from "./icons";
import { sendCode, verifyCode, signInWithGoogle } from "@/lib/account";

const GOOGLE = process.env.NEXT_PUBLIC_AUTH_GOOGLE === "1";

export function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"ask" | "code">("ask");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    const on = (e: Event) => setErr((e as CustomEvent).detail);
    window.addEventListener("dw-signin-error", on);
    return () => window.removeEventListener("dw-signin-error", on);
  }, []);
  const send = async () => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { setErr("Enter your email address."); return; }
    setBusy(true); setErr("");
    try { await sendCode(email); setStep("code"); setCode(""); } catch (e) { setErr(e instanceof Error ? e.message : "Could not send the code."); }
    setBusy(false);
  };
  const verify = async () => {
    setBusy(true); setErr("");
    try { await verifyCode(email, code); } catch (e) { setErr(e instanceof Error ? e.message : "Could not sign in."); }
    setBusy(false);
  };
  return (
    <div className="pf-signin">
      {step === "ask" ? (
        <form onSubmit={(e) => { e.preventDefault(); send(); }}>
          <label className="pf-field"><span>Email</span>
            <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          <button className="pf-send" type="submit" disabled={busy}><EnvelopeSimple size={16} /> {busy ? "Sending…" : "Email me a code"}</button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); verify(); }}>
          <p className="pf-empty">We sent an email to <b>{email.trim()}</b>. Tap the link in it to sign in, or enter the 6-digit code here if it has one.</p>
          <label className="pf-field"><span>Code</span>
            <input className="pf-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="123456" autoFocus /></label>
          <button className="pf-send" type="submit" disabled={busy || code.length < 6}><Check size={16} /> {busy ? "Checking…" : "Sign in"}</button>
          <div className="pf-links">
            <button type="button" onClick={send} disabled={busy}>Send a new code</button>
            <button type="button" onClick={() => { setStep("ask"); setErr(""); }}>Use another email</button>
          </div>
        </form>
      )}
      {err && <p className="pf-err" role="alert">{err}</p>}
      {GOOGLE && step === "ask" && (
        <>
          <div className="pf-or"><span>or</span></div>
          <button className="pf-google" onClick={() => signInWithGoogle().catch((e) => setErr(e.message))}><GoogleLogo size={18} /> Continue with Google</button>
        </>
      )}
      <p className="pf-empty">New here? The same code creates your account. No password needed. Your email is used only to sign you in.</p>
    </div>
  );
}
