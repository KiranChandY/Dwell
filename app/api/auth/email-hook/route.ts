import { createHmac, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Supabase "Send Email" hook: Supabase hands us each sign-in email to send, so it comes from
 * Dwell (through Resend) with the 6-digit code large, and a button that signs in on the app itself.
 * Supabase → Authentication → Hooks → Send Email → HTTPS: https://<domain>/api/auth/email-hook
 */
const SITE = process.env.SITE_URL || "https://dwell-together.vercel.app";

/** Standard Webhooks signature check (what Supabase hooks use). */
function verified(body: string, h: Headers) {
  const secret = (process.env.SEND_EMAIL_HOOK_SECRET ?? "").replace(/^v1,whsec_/, "");
  const id = h.get("webhook-id"), ts = h.get("webhook-timestamp"), sigs = h.get("webhook-signature");
  if (!secret || !id || !ts || !sigs) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const want = Buffer.from(createHmac("sha256", Buffer.from(secret, "base64")).update(`${id}.${ts}.${body}`).digest("base64"));
  return sigs.split(" ").some((s) => {
    const got = Buffer.from(s.replace(/^v1,/, ""));
    return got.length === want.length && timingSafeEqual(got, want);
  });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function email(code: string, link: string, isNew: boolean) {
  const title = isNew ? "Welcome to Dwell" : "Sign in to Dwell";
  const text = `${title}\n\nYour code: ${code}\n\nEnter it in the app, or open this link on the device you are signing in on:\n${link}\n\nThe code works for 1 hour. If you did not ask for this, you can ignore this email.`;
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border-radius:16px;padding:32px 24px">
<tr><td style="font-size:14px;font-weight:600;color:#13897A;padding-bottom:16px">Dwell</td></tr>
<tr><td style="font-size:22px;line-height:30px;font-weight:600;padding-bottom:8px">${esc(title)}</td></tr>
<tr><td style="font-size:15px;line-height:22px;color:#444;padding-bottom:24px">Enter this code in the app:</td></tr>
<tr><td align="center" style="font-size:36px;line-height:44px;font-weight:600;letter-spacing:10px;background:#f4f4f4;border-radius:12px;padding:16px 8px">${esc(code)}</td></tr>
<tr><td style="font-size:15px;line-height:22px;color:#444;padding:24px 0 16px">Or sign in with one tap on this device:</td></tr>
<tr><td align="center"><a href="${esc(link)}" style="display:inline-block;background:#13897A;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 24px;border-radius:9999px">Sign in to Dwell</a></td></tr>
<tr><td style="font-size:12px;line-height:18px;color:#888;padding-top:24px">The code works for 1 hour. If you did not ask for this, you can ignore this email.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: `${code} is your Dwell code`, html, text };
}

export async function POST(req: Request) {
  const body = await req.text();
  if (!verified(body, req.headers)) return Response.json({ error: { http_code: 401, message: "bad signature" } }, { status: 401 });
  const { user, email_data: d } = JSON.parse(body) as {
    user: { email: string };
    email_data: { token: string; token_hash: string; email_action_type: string; redirect_to?: string };
  };
  // only sign-in emails are sent; the app uses no passwords, invites or email changes
  if (!["signup", "magiclink", "email"].includes(d.email_action_type) || !d.token) return Response.json({});

  const link = `${SITE}/?token_hash=${encodeURIComponent(d.token_hash)}&type=${encodeURIComponent(d.email_action_type)}`;
  const m = email(d.token, link, d.email_action_type === "signup");
  const r = await fetch("https://api.resend.com/emails", {
    signal: AbortSignal.timeout(8000),
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY ?? ""}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || "Dwell <onboarding@resend.dev>", to: [user.email], subject: m.subject, html: m.html, text: m.text }),
  }).catch((e) => { console.error("email hook:", e instanceof Error ? e.message : e); return null; });
  if (!r || !r.ok) {
    if (r) console.error("email hook: resend", r.status, (await r.text()).slice(0, 200));
    return Response.json({ error: { http_code: 502, message: "The email could not be sent. Try again." } }, { status: 502 });
  }
  return Response.json({});
}
