"use client";
import type { Action, Code, GameConfig, GameState, SeasonData } from "@/engine/types";
import { advance, apply, createGame, ENGINE, FAST } from "@/engine/engine";
import { advanceRoom, emptyRoom, reduce, teamOf, type Entry, type RoomAction, type RoomState } from "@/engine/room";
import { loadSeason, peekSeason } from "./data";

export const store = { get(k: string) { try { return localStorage.getItem(k); } catch { return null; } }, set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }, del(k: string) { try { localStorage.removeItem(k); } catch { /* private mode */ } } };
export interface Table {
  readonly mode: "solo" | "room"; data: SeasonData | null; game: GameState | null; me: Code | null; isHost: boolean; room: RoomState | null; pid: string; code: string;
  link: "live" | "joining" | "lost" | "missing" | "off" | "kicked"; version: number;
  now(): number; act(a: Action | RoomAction): void; subscribe(f: () => void): () => void; stop(): void;
}
abstract class Base {
  version = 0; data: SeasonData | null = null; private subs = new Set<() => void>(); private sig = ""; protected raf: ReturnType<typeof setInterval> | 0 = 0;
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  protected bump() { this.version++; for (const f of this.subs) f(); }
  protected check(s: GameState | null, extra = "") { const l = s?.lot; const k = s ? `${s.evId}|${s.phase}|${s.paused}|${s.speed}|${l?.id}|${l?.call}|${l?.ask}|${l?.passed.length}|${s.rtm?.stage}|${s.qi}|${s.nomDone.length}|${JSON.stringify(s.noms).length}|${s.post?.v ?? 0}|${extra}` : "none" + extra; if (k !== this.sig) { this.sig = k; this.bump(); } }
}
/* ---------- Solo: everything runs in this browser and is saved after each action. ---------- */
export interface SoloSave { cfg: GameConfig; me: Code; log: { ts: number; a: Action }[]; t: number }
const SAVE = "paddle-up:solo";
export const loadSolo = (): SoloSave | null => { try { return JSON.parse(store.get(SAVE) || "null"); } catch { return null; } };
export const clearSolo = () => store.del(SAVE);
export class SoloTable extends Base implements Table {
  readonly mode = "solo" as const; game: GameState | null = null; isHost = true; room = null; pid = "solo"; code = ""; link = "live" as const; me: Code; private log: SoloSave["log"] = []; private vt = 0; private last = 0; private cfg: GameConfig; private saved = 0; private dead = false; private hunt: Set<string> | null = null;
  /** A new game waits on the squad review: the clock does not start until you enter the hall. */
  reviewing: boolean;
  constructor(cfg: GameConfig, me: Code, resume?: SoloSave) { super(); this.cfg = cfg; this.me = me; this.reviewing = !resume; void this.boot(resume); }
  /** Leaves the squad review and starts the auction clock. */
  enter() { if (!this.reviewing) return; this.reviewing = false; this.last = performance.now(); const u = new URL(location.href); u.searchParams.set("g", String(this.cfg.seed)); history.replaceState(null, "", u); this.save(); this.bump(); }
  get setup() { return this.cfg; }
  private async boot(resume?: SoloSave) {
    const d = await loadSeason(this.cfg.season); if (this.dead) return; this.data = d; this.game = createGame(d, structuredClone(this.cfg), 0);
    if (resume) { for (const e of resume.log) apply(d, this.game, e.a, e.ts); advance(d, this.game, resume.t); this.log = resume.log; this.vt = resume.t; if (!this.game.paused && this.game.phase !== "done") { this.push({ k: "pause" }); } }
    this.last = performance.now(); this.raf = setInterval(this.tick, 33); this.bump();
  }
  private tick = () => {
    const n = performance.now(); const gap = n - this.last; this.last = n; if (document.hidden || !this.game || !this.data || this.reviewing) return; // a hidden tab stops the clock
    const to = this.vt + Math.min(gap, 250);
    if (this.hunt) { // a whole sale can fit inside one tick at this speed, so look after every millisecond
      while (this.hunt && this.vt < to) { this.vt = Math.min(to, Math.floor(this.vt) + 1); advance(this.data, this.game, Math.floor(this.vt)); if (this.game.phase === "lot" && this.game.lot && this.hunt.has(this.game.lot.id)) { this.hunt = null; this.push({ k: "speed", v: 1 }); } else if (this.game.phase === "done") this.hunt = null; }
    } else { this.vt = to; advance(this.data, this.game, Math.floor(this.vt)); } this.check(this.game); if (n - this.saved > 4000) { this.saved = n; this.save(); }
  };
  private save() { if (this.reviewing || (this.game?.phase === "done" && this.log.length === 0)) return; store.set(SAVE, JSON.stringify({ cfg: this.cfg, me: this.me, log: this.log, t: Math.floor(this.vt) } satisfies SoloSave)); }
  now() { return Math.floor(this.vt + Math.min(250, Math.max(0, performance.now() - this.last))); }
  private push(a: Action) { if (!this.game || !this.data) return; const ts = Math.max(Math.floor(this.vt), this.log.at(-1)?.ts ?? 0); this.log.push({ ts, a }); apply(this.data, this.game, a, ts); this.check(this.game); }
  act(a: Action | RoomAction) { this.push(a as Action); this.save(); }
  /** Runs fast until one of these players comes up. */
  skipTo(ids: Set<string>) { this.hunt = ids; this.push({ k: "speed", v: FAST }); }
  stopSkip() { this.hunt = null; if (this.game?.skipSet?.[this.me] != null) this.push({ k: "passSet", team: this.me, on: false }); if (this.game && this.game.speed !== 1) this.push({ k: "speed", v: 1 }); }
  get skipping() { return !!this.hunt; }
  stop() { if (this.dead) return; this.dead = true; if (this.raf) clearInterval(this.raf); this.raf = 0; if (!this.game) return; this.save(); }
}
/* ---------- Rooms: a shared, ordered action list replayed on every device. ---------- */
export function mySecret() { let s = store.get("paddle-up:id"); if (!s) { s = Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, "0")).join(""); store.set("paddle-up:id", s); if (!store.get("paddle-up:id")) { const w = window as unknown as { __pid?: string }; s = w.__pid ??= s; } } return s; }
export async function myPid() { const b = new TextEncoder().encode("paddle-up:" + mySecret()); if (crypto.subtle) { const h = await crypto.subtle.digest("SHA-256", b); return Array.from(new Uint8Array(h), x => x.toString(16).padStart(2, "0")).join("").slice(0, 12); } return ""; }
export const myName = { get: () => store.get("paddle-up:name") || "", set: (n: string) => store.set("paddle-up:name", n) };
export class RoomTable extends Base implements Table {
  readonly mode = "room" as const; pid = ""; link: Table["link"] = "joining"; /** The site has moved on to a newer version than this tab is running. */ stale = false; private conf: RoomState = emptyRoom(); private view: RoomState = emptyRoom(); private es: EventSource | null = null; private offset = 0; private queue: Entry[] = []; private working = false; private dead = false; private nextSync: ReturnType<typeof setInterval> | 0 = 0; private fails = 0; private lastMsg = 0; code: string; onError: (m: string) => void = () => {};
  constructor(code: string) { super(); this.code = code; void this.boot(); }
  get room() { return this.view; } get game() { return this.view.game; } get isHost() { return !!this.pid && this.view.host === this.pid; } get me() { return teamOf(this.view, this.pid); }
  get joined() { return this.view.members.some(m => m.pid === this.pid); }
  private async boot() { this.pid = await myPid(); await this.sync(); if (this.dead) return; this.open(); this.raf = setInterval(this.tick, 33); this.nextSync = setInterval(() => void this.sync(), 45000); document.addEventListener("visibilitychange", this.wake); }
  private wake = () => { if (!document.hidden) { void this.catchUp(); } };
  private async sync() { // best of several round trips sets the clock
    let best = 1e9; for (let i = 0; i < 4; i++) { const t0 = performance.now(), d0 = Date.now(); try { const r = await fetch("/api/status", { cache: "no-store" }).then(r => r.json()); const rtt = performance.now() - t0; if (!r.rooms) { this.link = "off"; this.bump(); return; } if (typeof r.engine === "number" && r.engine !== ENGINE && !this.stale) { this.stale = true; this.bump(); } if (rtt < best) { best = rtt; this.offset = r.now - (d0 + rtt / 2); } } catch { /* keep the old clock */ } }
  }
  private open() {
    if (this.dead || this.link === "off") return; this.es?.close(); const es = new EventSource(`/api/rooms/${this.code}/events?from=${this.seqIn}`); this.es = es;
    es.onopen = () => { this.fails = 0; this.lastMsg = performance.now(); if (this.link !== "live") { this.link = "live"; this.bump(); } };
    es.onmessage = m => { this.lastMsg = performance.now(); this.take([JSON.parse(m.data)]); }; es.addEventListener("beat", () => { this.lastMsg = performance.now(); });
    es.onerror = () => { es.close(); if (this.dead) return; this.fails++; if (this.fails === 1 && !this.seqIn) { fetch(`/api/rooms/${this.code}?from=0`).then(r => { if (r.status === 404) { this.link = "missing"; this.dead = true; this.bump(); } }).catch(() => {}); } if (this.fails > 2 && this.link === "live") { this.link = "lost"; this.bump(); } void this.catchUp(); setTimeout(() => this.open(), Math.min(400 * this.fails, 4000)); };
  }
  private seqIn = 0;
  private async catchUp() { try { const r = await fetch(`/api/rooms/${this.code}?from=${this.seqIn}`, { cache: "no-store" }); if (r.ok) this.take((await r.json()).entries); } catch { /* the stream will retry */ } }
  private held = new Map<number, Entry>();
  private take(es: Entry[]) { for (const e of es) if (e.seq > this.seqIn) this.held.set(e.seq, e); let moved = false; for (let e = this.held.get(this.seqIn + 1); e; e = this.held.get(this.seqIn + 1)) { this.held.delete(e.seq); this.seqIn = e.seq; this.queue.push(e); moved = true; } if (!moved && this.held.size) void this.catchUp(); if (moved) void this.work(); }
  private async work() {
    if (this.working) return; this.working = true;
    try { while (this.queue.length) { const e = this.queue.shift()!; const y = e.a.k === "start" || this.conf.review ? this.conf.setup.season : this.conf.game?.cfg.season; if (y && !peekSeason(y)) await loadSeason(y); reduce(this.conf, e, peekSeason); if (e.ts > Date.now() + this.offset + 30) this.offset = Math.max(this.offset, e.ts - Date.now()); } }
    finally { this.working = false; }
    const y = this.conf.game?.cfg.season ?? this.conf.setup.season; this.data = peekSeason(y); if (!this.data) loadSeason(y).then(d => { this.data = d; this.bump(); }).catch(() => {});
    this.view = structuredClone(this.conf); advanceRoom(this.view, peekSeason, this.now()); if (this.view.kicked.includes(this.pid)) this.link = "kicked"; this.bump();
  }
  private tick = () => { if (!this.view.game) return; advanceRoom(this.view, peekSeason, this.now()); this.check(this.view.game, String(this.view.lastSeq)); if (performance.now() - this.lastMsg > 25000 && this.link === "live") { this.lastMsg = performance.now(); this.open(); } };
  now() { return Math.floor(Date.now() + this.offset); }
  act(a: Action | RoomAction) {
    void fetch(`/api/rooms/${this.code}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: mySecret(), a }), keepalive: a.k === "leave" }).then(async r => { const b = await r.json().catch(() => ({})); if (r.ok) this.take([b.entry]); else this.onError(b.error || "failed"); }).catch(() => this.onError("offline"));
  }
  stop() { this.dead = true; this.es?.close(); if (this.raf) clearInterval(this.raf); if (this.nextSync) clearInterval(this.nextSync); document.removeEventListener("visibilitychange", this.wake); }
}
export async function createRoom(name: string, setup: RoomState["setup"]): Promise<string> { const r = await fetch("/api/rooms", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: mySecret(), name, setup }) }); const b = await r.json().catch(() => ({})); if (!r.ok) throw new Error(b.error || "failed"); return b.code; }
