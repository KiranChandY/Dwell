/**
 * Sends phone notifications (web push). Only the database calls this, with the shared secret it keeps in
 * Supabase Vault; the database checks the secret again here (dw_push_keys), so this app holds no secret.
 * On its first run it makes the VAPID key pair and stores it in Vault through the same check.
 * Phones that have gone (uninstalled, notifications off) are reported back and forgotten.
 */
import webpush from "web-push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL, KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const rpc = async (fn: string, args: Record<string, unknown>) => {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST", headers: { apikey: KEY!, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};

type Sub = { endpoint: string; p256dh: string; auth: string };
type Body = { init?: boolean; subs?: Sub[]; title?: string; body?: string; url?: string; tag?: string };

export async function POST(req: Request) {
  const secret = req.headers.get("x-push-secret");
  if (!URL_ || !KEY || !secret || secret.length < 32) return new Response("no", { status: 403 });
  let keys: { pub: string | null; priv: string | null };
  try { keys = (await rpc("dw_push_keys", { p_secret: secret }))[0]; } catch { return new Response("no", { status: 403 }); }
  if (!keys?.priv) {
    const k = webpush.generateVAPIDKeys();
    keys = (await rpc("dw_push_keys", { p_secret: secret, p_pub: k.publicKey, p_priv: k.privateKey }))[0];
  }
  const b = (await req.json().catch(() => ({}))) as Body;
  if (b.init || !b.subs?.length) return Response.json({ ok: true, ready: !!keys?.pub });

  webpush.setVapidDetails(process.env.SITE_URL || "https://dwell-together.vercel.app", keys.pub!, keys.priv!);
  const payload = JSON.stringify({ title: String(b.title ?? "Dwell").slice(0, 80), body: String(b.body ?? "").slice(0, 200), url: String(b.url ?? "/").slice(0, 200), tag: String(b.tag ?? "dwell").slice(0, 40) });
  const gone: string[] = [];
  let sent = 0;
  await Promise.all(b.subs.slice(0, 1000).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 12, urgency: "normal" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) gone.push(s.endpoint);
    }
  }));
  if (gone.length) await rpc("dw_push_gone", { p_secret: secret, p_endpoints: gone }).catch(() => {});
  return Response.json({ sent, gone: gone.length });
}
