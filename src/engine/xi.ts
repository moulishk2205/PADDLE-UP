// Picks a playing XI the way an IPL team does, then explains it.
//
// The rules a real team sheet must follow (IPL playing conditions, 2023 onward):
// - 11 players start. At most 4 of them are overseas, and never more than 4 overseas on the field.
// - Five substitutes are named. One of them can come on as the Impact Player and replace anyone.
//   An overseas Impact Player is only allowed when fewer than 4 overseas players start.
// - Each bowler bowls at most 4 of the 20 overs, so at least 5 bowling options are needed, and 6 is safer.
// - One player keeps wicket.
//
// How the best side is judged (in the spirit of "runs above par" team selection):
// - Batting: each batting position faces a typical share of the 120 balls. A player adds runs when his
//   batting is above par, and loses some when he bats out of his usual slot (an opener at No. 7).
// - Bowling: the best five bowlers bowl 4 overs each. Each over from a bowler better than par saves runs.
//   A sixth option is cover for an off day. A new-ball and death attack needs at least two fast bowlers,
//   and the middle overs need spin.
// - Impact Player: the team bats with one extra batter and bowls with one extra bowler. The batter
//   bats, then makes way for the bowler (or the other way round when bowling first).
// All numbers come from our own player ratings, never from made-up statistics.
import type { Player } from "./types.ts";

export type Job = "Opener" | "Top order" | "Middle order" | "Finisher" | "All-rounder" | "Lower order" | "Tail";
export interface BatSlot { p: Player; pos: number; job: Job; keeper: boolean }
export interface BowlSlot { p: Player; overs: number; pp: number; mid: number; death: number; kind: "pace" | "spin" | "part" }
export interface Benched { p: Player; why: string; cost: number }
export interface XiPlan {
  /** The eleven named at the toss when batting first: the batting order. */
  xi: Player[];
  order: BatSlot[];
  /** The eleven who bowl: the bowlers and their overs by phase. */
  bowling: BowlSlot[];
  /** The sixth bowler, kept in reserve for a bowler having an off day. */
  cover: Player | null;
  /** Comes on for `out` at the innings break when batting first. */
  impact: { p: Player; out: Player } | null;
  /** The other named substitutes, best first. */
  subs: Player[];
  bench: Benched[];
  /** Runs above par per match. */
  runs: { bat: number; bowl: number; total: number };
  overseas: number;
  notes: string[];
}

const PAR = 70;
/** Typical balls faced by each batting position in a T20 innings. */
export const BALLS = [25, 25, 21, 18, 14, 11, 8, 5, 2.5, 1.2, .5];
const PER_BALL = .012, PER_OVER = .085;
export const isPace = (p: Player) => p.st !== "S";
export const slotOf = (p: Player): "O" | "M" | "F" | null => p.sl === "O" || p.sl === "M" || p.sl === "F" ? p.sl : p.role === "BAT" || p.role === "WK" ? "M" : null;
/** How well a player bats, on the rating scale. A bowling all-rounder bats lower and less well. */
export function batSkill(p: Player): number { if (p.role === "BAT" || p.role === "WK") return p.r; if (p.role === "AR") return slotOf(p) ? p.r - 3 : p.r - 13; return 30 + (p.r - 50) * .25; }
/** How well a player bowls. A batting all-rounder (one with a batting slot) bowls a few overs, an opener fewer. Batters only bowl in an emergency. */
export function bowlSkill(p: Player): number { if (p.role === "BOWL") return p.r; if (p.role === "AR") return !slotOf(p) ? p.r - 3 : slotOf(p) === "O" ? p.r - 16 : p.r - 13; return 38; }
export const bowls = (p: Player) => p.role === "BOWL" || p.role === "AR";
/** How much of a batter's value survives in each position (0 to 1). */
function fit(p: Player, pos: number): number {
  const s = slotOf(p), i = pos - 1;
  if (pos >= 8 && (p.role === "BAT" || p.role === "WK")) return .55; // a specialist batter never bats at No. 8 or lower
  if (s === "O") return [1, 1, .96, .9, .84, .8, .76, .74, .72, .72, .72][i];
  if (s === "M") return [.88, .88, 1, 1, .98, .93, .88, .84, .8, .8, .8][i];
  if (s === "F") return [.8, .8, .84, .9, .97, 1, 1, .96, .9, .9, .9][i];
  return [.7, .7, .72, .76, .82, .9, 1, 1, 1, 1, 1][i];
}
export const eff = (p: Player, pos: number) => batSkill(p) - (1 - fit(p, pos)) * 40;

