/**
 * Pictures of a person's character for the profile, people lists, chat and reminders. These are the same
 * frames people walk around rooms with (./avatar), scaled up with hard pixel edges, so a person looks like
 * themselves everywhere.
 */
import { frame, FW, FH, RES, HEAD_CROP as CROP, type Look, type Act } from "./avatar";

export type Pose = "stand" | "wave" | "pray" | "read";
export type Expr = "smile" | "joy" | "peace" | "wow" | "wink" | "calm" | "blink";
export const PW = FW, PH = FH;
export const HEAD_CROP = CROP;

const ACT: Record<Pose, Act> = { stand: "idle", wave: "wave", pray: "pray", read: "read" };

export function portrait(l: Look, scale: number, { pose = "stand", expr = "smile", crop, shadow = true }: { pose?: Pose; expr?: Expr; crop?: [number, number, number, number]; shadow?: boolean } = {}) {
  // closed eyes are the idle animation's blink frame
  const f = pose === "stand" && (expr === "peace" || expr === "blink") ? 3 : pose === "wave" ? 1 : 0;
  const src = frame(l, 0, ACT[pose], f);
  const [x0, y0, w, h] = crop ?? [0, 0, FW, FH];
  const cv = document.createElement("canvas"); cv.width = w * scale; cv.height = h * scale;
  const x = cv.getContext("2d")!; x.imageSmoothingEnabled = false;
  if (shadow && !crop) { x.fillStyle = "rgba(0,0,0,.16)"; x.beginPath(); x.ellipse(cv.width / 2, (FH - 2) * scale, 9 * scale, 1.6 * scale, 0, 0, Math.PI * 2); x.fill(); }
  x.drawImage(src, x0 * RES, y0 * RES, w * RES, h * RES, 0, 0, w * scale, h * scale);
  return cv;
}

const URLS = new Map<string, string>();
/** the head and shoulders, as an image URL */
export function faceURL(l: Look, size = 96, expr: Expr = "smile") {
  const key = JSON.stringify(l) + size + expr;
  const hit = URLS.get(key); if (hit) return hit;
  const url = portrait(l, Math.max(1, Math.ceil(size / CROP[2])), { expr, crop: CROP }).toDataURL();
  URLS.set(key, url);
  return url;
}
/** the whole figure in a pose, as an image URL */
export function poseURL(l: Look, pose: Pose, expr: Expr = "smile", scale = 3) {
  const key = JSON.stringify(l) + pose + expr + scale;
  const hit = URLS.get(key); if (hit) return hit;
  const url = portrait(l, scale, { pose, expr, shadow: false }).toDataURL();
  URLS.set(key, url);
  return url;
}
