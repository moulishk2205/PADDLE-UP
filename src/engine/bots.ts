import type { Code, GameState, Player, SeasonData, TeamState } from "./types.ts";
import { gauss, hash, mulberry } from "./rng.ts";

/** How each franchise tends to behave at the table. 1 is neutral. */
export interface Persona { star: number; youth: number; os: number; pace: number; spin: number; bat: number; ar: number; wk: number; loyal: number; heat: number; line: string }
export const PERSONAS: Record<Code, Persona> = {
  CSK: { star: .96, youth: .98, os: 1, pace: 1, spin: 1.1, bat: 1, ar: 1.08, wk: .98, loyal: 1.2, heat: .9, line: "Loyal to old hands, loves spin and all-rounders" },
  MI: { star: 1.06, youth: 1.02, os: 1.02, pace: 1.1, spin: .95, bat: 1.04, ar: 1.02, wk: 1, loyal: 1.1, heat: 1, line: "Star names and fast bowling" },
  RCB: { star: 1.06, youth: .94, os: 1.04, pace: 1.06, spin: .94, bat: 1.06, ar: 1.04, wk: 1, loyal: 1, heat: 1.1, line: "Big hitters, quick to raise the paddle" },
  KKR: { star: 1.12, youth: 1, os: 1.04, pace: 1.02, spin: 1.1, bat: 1, ar: 1.06, wk: 1, loyal: 1.08, heat: 1.15, line: "Picks one target and refuses to let go" },
  DC: { star: 1, youth: 1.08, os: 1, pace: 1.02, spin: 1, bat: 1.06, ar: 1, wk: 1.04, loyal: 1.02, heat: 1, line: "Backs young Indian batters" },
  PBKS: { star: 1.08, youth: 1, os: 1.06, pace: 1.04, spin: 1, bat: 1, ar: 1.1, wk: 1, loyal: 1.04, heat: 1.2, line: "Spends big, loves a bidding war" },
  RR: { star: .94, youth: 1.14, os: .98, pace: 1.06, spin: 1.04, bat: 1, ar: .98, wk: 1.02, loyal: 1.04, heat: .9, line: "Value hunter, finds young talent early" },
  SRH: { star: 1.06, youth: 1, os: 1.08, pace: 1.06, spin: .98, bat: 1.08, ar: 1, wk: 1.06, loyal: .98, heat: 1.1, line: "Overseas power hitters at any price" },
  GT: { star: .98, youth: 1.04, os: 1, pace: 1.06, spin: 1.06, bat: .98, ar: 1, wk: 1, loyal: 1, heat: .88, line: "Calm, bowling first, knows its limit" },
  LSG: { star: 1.08, youth: 1.02, os: .98, pace: 1.06, spin: 1, bat: 1, ar: 1.04, wk: 1.06, loyal: .96, heat: 1.05, line: "Chases leaders, keepers and Indian quicks" },
};
export type Kind = "BAT" | "WK" | "AR" | "P" | "S";
export const kindOf = (p: Player): Kind => p.role === "BOWL" ? (p.st === "S" ? "S" : "P") : p.role;
export const TARGET: Record<Kind, number> = { BAT: 6, WK: 3, AR: 6, P: 6, S: 4 };
export const STARTERS: Record<Kind, number> = { BAT: 4, WK: 2, AR: 3, P: 3, S: 2 };

export function kindCounts(data: SeasonData, t: TeamState): Record<Kind, number> {
  const k: Record<Kind, number> = { BAT: 0, WK: 0, AR: 0, P: 0, S: 0 };
  for (const b of t.squad) k[kindOf(data.players[b.id])]++;
  return k;
}
export function needFactor(data: SeasonData, t: TeamState, p: Player): number {
  const k = kindOf(p); let same = 0, better = 0, osGood = 0;
  for (const b of t.squad) { const q = data.players[b.id]; if (kindOf(q) === k) { same++; if (q.r >= p.r - 2) better++; } if (q.os && q.r >= 80) osGood++; }
  let f = better < STARTERS[k] ? 1.04 + .05 * (STARTERS[k] - better) : same < TARGET[k] ? .84 : .5;
  if (same >= TARGET[k] + 2) f *= .6;
  if (p.os) { const left = data.maxOverseas - t.os; if (osGood >= 5) f *= .85; if (left <= 1 && p.r < 78) f *= .8; }
  return f;
}
export function maxBid(data: SeasonData, t: TeamState): number {
  const n = t.squad.length; if (n >= data.maxSquad) return 0;
  return Math.max(0, t.purse - Math.max(0, data.minSquad - n - 1) * data.minBase);
}
export function canTake(data: SeasonData, t: TeamState, p: Player): boolean { return t.squad.length < data.maxSquad && (!p.os || t.os < data.maxOverseas); }

