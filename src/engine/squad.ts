import type { Code, GameState, Player, SeasonData } from "./types.ts";
import { gauss, hash, mulberry } from "./rng.ts";
import { kindOf } from "./bots.ts";

export interface Strength { xi: Player[]; bat: number; pace: number; spin: number; depth: number; total: number; osInXi: number; notes: string[] }
const bowls = (p: Player) => p.role === "BOWL" || p.role === "AR";
/** Best legal eleven: a keeper, five bowling options, four overseas at most. */
export function bestXI(players: Player[]): Player[] {
  const sorted = [...players].sort((a, b) => b.r - a.r || (a.id < b.id ? -1 : 1)); const xi: Player[] = []; let os = 0;
  const take = (f: (p: Player) => boolean, n: number) => { for (const p of sorted) { if (n <= 0 || xi.length >= 11) return; if (xi.includes(p) || !f(p) || (p.os && os >= 4)) continue; xi.push(p); if (p.os) os++; n--; } };
  take(p => p.role === "WK", 1); take(p => p.role === "BOWL" && p.st !== "S", 2); take(p => kindOf(p) === "S" || (p.role === "AR" && p.st === "S"), 1);
  take(p => p.role === "BAT" || p.role === "WK", 4); take(p => p.role === "AR", 1); take(p => p.role === "BOWL", 1);
  take(p => xi.filter(q => q.role === "BAT" || q.role === "WK").length < 6 || p.role === "AR" || p.role === "BOWL", 11 - xi.length); take(() => true, 11 - xi.length);
  return xi;
}
const avg = (a: number[]) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 45;
const top = (a: number[], n: number) => { const s = [...a].sort((x, y) => y - x).slice(0, n); while (s.length < n) s.push(48); return s; };
export function strength(data: SeasonData, ids: string[]): Strength {
  const ps = ids.map(i => data.players[i]); const xi = bestXI(ps); const bench = ps.filter(p => !xi.includes(p));
  const bat = avg([...top(xi.filter(p => p.role === "BAT" || p.role === "WK").map(p => p.r), 5), ...top(xi.filter(p => p.role === "AR").map(p => p.r - 4), 2)]);
  const paceList = xi.filter(p => p.role === "BOWL" && p.st !== "S").map(p => p.r).concat(xi.filter(p => p.role === "AR" && p.st === "P").map(p => p.r - 6));
  const spinList = xi.filter(p => kindOf(p) === "S").map(p => p.r).concat(xi.filter(p => p.role === "AR" && p.st === "S").map(p => p.r - 5));
  const pace = avg(top(paceList, 3)), spin = avg(top(spinList, 2)), depth = avg(top(bench.map(p => p.r), 7));
  let total = bat * .43 + pace * .25 + spin * .17 + depth * .15; const notes: string[] = [];
  if (xi.length < 11) { total -= (11 - xi.length) * 4; notes.push("Not enough players for a legal eleven"); }
  if (!xi.some(p => p.role === "WK")) { total -= 4; notes.push("No wicketkeeper"); }
  if (xi.filter(bowls).length < 5) { total -= 3; notes.push("Short of five bowling options"); }
  if (pace < 70) notes.push("Thin fast bowling"); if (spin < 68) notes.push("Thin spin"); if (bat < 74) notes.push("Batting needs a star"); if (depth < 62) notes.push("Weak bench");
  return { xi, bat, pace, spin, depth, total, osInXi: xi.filter(p => p.os).length, notes };
}
export interface Row { code: Code; p: number; w: number; l: number; pts: number; nrr: number; total: number }
export interface SeasonSim { table: Row[]; playoffs: { name: string; a: Code; b: Code; win: Code; text: string }[]; champion: Code }
/** Plays a league season from squad strength. Same seed, same season. */
export function simulateSeason(data: SeasonData, s: GameState): SeasonSim {
  const st: Partial<Record<Code, number>> = {}; for (const c of s.codes) st[c] = strength(data, s.teams[c]!.squad.map(b => b.id)).total + gauss(hash(s.cfg.seed, "form", c)) * .9;
  const r = mulberry(hash(s.cfg.seed, "season", s.evId)); const rows = new Map(s.codes.map(c => [c, { code: c, p: 0, w: 0, l: 0, pts: 0, nrr: 0, total: st[c]! } as Row]));
  const play = (a: Code, b: Code) => { const d = st[a]! - st[b]!; const pw = 1 / (1 + Math.exp(-d / 4.2)); const m = r(); const win = m < pw; const margin = .15 + Math.abs(m - pw) * 1.6; return { win: win ? a : b, margin }; };
  const n = s.codes.length; const games: [Code, Code][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { games.push([s.codes[i], s.codes[j]]); const second = n <= 8 || ((i + j + s.cfg.seed) % n) < 5 && i % 5 !== j % 5 || i % 5 === j % 5; if (second) games.push([s.codes[j], s.codes[i]]); }
  for (const [a, b] of games) { const A = rows.get(a)!, B = rows.get(b)!; const g = play(a, b); A.p++; B.p++; const W = g.win === a ? A : B, L = g.win === a ? B : A; W.w++; W.pts += 2; L.l++; W.nrr += g.margin; L.nrr -= g.margin; }
  const table = [...rows.values()].map(x => ({ ...x, nrr: x.nrr / Math.max(1, x.p) * 1.6 })).sort((a, b) => b.pts - a.pts || b.nrr - a.nrr);
  const ko: SeasonSim["playoffs"] = []; const tie = (name: string, a: Code, b: Code) => { const g = play(a, b); const runs = r() < .5; const text = runs ? `by ${Math.max(1, Math.round(g.margin * 34))} runs` : `by ${Math.max(1, Math.min(10, Math.round(3 + g.margin * 5)))} wickets`; ko.push({ name, a, b, win: g.win, text }); return { w: g.win, l: g.win === a ? b : a }; };
  const q1 = tie("Qualifier 1", table[0].code, table[1].code), el = tie("Eliminator", table[2].code, table[3].code), q2 = tie("Qualifier 2", q1.l, el.w), fin = tie("Final", q1.w, q2.w);
  return { table, playoffs: ko, champion: fin.w };
}
/** 0–100 grade for a squad compared with the rest of the room. */
export function grades(data: SeasonData, s: GameState) {
  const all = s.codes.map(c => ({ code: c, st: strength(data, s.teams[c]!.squad.map(b => b.id)) })).sort((a, b) => b.st.total - a.st.total);
  return all.map((x, i) => ({ ...x, rank: i + 1 }));
}
