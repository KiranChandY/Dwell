"use client";
/** The app's light: day or night, following the device unless someone chooses. It sets the colours (app/globals.css) and lights the lamps in the rooms. */
import { useEffect, useState } from "react";
import { KEY } from "./light-boot";

export type Light = "auto" | "day" | "night";
const saved = (): Light => { try { const v = localStorage.getItem(KEY); return v === "day" || v === "night" ? v : "auto"; } catch { return "auto"; } };
const dark = () => window.matchMedia("(prefers-color-scheme: dark)");
export const isNight = () => typeof document !== "undefined" && document.documentElement.dataset.light === "night";
function apply() {
  const l = saved(), now = l === "auto" ? (dark().matches ? "night" : "day") : l;
  document.documentElement.dataset.light = now;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", now === "night" ? "#10151F" : "#F3E0CF");
}
export function useLight() {
  const [light, set] = useState<Light>("auto");
  useEffect(() => { set(saved()); }, []);
  return { light, setLight: (l: Light) => { try { if (l === "auto") localStorage.removeItem(KEY); else localStorage.setItem(KEY, l); } catch { /* private mode */ } set(l); apply(); } };
}
/** keeps the light right while the app is open */
export function useLightSync() {
  useEffect(() => { apply(); const m = dark(); m.addEventListener("change", apply); return () => m.removeEventListener("change", apply); }, []);
}