/** Quick batting value for searching: openers first, then the best of the rest by slot. */
function batQuick(ps: Player[]): number {
  const left = [...ps].sort((a, b) => batSkill(b) - batSkill(a)); let v = 0;
  for (let pos = 1; pos <= 11 && left.length; pos++) { let bi = 0, bv = -1e9; for (let i = 0; i < left.length; i++) { const e = eff(left[i], pos); if (e > bv) { bv = e; bi = i; } } v += BALLS[pos - 1] * (bv - PAR) * PER_BALL; left.splice(bi, 1); }
  return v;
}
/** The best batting order, worked out exactly over every arrangement. */
function batOrder(ps: Player[]): { order: Player[]; v: number } {
  const n = ps.length, N = 1 << n; const dp = new Float64Array(N).fill(-1e9), from = new Int16Array(N).fill(-1); dp[0] = 0;
  const pc = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  // Arranging: a specialist batter goes in the top seven whenever there is room for him there.
  const arrange = (p: Player, pos: number) => eff(p, pos) - (pos >= 8 && (p.role === "BAT" || p.role === "WK") ? 60 : 0);
  for (let m = 0; m < N; m++) { if (dp[m] <= -1e9) continue; const pos = pc(m) + 1; if (pos > n) continue; for (let i = 0; i < n; i++) { if (m & (1 << i)) continue; const v = dp[m] + BALLS[pos - 1] * (arrange(ps[i], pos) - PAR) * PER_BALL; const k = m | (1 << i); if (v > dp[k]) { dp[k] = v; from[k] = i; } } }
  const order: Player[] = []; let m = N - 1; while (m) { const i = from[m]; order.unshift(ps[i]); m &= ~(1 << i); }
  return { order, v: order.reduce((a, p, i) => a + BALLS[i] * (eff(p, i + 1) - PAR) * PER_BALL, 0) };
}
/** Runs saved by the bowling, with cover for an off day and a balanced attack. */
function bowlValue(ps: Player[]): number {
  const b = [...ps].sort((x, y) => bowlSkill(y) - bowlSkill(x)); let v = 0;
  for (let i = 0; i < 5; i++) v += 4 * ((b[i] ? bowlSkill(b[i]) : 30) - PAR) * PER_OVER; // nobody left to bowl: an emergency option
  const sixth = b[5]; if (sixth && bowls(sixth)) v += .35 * 4 * Math.max(0, bowlSkill(sixth) - 62) * PER_OVER;
  const real = b.slice(0, 6).filter(bowls); const pace = real.filter(isPace).length, spin = real.filter(p => !isPace(p)).length;
  if (pace < 2) v -= 4; if (spin < 1) v -= 3; if (real.length < 5) v -= 3 * (5 - real.length);
  return v;
}
interface Pick { core: Player[]; B: Player; W: Player; v: number; bat: number; bowl: number }
export const osOf = (ps: Player[]) => ps.reduce((a, p) => a + p.os, 0);
/** Scores twelve players: the batting eleven is everyone but W, the bowling eleven everyone but B. */
function score(twelve: Player[], exact = false): Pick | null {
  if (osOf(twelve) > 4) return null; let best: Pick | null = null;
  const tryPair = (B: Player, W: Player) => { const core = twelve.filter(p => p !== B && p !== W); if (!core.some(p => p.role === "WK")) return; const bat = batQuick([...core, B]), bowl = bowlValue([...core, W]); const v = bat + bowl; if (!best || v > best.v) best = { core, B, W, v, bat, bowl }; };
  if (exact) { for (const B of twelve) for (const W of twelve) if (B !== W) tryPair(B, W); return best; }
  // While searching: the extra batter is the one who bowls least, the extra bowler the one who bats least.
  const byBat = [...twelve].sort((a, b) => (batSkill(b) - bowlSkill(b)) - (batSkill(a) - bowlSkill(a)) || (a.id < b.id ? -1 : 1));
  const byBowl = [...twelve].sort((a, b) => (bowlSkill(b) - batSkill(b)) - (bowlSkill(a) - batSkill(a)) || (a.id < b.id ? -1 : 1));
  for (const B of byBat.slice(0, 2)) for (const W of byBowl.slice(0, 2)) if (B !== W) tryPair(B, W);
  return best;
}
/** Greedy start: a keeper, the best bowlers, the best batters, within the overseas limit. */
function start(all: Player[]): Player[] {
  const by = (f: (p: Player) => number) => [...all].sort((a, b) => f(b) - f(a) || (a.id < b.id ? -1 : 1)); const out: Player[] = [];
  const take = (list: Player[], n: number) => { for (const p of list) { if (n <= 0 || out.length >= 12) return; if (out.includes(p) || (p.os && osOf(out) >= 4)) continue; out.push(p); n--; } };
  take(by(p => p.role === "WK" ? batSkill(p) : -1e9).filter(p => p.role === "WK"), 1); take(by(bowlSkill).filter(bowls), 6); take(by(batSkill), 12 - out.length); take(by(p => p.r), 12 - out.length);
  return out;
}
/** Picks the twelve that score best, by trying every one-for-one swap until none helps. */
function search(all: Player[]): Pick | null {
  let cur = start(all); let best = score(cur); if (!best) return null;
  for (let it = 0; it < 40; it++) {
    let next: Player[] | null = null, nv = best.v + 1e-6;
    for (let i = 0; i < cur.length; i++) for (const q of all) { if (cur.includes(q)) continue; const t = cur.slice(); t[i] = q; const sc = score(t); if (sc && sc.v > nv) { nv = sc.v; next = t; } }
    if (!next) break; cur = next; best = score(cur)!;
  }
  return score(cur, true);
}
/** Overs by phase: two fast bowlers close the innings, pace takes the new ball, spin the middle. */
function plan(bowlers: Player[]): { rows: BowlSlot[]; cover: Player | null } {
  const sorted = [...bowlers].sort((x, y) => bowlSkill(y) - bowlSkill(x) || (x.id < y.id ? -1 : 1)); const b = sorted.slice(0, 5);
  const cover = sorted.slice(5).find(bowls) ?? null;
  const rows = b.map(p => ({ p, overs: 4, pp: 0, mid: 0, death: 0, kind: (!bowls(p) ? "part" : isPace(p) ? "pace" : "spin") as BowlSlot["kind"] }));
  const room = (r: BowlSlot) => r.overs - r.pp - r.mid - r.death;
  // The two best fast bowlers share the new ball and the death overs; spin and the fifth bowler take the middle.
  const fast = rows.filter(r => r.kind === "pace");
  const slow = rows.filter(r => r.kind === "spin"), part = rows.filter(r => r.kind === "part");
  let death = 5; for (const r of [...fast, ...slow, ...part]) { const n = Math.min(death, r === fast[0] || r === fast[1] ? 2 : 1, room(r)); r.death += n; death -= n; if (!death) break; }
  let pp = 6; for (const r of [...fast, ...slow, ...part]) { const n = Math.min(pp, 2, room(r)); r.pp += n; pp -= n; if (!pp) break; }
  for (const r of rows) r.mid += room(r);
  return { rows, cover };
}
const job = (p: Player, pos: number): Job => pos <= 2 ? "Opener" : pos <= 4 ? "Top order" : p.role === "AR" && !slotOf(p) ? "All-rounder" : slotOf(p) === "F" || (pos >= 6 && pos <= 7 && p.role !== "BOWL") ? "Finisher" : pos <= 5 ? "Middle order" : p.role === "BOWL" ? "Tail" : pos <= 8 ? "Lower order" : "Tail";

