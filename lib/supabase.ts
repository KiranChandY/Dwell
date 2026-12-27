"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
/**
 * Supabase's own sign-in email links back here with the session (or an error) after the #. The client below only
 * accepts PKCE links and would refuse it, so take it out of the address first; account.ts signs in with it.
 */
export type LinkResult = { access_token: string; refresh_token: string } | { error: true } | null;
function takeLink(): LinkResult {
  if (typeof window === "undefined") return null;
  const h = new URLSearchParams(location.hash.slice(1));
  const access_token = h.get("access_token"), refresh_token = h.get("refresh_token");
  const failed = !!h.get("error_description");
  if (!failed && !(access_token && refresh_token)) return null;
  history.replaceState(null, "", location.pathname + location.search);
  return failed ? { error: true } : { access_token: access_token!, refresh_token: refresh_token! };
}
export const linkResult: LinkResult = takeLink();

/** One client for the account and the rooms. The session is kept on this device. */
export const supabase: SupabaseClient | null = url && key
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce", storageKey: "dw-auth" } })
  : null;
