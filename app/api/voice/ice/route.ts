/**
 * Connection settings for voice in rooms. People talk to each other directly; these servers help their
 * phones find each other. Free public STUN servers always; a relay (TURN) as well when the app has a
 * Cloudflare TURN key (CF_TURN_KEY_ID and CF_TURN_KEY_API_TOKEN), for networks that block direct calls.
 * Only signed-in people get relay credentials, and they last 4 hours.
 */
import { userFrom } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STUN = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];

export async function GET(req: Request) {
  const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  if (!(await userFrom(req))) return json({ error: "Sign in first." }, 401);
  const id = process.env.CF_TURN_KEY_ID, token = process.env.CF_TURN_KEY_API_TOKEN;
  if (!id || !token) return json({ iceServers: STUN, relay: false });
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, {
      method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ ttl: 14400 }), cache: "no-store",
    });
    if (!r.ok) throw new Error(String(r.status));
    const d = await r.json();
    const relay = Array.isArray(d.iceServers) ? d.iceServers : d.iceServers ? [d.iceServers] : [];
    return json({ iceServers: [...STUN, ...relay], relay: relay.length > 0 });
  } catch {
    return json({ iceServers: STUN, relay: false });
  }
}