/** The better of the keepers who stay on the field. */
const pickKeeper = (ps: Player[]) => ps.filter(p => p.role === "WK").sort((a, b) => b.r - a.r || (a.id < b.id ? -1 : 1))[0] ?? null;

/** Runs above par of the best side, without the team sheet. `from` is a good twelve to start looking from. */
export function quickTwelve(squad: Player[], from?: Player[]): { twelve: Player[]; v: number } | null {
  const all = [...squad].sort((a, b) => (a.id < b.id ? -1 : 1)); if (all.length < 12) return null;
  if (!from) { const b = search(all); return b ? { twelve: [...b.core, b.B, b.W], v: b.v } : null; }
  const here = new Set(all); let cur = from.filter(p => here.has(p)); for (const p of start(all)) if (cur.length < 12 && !cur.includes(p) && !(p.os && osOf(cur) >= 4)) cur.push(p);
  if (cur.length < 12) cur = start(all); let best = score(cur); if (!best) { cur = start(all); best = score(cur); } if (!best) return null;
  const fresh = all.filter(p => !cur.includes(p)); for (let it = 0; it < 3; it++) { let next: Player[] | null = null, nv = best.v + 1e-6; for (let i = 0; i < 12; i++) for (const q of fresh) { if (cur.includes(q)) continue; if (q.r < cur[i].r - 12) continue; const t = cur.slice(); t[i] = q; const sc = score(t); if (sc && sc.v > nv) { nv = sc.v; next = t; } } if (!next) break; cur = next; best = score(cur)!; }
  return { twelve: cur, v: best.v };
}
/** The best legal side from a squad, the Impact Player, and why everyone else sits out. */
export function pickXI(squad: Player[]): XiPlan {
  const all = [...squad].sort((a, b) => (a.id < b.id ? -1 : 1)); const notes: string[] = [];
  const best = all.length >= 12 ? search(all) : null;
  if (!best) { // too few players for a full side and a substitute: field who is there
    const xi = all.slice(0, 11); const o = batOrder(xi.slice(0, Math.min(11, xi.length))); if (xi.length < 11) notes.push("Not enough players for a full side");
    const keeper = pickKeeper(xi); const pl = plan(xi);
    return { xi, order: o.order.map((p, i) => ({ p, pos: i + 1, job: job(p, i + 1), keeper: p === keeper })), bowling: pl.rows, cover: pl.cover, impact: null, subs: [], bench: [], runs: { bat: o.v, bowl: bowlValue(xi), total: o.v + bowlValue(xi) }, overseas: osOf(xi), notes };
  }
  const batters = [...best.core, best.B]; const o = batOrder(batters); const bowlers = [...best.core, best.W];
  const keeper = pickKeeper(best.core); // the keeper stays on the field all match, so never the player who is swapped out
  const order = o.order.map((p, i) => ({ p, pos: i + 1, job: job(p, i + 1), keeper: p === keeper }));
  const twelve = [...best.core, best.B, best.W]; const rest = all.filter(p => !twelve.includes(p));
  // Bench: what it would cost to play each one instead of his best replacement.
  const fullOs = osOf(twelve) >= 4;
  const bench: Benched[] = rest.map(p => {
    let top = -1e9, swapFor: Player | null = null;
    for (const q of twelve) { const sc = score(twelve.map(x => x === q ? p : x)); if (sc && sc.v > top) { top = sc.v; swapFor = q; } }
    const cost = Math.max(0, best.v - (top > -1e9 ? top : best.v - 9));
    let why: string;
    if (swapFor && cost < .25) why = `Close call with ${swapFor.n}`;
    else if (p.os && fullOs) why = "The four overseas places are taken";
    else if (p.role === "WK" && batSkill(p) < Math.min(...o.order.slice(0, 7).map(batSkill))) why = `Second keeper behind ${keeper?.n ?? "the first choice"}`;
    else if (bowls(p) && bowlSkill(p) >= batSkill(p)) why = "Not in the best six bowlers";
    else why = "Not in the best seven batters";
    return { p, why, cost: Math.round(cost * 10) / 10 };
  }).sort((a, b) => a.cost - b.cost);
  const subs = bench.slice(0, 4).map(b => b.p);
  const { rows: bowling, cover } = plan(bowlers);
  const os = osOf(batters);
  const realBowlers = bowlers.filter(bowls); if (realBowlers.length < 6) notes.push(realBowlers.length < 5 ? "Fewer than five real bowlers" : "No sixth bowler for an off day");
  if (realBowlers.filter(p => !isPace(p)).length === 0) notes.push("No spinner for the middle overs"); if (realBowlers.filter(isPace).length < 3) notes.push("Thin fast bowling");
  if (!o.order.slice(0, 2).every(p => slotOf(p) === "O")) notes.push("Short of a real opener"); if (!o.order.slice(4, 7).some(p => slotOf(p) === "F")) notes.push("No proven finisher");
  if (!rest.some(p => p.role === "WK")) notes.push("No second keeper");
  return { xi: batters, order, bowling, cover, impact: { p: best.W, out: best.B }, subs, bench, runs: { bat: best.bat, bowl: best.bowl, total: best.bat + best.bowl }, overseas: os, notes };
}

