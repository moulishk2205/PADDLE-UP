import type { Action, BotLevel, Code, Format, GameConfig, GameState, Pace, SeasonData } from "./types.ts";
import { advance, apply, createGame, RTM_SECONDS } from "./engine.ts";

export interface Member { pid: string; name: string; joined: number }
export interface ChatLine { seq: number; pid: string; name: string; team?: Code; text: string; ts: number; /** A nudge: this person is asked to come into the hall. */ to?: string }
export interface Setup { season: number; format: Format; pace: Pace; bots: BotLevel }
export type RoomAction = Action
  | { k: "create"; setup: Setup; name: string } | { k: "join"; name: string } | { k: "leave" } | { k: "kick"; pid: string }
  | { k: "pick"; team: Code | null } | { k: "setup"; setup: Partial<Setup> } | { k: "start"; seed: number; rtm?: number; brain?: number; review?: boolean; intro?: number; trade?: number }
  | { k: "ready"; yes: boolean } | { k: "go" } | { k: "nudge"; pid: string } | { k: "chat"; text: string } | { k: "react"; e: string } | { k: "again" }
  | { k: "handover"; team: Code; to: string | "bot" };
export interface Entry { seq: number; ts: number; pid: string; a: RoomAction }
export interface RoomState {
  host: string; members: Member[]; setup: Setup; seats: Partial<Record<Code, string>>; chat: ChatLine[]; reacts: { seq: number; pid: string; e: string; ts: number }[]; kicked: string[];
  game: GameState | null; lastSeq: number; lastTs: number;
  /** Squad review before the auction: who has said they are ready. The game starts when every seated friend is, or the host says go. */
  review: { seed: number; rtm?: number; brain?: number; intro?: number; trade?: number; ready: string[]; at: number } | null;
}
export const emptyRoom = (): RoomState => ({ host: "", members: [], setup: { season: 2025, format: "highlights", pace: "brisk", bots: "sharp" }, seats: {}, chat: [], reacts: [], kicked: [], game: null, lastSeq: 0, lastTs: 0, review: null });
const clean = (s: unknown, n: number) => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const FORMATS = ["blitz", "highlights", "full"], PACES = ["real", "brisk", "quick"], BOTS = ["easy", "sharp", "shark"], YEARS = [2021, 2022, 2023, 2024, 2025, 2026, 2027];

