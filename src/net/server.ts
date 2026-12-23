import { createHash, randomInt } from "node:crypto";
import type { RoomAction } from "../engine/room";
export const pidOf = (secret: string) => createHash("sha256").update("paddle-up:" + secret).digest("hex").slice(0, 12);
const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const newCode = () => Array.from({ length: 5 }, () => ABC[randomInt(ABC.length)]).join("");
export const okCode = (c: string) => /^[A-HJ-KM-NP-Z2-9]{5}$/.test(c);
const buckets = new Map<string, { n: number; t: number }>();
/** A small per-person limit: `rate` a second with short bursts. */
export function allow(key: string, rate: number, burst: number) {
  const now = Date.now(); let b = buckets.get(key); if (!b) { if (buckets.size > 5000) buckets.clear(); b = { n: burst, t: now }; buckets.set(key, b); }
  b.n = Math.min(burst, b.n + (now - b.t) / 1000 * rate); b.t = now; if (b.n < 1) return false; b.n--; return true;
}
const KINDS = new Set(["join", "leave", "kick", "pick", "setup", "start", "chat", "react", "again", "handover", "bid", "pass", "rtm", "nom", "pause", "resume", "speed", "skipbreak", "passSet", "ready", "go", "nudge", "offer", "answer", "withdraw", "traded", "closeWindow", "xi", "season"]);
export function okAction(a: unknown): a is RoomAction {
  if (!a || typeof a !== "object") return false; const k = (a as { k?: unknown }).k; return typeof k === "string" && KINDS.has(k) && JSON.stringify(a).length < 1200;
}
export const okSecret = (s: unknown): s is string => typeof s === "string" && s.length >= 16 && s.length <= 80;