/** Who bowls each of the 20 overs: no bowler twice in a row, phases kept apart. */
export function overMap(rows: BowlSlot[]): (Player | null)[] {
  const out: (Player | null)[] = []; let prev: Player | null = null;
  for (const [key, n] of [["pp", 6], ["mid", 9], ["death", 5]] as const) {
    const left = new Map(rows.map(r => [r.p, r[key]]));
    for (let i = 0; i < n; i++) {
      let pick: Player | null = null, most = 0;
      for (const r of rows) { const c = left.get(r.p)!; if (c > most && r.p !== prev) { most = c; pick = r.p; } }
      if (!pick) for (const r of rows) if (left.get(r.p)! > 0) { pick = r.p; break; }
      if (pick) left.set(pick, left.get(pick)! - 1); out.push(pick); prev = pick;
    }
  }
  return out;
}

/** An eleven somebody picked themself, judged by the same yardstick as the strongest side. */
export interface OwnXi {
  order: BatSlot[]; bowling: BowlSlot[]; cover: Player | null;
  /** `first` is what the named eleven does before the swap: bat, then bring on a bowler, or bowl, then bring on a batter. */
  impact: { p: Player; out: Player; first: "bat" | "bowl" } | null;
  runs: { bat: number; bowl: number; total: number }; overseas: number;
  /** Rules this side breaks. Empty when it could take the field. */
  problems: string[];
  /** Allowed, but a real team would worry. */
  notes: string[];
}
/** The batting order that suits these players best. */
export const sortXI = (ps: Player[]): Player[] => batOrder(ps.slice(0, 11)).order;
/** A batter who comes on later goes in wherever suits him best. Everyone else keeps the order they were given. */
const slotIn = (ten: Player[], p: Player) => batRuns(placeIn(ten, p));
/** The same ten in the same order, with one more batter where he does most good. */
export function placeIn(ten: Player[], p: Player): Player[] { let best = [...ten, p], top = batRuns(best); for (let i = 0; i < ten.length; i++) { const o = [...ten.slice(0, i), p, ...ten.slice(i)], v = batRuns(o); if (v > top) { top = v; best = o; } } return best; }
const batRuns = (order: Player[]) => order.reduce((a, p, i) => a + BALLS[i] * (eff(p, i + 1) - PAR) * PER_BALL, 0);
/** Judges a batting order as given, with or without an Impact Player. The best player to swap out is worked out here; `prefer` wins when several would do equally well. */
export function ownXI(picked: Player[], sub: Player | null = null, prefer: Player | null = null, /** The captain, who only makes way if nobody else can. */ keep: Player | null = null): OwnXi {
  const xi = picked.slice(0, 11), os = osOf(xi), problems: string[] = [], notes: string[] = [];
  if (xi.length < 11) problems.push(`Pick ${11 - xi.length} more`);
  if (os > 4) problems.push("Only four overseas players can start");
  if (!xi.some(p => p.role === "WK")) problems.push("You need a wicketkeeper");
  if (sub?.os && os >= 4) problems.push("An overseas Impact Player needs three or fewer overseas starters");
  let field = xi, impact: OwnXi["impact"] = null, bat = batRuns(xi), bowl = bowlValue(xi);
  if (sub && xi.length === 11 && !xi.includes(sub)) {
    let top = -1e9; const base = { bat, bowl };
    const rank = (p: Player) => p === keep ? 2 : p === prefer ? 0 : 1; /* when several swaps are worth the same, the usual one goes first and then the lowest rated player */ for (const out of [...xi].sort((a, b) => rank(a) - rank(b) || a.r - b.r || (a.id < b.id ? -1 : 1))) {
      const ten = xi.filter(p => p !== out), eleven = [...ten, sub]; if (!eleven.some(p => p.role === "WK") || osOf(eleven) > 4) continue;
      const w = bowlValue(eleven), b = slotIn(ten, sub);
      if (base.bat + w > top + 1e-9) { top = base.bat + w; impact = { p: sub, out, first: "bat" }; bat = base.bat; bowl = w; field = eleven; }
      if (b + base.bowl > top + 1e-9) { top = b + base.bowl; impact = { p: sub, out, first: "bowl" }; bat = b; bowl = base.bowl; field = xi; }
    }
  }
  const keeper = pickKeeper(impact ? xi.filter(p => p !== impact!.out) : xi) ?? pickKeeper(xi); const pl = plan(field); const real = field.filter(bowls);
  if (xi.length === 11) {
    if (real.length < 5) notes.push("Fewer than five real bowlers"); else if (real.length < 6) notes.push("No sixth bowler for an off day");
    if (!real.some(p => !isPace(p))) notes.push("No spinner for the middle overs"); if (real.filter(isPace).length < 2) notes.push("Only one fast bowler, or none");
    if (!xi.slice(0, 2).every(p => slotOf(p) === "O")) notes.push("Short of a real opener at the top");
  }
  return { order: xi.map((p, i) => ({ p, pos: i + 1, job: job(p, i + 1), keeper: p === keeper })), bowling: pl.rows, cover: pl.cover, impact, runs: { bat, bowl, total: bat + bowl }, overseas: os, problems, notes };
}