export interface DataSource { (season: number): SeasonData | null }
/** Applies one log entry. The same log always produces the same room on every device. */
export function reduce(r: RoomState, e: Entry, data: DataSource): void {
  r.lastSeq = e.seq; r.lastTs = e.ts; const a = e.a; const me = r.members.find(m => m.pid === e.pid); const isHost = e.pid === r.host;
  if (a.k === "create") { if (r.host) return; r.host = e.pid; r.members.push({ pid: e.pid, name: clean(a.name, 18) || "Host", joined: e.ts }); setup(r, a.setup); return; }
  if (a.k === "join") { if (r.kicked.includes(e.pid)) return; if (me) { me.name = clean(a.name, 18) || me.name; return; } if (r.members.length < 20) r.members.push({ pid: e.pid, name: clean(a.name, 18) || "Guest", joined: e.ts }); return; }
  if (!me) return;
  switch (a.k) {
    case "leave": drop(r, e.pid, data, e.ts); return;
    case "kick": if (isHost && a.pid !== r.host) { r.kicked.push(a.pid); drop(r, a.pid, data, e.ts); } return;
    case "pick": { if (r.game) { // take an open bot seat mid-game
        if (a.team && r.game.teams[a.team] && r.game.cfg.seats[a.team]?.kind !== "human" && !Object.values(r.seats).includes(e.pid)) { const d = data(r.game.cfg.season); if (d) { r.seats[a.team] = e.pid; apply(d, r.game, { k: "seat", team: a.team, seat: { kind: "human", pid: e.pid, name: me.name } }, e.ts); } } return; }
      if (a.team && r.seats[a.team] && r.seats[a.team] !== e.pid) return;
      for (const c of Object.keys(r.seats) as Code[]) if (r.seats[c] === e.pid) delete r.seats[c]; if (a.team) r.seats[a.team] = e.pid; return; }
    case "setup": if (isHost && !r.game && !r.review) setup(r, a.setup); return;
    case "start": { if (!isHost || r.game || r.review) return; const d = data(r.setup.season); if (!d || !d.sets) return;
      const go = { seed: (Number(a.seed) >>> 0) || 1, ...(a.rtm === RTM_SECONDS ? { rtm: a.rtm } : {}), ...(Number.isInteger(a.brain) && a.brain! >= 2 && a.brain! < 100 ? { brain: a.brain } : {}), ...(Number.isInteger(a.intro) && a.intro! >= 3000 && a.intro! <= 15000 ? { intro: a.intro } : {}), ...(a.trade === 1 ? { trade: 1 } : {}) };
      if (a.review) { r.review = { ...go, ready: [], at: e.ts }; return; }
      begin(r, d, go, e.ts); return; }
    case "ready": { const v = r.review; if (!v) return; v.ready = v.ready.filter(x => x !== e.pid); if (a.yes) v.ready.push(e.pid); settle(r, data, e.ts); return; }
    case "go": { if (!isHost || !r.review) return; const d = data(r.setup.season); if (d) begin(r, d, r.review, e.ts); return; }
    case "nudge": { if (!r.review || a.pid === e.pid || !r.members.some(m => m.pid === a.pid)) return; r.chat.push({ seq: e.seq, pid: e.pid, name: me.name, team: teamOf(r, e.pid) ?? undefined, text: "", ts: e.ts, to: a.pid }); if (r.chat.length > 80) r.chat.shift(); return; }
    case "again": if (isHost && r.game?.phase === "done") { r.game = null; r.review = null; } return;
    case "chat": { const text = clean(a.text, 160); if (!text) return; r.chat.push({ seq: e.seq, pid: e.pid, name: me.name, team: teamOf(r, e.pid) ?? undefined, text, ts: e.ts }); if (r.chat.length > 80) r.chat.shift(); return; }
    case "react": { r.reacts.push({ seq: e.seq, pid: e.pid, e: clean(a.e, 8), ts: e.ts }); if (r.reacts.length > 20) r.reacts.shift(); return; }
  }
  if (!r.game) return; const d = data(r.game.cfg.season); if (!d) return;
  if (a.k === "handover") { if (!isHost || !r.game.teams[a.team]) return; delete r.seats[a.team]; const m = r.members.find(x => x.pid === a.to); if (m && Object.values(r.seats).includes(m.pid)) return; if (m) r.seats[a.team] = m.pid; apply(d, r.game, { k: "seat", team: a.team, seat: m ? { kind: "human", pid: m.pid, name: m.name } : { kind: "bot" } }, e.ts); return; }
  if (a.k === "pause" || a.k === "resume" || a.k === "speed" || a.k === "skipbreak" || a.k === "closeWindow") { if (isHost) apply(d, r.game, a, e.ts); return; }
  if (a.k === "seat") return;
  if ("team" in a && r.seats[a.team as Code] === e.pid) apply(d, r.game, a as Action, e.ts);
}
/** Creates the game everyone will play. */
function begin(r: RoomState, d: SeasonData, go: { seed: number; rtm?: number; brain?: number; intro?: number; trade?: number }, ts: number) {
  const seats: GameConfig["seats"] = {};
  for (const c of Object.keys(d.teams) as Code[]) { const pid = r.seats[c]; const m = pid && r.members.find(x => x.pid === pid); seats[c] = m ? { kind: "human", pid: m.pid, name: m.name } : { kind: "bot" }; }
  r.game = createGame(d, { season: r.setup.season, seed: go.seed, format: r.setup.format, pace: r.setup.pace, bots: r.setup.bots, online: true, seats, ...(go.rtm === RTM_SECONDS ? { rtmMs: RTM_SECONDS * 1000 } : {}), ...(go.brain ? { brain: go.brain } : {}), ...(go.intro ? { introMs: go.intro } : {}), ...(go.trade ? { trade: go.trade } : {}) }, ts);
  r.review = null;
}
/** The friends at a table who still have to say they are ready. */
export function stillReviewing(r: RoomState): string[] { if (!r.review) return []; const sat = new Set(Object.values(r.seats)); return r.members.filter(m => sat.has(m.pid) && !r.review!.ready.includes(m.pid)).map(m => m.pid); }
function settle(r: RoomState, data: DataSource, ts: number) { if (!r.review || !Object.values(r.seats).some(p => r.members.some(m => m.pid === p)) || stillReviewing(r).length) return; const d = data(r.setup.season); if (d) begin(r, d, r.review, ts); }
function setup(r: RoomState, s: Partial<Setup>) {
  const before = r.setup.season;
  if (YEARS.includes(Number(s.season))) r.setup.season = Number(s.season); if (FORMATS.includes(s.format!)) r.setup.format = s.format!; if (PACES.includes(s.pace!)) r.setup.pace = s.pace!; if (BOTS.includes(s.bots!)) r.setup.bots = s.bots!;
  if (before !== r.setup.season && r.setup.season === 2021) { delete r.seats.GT; delete r.seats.LSG; }
}
function drop(r: RoomState, pid: string, data: DataSource, ts: number) {
  r.members = r.members.filter(m => m.pid !== pid);
  for (const c of Object.keys(r.seats) as Code[]) if (r.seats[c] === pid) { delete r.seats[c]; const d = r.game && data(r.game.cfg.season); if (d && r.game) apply(d, r.game, { k: "seat", team: c, seat: { kind: "bot" } }, ts); }
  if (r.host === pid && r.members.length) r.host = r.members[0].pid;
  if (r.review) { r.review.ready = r.review.ready.filter(x => x !== pid); settle(r, data, ts); }
}
export function teamOf(r: RoomState, pid: string): Code | null { for (const c of Object.keys(r.seats) as Code[]) if (r.seats[c] === pid) return c; return null; }
export function advanceRoom(r: RoomState, data: DataSource, now: number) { if (r.game) { const d = data(r.game.cfg.season); if (d) advance(d, r.game, now); } }
