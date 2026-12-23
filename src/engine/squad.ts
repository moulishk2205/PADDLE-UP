import type { Bought, Code, GameState, Player, Role, SeasonData, TeamState } from "./types.ts";
import { batSkill, bowlSkill, isPace, pickXI, type XiPlan } from "./xi.ts";

export interface Strength { xi: Player[]; plan: XiPlan; bat: number; pace: number; spin: number; depth: number; total: number; osInXi: number; notes: string[] }
/** The playing eleven, picked the way a real IPL side is (see xi.ts). */
export function bestXI(players: Player[]): Player[] { return pickXI(players).xi; }
const avg = (a: number[]) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 45;
const top = (a: number[], n: number) => { const s = [...a].sort((x, y) => y - x).slice(0, n); while (s.length < n) s.push(48); return s; };
const memo = new Map<string, Strength>();
/** Squad strength: the best eleven's runs above par, plus a little for the bench. Cached, since the squad panel asks often. */
export function strength(data: SeasonData, ids: string[]): Strength {
  const key = data.season + ":" + [...ids].sort().join(","); const hit = memo.get(key); if (hit) return hit;
  const ps = ids.map(i => data.players[i]); const plan = pickXI(ps); const xi = plan.xi; const bench = ps.filter(p => !xi.includes(p) && p !== plan.impact?.p);
  const bowlers = plan.bowling.map(b => b.p);
  const bat = avg(top(plan.order.slice(0, 7).map(o => batSkill(o.p)), 7));
  const pace = avg(top(bowlers.filter(p => isPace(p) && p.role !== "BAT" && p.role !== "WK").map(bowlSkill), 3)), spin = avg(top(bowlers.filter(p => !isPace(p)).map(bowlSkill), 2));
  const depth = avg(top(bench.map(p => p.r), 5));
  let total = 66 + plan.runs.total * .3 + (depth - 65) * .08; const notes = [...plan.notes];
  if (xi.length < 11) total -= (11 - xi.length) * 4;
  if (!xi.some(p => p.role === "WK")) { total -= 4; notes.push("No wicketkeeper"); }
  if (bat < 74 && xi.length >= 11) notes.push("Batting needs a star"); if (depth < 62 && ps.length >= 15) notes.push("Weak bench");
  const out = { xi, plan, bat, pace, spin, depth, total, osInXi: plan.overseas, notes };
  if (memo.size > 300) memo.clear(); memo.set(key, out); return out;
}
/** 0–100 grade for a squad compared with the rest of the room. */
export function grades(data: SeasonData, s: GameState) {
  const all = s.codes.map(c => ({ code: c, st: strength(data, s.teams[c]!.squad.map(b => b.id)) })).sort((a, b) => b.st.total - a.st.total);
  return all.map((x, i) => ({ ...x, rank: i + 1 }));
}

export type Via = "bid" | "rtm" | "desk" | "trade" | "retained" | "traded" | "draft";
export interface SquadRow { p: Player; price: number | null; via: Via; from?: Code }
/** How a player joined. The season data has no price for players who were already in the squad when the auction began. */
export const viaOf = (p: Player, b: Bought): Via => b.how !== "kept" ? b.how : p.entry === "trade" ? "traded" : p.entry === "draft" ? "draft" : "retained";
const GROUPS: [Role, string][] = [["BAT", "Batters"], ["WK", "Wicketkeepers"], ["BOWL", "Bowlers"], ["AR", "All-rounders"]];
/** The whole squad by role, best players first. */
export function roster(data: SeasonData, t: TeamState): { role: Role; title: string; list: SquadRow[] }[] {
  const all = t.squad.map(b => ({ p: data.players[b.id], price: b.price, via: viaOf(data.players[b.id], b), ...(b.from ? { from: b.from } : {}) })).sort((a, b) => b.p.r - a.p.r || (a.p.n < b.p.n ? -1 : 1));
  return GROUPS.map(([role, title]) => ({ role, title, list: all.filter(x => x.p.role === role) })).filter(g => g.list.length);
}
