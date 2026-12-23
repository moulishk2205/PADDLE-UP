// Season figures for every player, added up from the scorecards. The playoffs count too, as they do for the real caps.
import type { Code } from "./types.ts";
import type { Match } from "./season.ts";

export interface BatStat { id: string; team: Code; /** Times at the crease, runs, balls, times out. */ inn: number; r: number; b: number; o: number; /** Highest score, and whether it was not out. */ hi: number; no: boolean; f4: number; f6: number; h50: number; h100: number }
export interface BowlStat { id: string; team: Code; /** Innings bowled in, legal balls, runs given, wickets, dot balls. */ inn: number; b: number; r: number; w: number; d: number; /** Best figures, and hauls of four or more. */ bw: number; br: number; w4: number }
export interface Stats { bat: BatStat[]; bowl: BowlStat[] }

/** Orange Cap order: most runs, then fewer balls. Purple Cap order: most wickets, then the better economy rate. The id settles anything left, so every device agrees. */
const byRuns = (a: BatStat, b: BatStat) => b.r - a.r || a.b - b.b || (a.id < b.id ? -1 : 1), byWickets = (a: BowlStat, b: BowlStat) => b.w - a.w || a.r * b.b - b.r * a.b || (a.id < b.id ? -1 : 1);

export function statsOf(matches: Match[]): Stats {
  const bat = new Map<string, BatStat>(), bowl = new Map<string, BowlStat>();
  for (const m of matches) for (const i of m.inns) {
    const other = i.team === m.a ? m.b : m.a;
    for (const x of i.bat) { let q = bat.get(x.id); if (!q) bat.set(x.id, q = { id: x.id, team: i.team, inn: 0, r: 0, b: 0, o: 0, hi: -1, no: false, f4: 0, f6: 0, h50: 0, h100: 0 }); q.inn++; q.r += x.r; q.b += x.b; q.f4 += x.f4; q.f6 += x.f6; if (x.out) q.o++; if (x.r > q.hi || (x.r === q.hi && !x.out)) { q.hi = x.r; q.no = !x.out; } if (x.r >= 100) q.h100++; else if (x.r >= 50) q.h50++; }
    for (const x of i.bowl) { if (!x.b && !x.r) continue; let q = bowl.get(x.id); if (!q) bowl.set(x.id, q = { id: x.id, team: other, inn: 0, b: 0, r: 0, w: 0, d: 0, bw: -1, br: 0, w4: 0 }); q.inn++; q.b += x.b; q.r += x.r; q.w += x.w; q.d += x.d; if (x.w > q.bw || (x.w === q.bw && x.r < q.br)) { q.bw = x.w; q.br = x.r; } if (x.w >= 4) q.w4++; }
  }
  return { bat: [...bat.values()].sort(byRuns), bowl: [...bowl.values()].sort(byWickets) };
}
export const overs = (b: number) => b % 6 ? `${Math.floor(b / 6)}.${b % 6}` : `${b / 6}`;
export const strike = (x: BatStat) => x.b ? (x.r * 100 / x.b).toFixed(1) : "0.0";
export const economy = (x: BowlStat) => x.b ? (x.r * 6 / x.b).toFixed(2) : "0.00";
/** Runs for each time out, or for each wicket. A dash when there were none. */
export const batAvg = (x: BatStat) => x.o ? (x.r / x.o).toFixed(1) : "–";
export const bowlAvg = (x: BowlStat) => x.w ? (x.r / x.w).toFixed(1) : "–";