/* ---------- how a franchise decides ---------- */
const CURVE: [number, number][] = [[56, 20], [60, 24], [64, 38], [68, 78], [72, 165], [76, 330], [80, 590], [84, 960], [88, 1430], [92, 1980], [97, 2700]];
/** Open-market value in lakh. It comes from ability and role only, never from what anyone paid in real life. */
export function worth(p: Player): number {
  let v = CURVE[0][1]; for (let i = 1; i < CURVE.length; i++) { const [r0, v0] = CURVE[i - 1], [r1, v1] = CURVE[i]; if (p.r >= r1) { v = v1; continue; } if (p.r > r0) v = v0 * Math.pow(v1 / v0, (p.r - r0) / (r1 - r0)); break; }
  const k = kindOf(p); v *= k === "AR" ? 1.08 : k === "S" ? .9 : k === "WK" ? 1.02 : 1; if (p.os && p.r < 80) v *= .82; if (!p.os && k === "P" && p.r >= 72) v *= 1.1;
  return v;
}
export interface Market { left: Record<Kind, number[]>; infl: number; perPlace: number; wants: Record<Kind, Code[]>; lots: number }
const solid = 71;
/** Starting places in each role this team has not filled with a good player yet. */
export function gaps(data: SeasonData, t: TeamState): Record<Kind, number> {
  const g = { ...STARTERS }; for (const b of t.squad) { const q = data.players[b.id]; if (q.r >= solid) g[kindOf(q)] = Math.max(0, g[kindOf(q)] - 1); } return g;
}
/** Money a team can use on stars once the cheapest way to fill its squad is set aside. */
export function freeMoney(data: SeasonData, t: TeamState): number { return Math.max(0, t.purse - Math.max(0, data.minSquad - t.squad.length) * data.minBase); }
/** One look around the room: who is still to come, who needs what, how much money is chasing it. */
export function market(data: SeasonData, s: GameState): Market {
  const left: Market["left"] = { BAT: [], WK: [], AR: [], P: [], S: [] }; const seen = new Set<string>();
  const all: number[] = []; const add = (id: string) => { if (seen.has(id)) return; seen.add(id); const p = data.players[id]; if (p) { left[kindOf(p)].push(p.r); all.push(worth(p)); } }; if (s.lot) all.push(worth(data.players[s.lot.id]));
  for (let i = s.qi; i < s.queue.length; i++) add(s.queue[i].id); const lots = seen.size;
  if (s.round < s.maxRounds && data.sets) for (const x of data.sets) for (const id of x.ids) { if (s.results[id]?.s !== "sold" && s.lot?.id !== id && data.players[id].r >= 66) add(id); }
  for (const k of Object.keys(left) as Kind[]) left[k].sort((a, b) => b - a);
  let money = 0, places = 0; const wants: Market["wants"] = { BAT: [], WK: [], AR: [], P: [], S: [] };
  for (const c of s.codes) { const t = s.teams[c]!; if (t.squad.length >= data.maxSquad) continue; const f = freeMoney(data, t); money += f; places += Math.max(2, Math.min(data.maxSquad, 23) - t.squad.length); const g = gaps(data, t); for (const k of Object.keys(g) as Kind[]) if (g[k] > 0 && f > 60) wants[k].push(c); }
  all.sort((a, b) => b - a); let talent = 0; const n = Math.min(all.length, places, lots + 1 + (s.maxRounds - s.round) * 22); for (let i = 0; i < n; i++) talent += all[i];
  return { left, wants, lots, infl: money / Math.max(200, talent), perPlace: money / Math.max(1, places) };
}
export const LEVEL = { easy: { sig: .3, lift: .74 }, sharp: { sig: .22, lift: .89 }, shark: { sig: .17, lift: 1.05 } };
export interface Thought { limit: number; why: string }
/** Everything a bot weighs up when a player is called. The limit is the most it will pay; `why` is its main reason. */
export function think(data: SeasonData, s: GameState, code: Code, p: Player, mk: Market = market(data, s)): Thought {
  const t = s.teams[code]!; if (!canTake(data, t, p)) return { limit: 0, why: "" };
  const per = PERSONAS[code], k = kindOf(p), base = p.b || 20, lv = LEVEL[s.cfg.bots];
  // 1. The squad: does this player walk into the eleven, add cover, or just sit there?
  const mine = t.squad.map(b => data.players[b.id]).filter(q => kindOf(q) === k).map(q => q.r).sort((a, b) => b - a); const slots = STARTERS[k]; const holder = mine[slots - 1] ?? 57; const up = p.r - holder; const g = gaps(data, t);
  let need: number, why: string;
  if (up >= 3) { need = .86 + Math.min(16, up) * .024 + (g[k] >= slots ? .12 : g[k] > 0 ? .05 : -.1); why = g[k] >= slots ? `had no first-choice ${NAME[k]}` : g[k] > 0 ? `still needed ${g[k] === 1 ? "one more" : g[k]} ${g[k] === 1 ? NAME[k] : PLURAL[k]}` : `wanted a better ${NAME[k]}`; }
  else if (mine.length < TARGET[k]) { need = .46 + .05 * (TARGET[k] - mine.length); why = `wanted cover for their ${PLURAL[k]}`; }
  else { need = .24; why = "took a bargain"; }
  if (p.os) { const good = t.squad.filter(b => data.players[b.id].os && data.players[b.id].r >= 74).length; const free = data.maxOverseas - t.os; if (good >= 4) need *= up > 8 ? .8 : .6; if (good >= 6) need *= .6; if (free <= 1) need *= .85; }
  // 2. Supply and demand: can I wait for someone similar?
  const alike = mk.left[k].filter(r => r >= p.r - 3).length; const rivals = mk.wants[k].filter(c => c !== code).length; const ratio = alike / Math.max(1, rivals); const scar = alike === 0 ? 1.16 : ratio >= 2 ? .82 : ratio >= 1 ? .92 : ratio >= .5 ? 1 : 1.08;
  if (alike === 0 && up >= 3 && p.r >= 74) why = `saw no better ${NAME[k]} left`;
  // 3. Money in the room against talent left in the room.
  const infl = Math.pow(Math.min(3, Math.max(.4, mk.infl)), mk.infl > 1 ? .9 : .7) * (data.type === "mini" ? 2.1 : 1.06);
  // 4. Opinion: the game's own form guide, then this table's view of it.
  const form = Math.exp(.2 * gauss(hash(s.cfg.seed, "form", p.id))); const view = Math.exp(lv.sig * gauss(hash(s.cfg.seed, "view", s.round, p.id, code)) - .02); const taste = (k === "P" ? per.pace : k === "S" ? per.spin : k === "BAT" ? per.bat : k === "AR" ? per.ar : per.wk) * (p.r >= 84 ? per.star : 1) * (p.cat === "U" ? per.youth : 1) * (p.os ? per.os : 1) * (p.pt === code ? per.loyal : 1);
  const w = worth(p); let v = w * infl * need * scar * form * view * taste * lv.lift;
  // A table with more money per open place than the rest of the room can afford to be bolder, and the other way round.
  const wealth = freeMoney(data, t) / Math.max(2, Math.min(data.maxSquad, 23) - t.squad.length) / Math.max(20, mk.perPlace); v *= Math.min(1.5, Math.max(.72, Math.pow(wealth, .34)));
  // 5. The plan: what else must this purse buy?
  const free = freeMoney(data, t) ; let plan = 0, holes = 0; const teamsIn = Math.max(1, s.codes.length);
  for (const j of Object.keys(g) as Kind[]) { let n = g[j] - (j === k && up >= 3 && g[k] > 0 ? 1 : 0); for (let i = 0; i < n; i++) { const r = mk.left[j][Math.min(mk.left[j].length - 1, Math.round(teamsIn * (.35 + i * .7)))]; if (r == null) continue; plan += worth({ ...p, role: j === "P" || j === "S" ? "BOWL" : j, st: j === "S" ? "S" : "P", r, os: 0 }) * infl; holes++; } }
  const share = w * infl / Math.max(1, w * infl + plan); const late = mk.lots <= s.codes.length * 2 || holes === 0; const cap = Math.max(base, free * Math.min(.98, late ? .9 : share * 1.55 + .06) * (p.r >= 84 ? per.star : 1));
  if (v > cap) v = cap;
  // 6. Spare cash late in the day is worthless, so a rich table with few places left opens up.
  const places = Math.max(1, data.maxSquad - t.squad.length); const r = mulberry(hash(s.cfg.seed, "mood", s.round, p.id, code)); if (late && up >= (data.type === "mini" ? -5 : 0) && free / places > w * 1.4) { v = Math.max(v, Math.min(free * .5, w * (1.15 + r() * .5) * lv.lift)); if (up < 3) why = "had money left and few places to fill"; }
  // 7. A squad must reach the minimum: someone useful at base price beats an empty seat.
  const short = data.minSquad - t.squad.length; if (v < base && short > 0 && r() < Math.min(.8, .1 + short / Math.max(6, mk.lots) * .55 + (s.round > 0 ? .22 : 0)) * Math.min(1, need + .15)) { v = base * (1 + r() * .3); why = "had places to fill"; }
  // 8. Now and then it gets personal.
  if (w >= 250 && up >= 3 && r() < .07 * per.heat) { v *= 1.1 + r() * .16; why = "had decided not to lose this one"; }
  if (v > 1500) v = 1500 * Math.pow(v / 1500, .58); // past fifteen crore every extra crore needs a much better reason
  return { limit: Math.round(Math.min(v, maxBid(data, t))), why };
}
export const NAME: Record<Kind, string> = { BAT: "batter", WK: "keeper", AR: "all-rounder", P: "fast bowler", S: "spinner" };
export const PLURAL: Record<Kind, string> = { BAT: "batters", WK: "keepers", AR: "all-rounders", P: "fast bowlers", S: "spinners" };
/** The most this bot will pay for this player, fixed when the lot opens. */
export function botCeiling(data: SeasonData, s: GameState, code: Code, p: Player, mk?: Market): number { return think(data, s, code, p, mk).limit; }
/** Chance that a bot in a bidding war puts its paddle down at this price, judged afresh at every raise. */
export function foldChance(s: GameState, code: Code): number {
  const l = s.lot!; const ce = l.ceil[code] || 1; const x = l.ask / ce; if (x < .62) return 0; const per = PERSONAS[code]; const lead = l.leader ? s.teams[l.leader]! : null; const t = s.teams[code]!;
  let f = Math.pow((x - .62) / .38, 1.4) * .3; if (lead && lead.purse > t.purse * 1.6) f += .06; if (l.ask > t.purse * .4) f += .07; const lv = s.cfg.bots === "easy" ? 1.5 : s.cfg.bots === "shark" ? .6 : 1; return Math.min(.6, f * lv / per.heat);
}
/** Players a bot asks for in the accelerated round. */
export function botNominations(data: SeasonData, s: GameState, code: Code, pool: string[], n: number): string[] {
  const t = s.teams[code]!; const mb = maxBid(data, t);
  return pool.map(id => data.players[id]).filter(p => canTake(data, t, p) && (p.b || 0) <= mb)
    .map(p => ({ id: p.id, w: p.r * needFactor(data, t, p) + gauss(hash(s.cfg.seed, "nom", s.round, p.id, code)) * 4 }))
    .sort((a, b) => b.w - a.w || (a.id < b.id ? -1 : 1)).slice(0, n).map(x => x.id);
}
