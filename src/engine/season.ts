// Plays the season after the auction, ball by ball, from the real playing elevens.
//
// The shape follows how IPL titles are actually won:
//   title chance = (what a side does in each phase × its home ground) + how it holds up in the knockouts
// - Phases: every ball is a batter against a bowler. Powerplay, middle overs and death each have their own risk and scoring.
// - Home: seven of fourteen league games are at home, on a ground that suits some elevens more than others.
// - Dressing room: a calm side shrugs off three losses in a row. A nervous one bats and bowls worse until it wins.
// - Big stage: title winners, the captain and the franchise's record count in the playoffs and in tight finishes.
// - Captain: a sharper captain wins small edges, reads the dew and pulls a bowler out of the attack in time.
// - Form, injuries, toss and dew are luck. They are drawn afresh for each season played and shared by everyone.
// Only + - * / are used, so every browser and phone in a room gets exactly the same season.
import type { Code, GameState, Player, SeasonData, XiPick } from "./types.ts";
import { hash, mulberry } from "./rng.ts";
import { BALLS, batSkill, bowlSkill, bowls, eff, isPace, osOf, overMap, ownXI, placeIn, slotOf, type BowlSlot } from "./xi.ts";
import { strength } from "./squad.ts";
import { TITLES } from "../generated/past.ts";

/* ---------- what we know about grounds, captains and franchises ---------- */
/** `runs` a side makes above or below an average ground. `spin` and `pace` are help for the bowlers. `dew` is the chance of a wet ball at night. */
export interface Venue { ground: string; runs: number; spin: number; pace: number; dew: number; kind: string }
export const HOMES: Record<Code, Venue> = {
  CSK: { ground: "Chepauk, Chennai", runs: -7, spin: 1, pace: -.2, dew: .35, kind: "slow, helps spin" },
  MI: { ground: "Wankhede, Mumbai", runs: 6, spin: -.4, pace: .5, dew: .65, kind: "bouncy, dew at night" },
  RCB: { ground: "Chinnaswamy, Bengaluru", runs: 11, spin: -.5, pace: -.1, dew: .55, kind: "small, high scoring" },
  KKR: { ground: "Eden Gardens, Kolkata", runs: 5, spin: .3, pace: .1, dew: .5, kind: "true, some spin" },
  DC: { ground: "Arun Jaitley, Delhi", runs: 5, spin: .3, pace: -.2, dew: .35, kind: "small, low bounce" },
  PBKS: { ground: "Mullanpur, New Chandigarh", runs: -1, spin: -.2, pace: .6, dew: .4, kind: "helps fast bowlers" },
  RR: { ground: "Sawai Mansingh, Jaipur", runs: -2, spin: .4, pace: 0, dew: .35, kind: "big boundaries" },
  SRH: { ground: "Uppal, Hyderabad", runs: 9, spin: -.1, pace: .1, dew: .3, kind: "flat, high scoring" },
  GT: { ground: "Narendra Modi, Ahmedabad", runs: 3, spin: 0, pace: .4, dew: .45, kind: "big, pace early" },
  LSG: { ground: "Ekana, Lucknow", runs: -7, spin: .7, pace: 0, dew: .3, kind: "slow and low" },
};
const NEUTRAL: Venue = { ground: "Neutral ground", runs: 2, spin: 0, pace: .1, dew: .4, kind: "neutral" };
/** Average runs an over in each season. 2027 has not been played, so it follows 2026. */
const RATE: Record<number, number> = { 2021: 8.05, 2022: 8.54, 2023: 8.99, 2024: 9.56, 2025: 9.62, 2026: 9.88, 2027: 9.88 };
/** Captains, from 5 (reads a game like Dhoni) down. Anyone not listed is a 1. Game settings, not measurements. */
const LEADERS: Record<string, number> = {
  "MS Dhoni": 5, "Rohit Sharma": 5, "Hardik Pandya": 4, "Shreyas Iyer": 4, "Pat Cummins": 4, "Eoin Morgan": 4, "Kane Williamson": 4, "David Warner": 4, "Rajat Patidar": 4, "Suryakumar Yadav": 4, "Virat Kohli": 3, "Faf du Plessis": 3, "Shubman Gill": 3, "Ruturaj Gaikwad": 3, "KL Rahul": 3, "Sanju Samson": 3, "Ajinkya Rahane": 3, "Axar Patel": 3, "Shikhar Dhawan": 3, "Steve Smith": 3, "Steven Smith": 3, "Jasprit Bumrah": 3, "Krunal Pandya": 3, "Ravichandran Ashwin": 3, "Dinesh Karthik": 3, "Aiden Markram": 3, "Nicholas Pooran": 3, "Bhuvneshwar Kumar": 3, "Rashid Khan": 3, "Mitchell Marsh": 3, "Mitchell Santner": 3, "Ben Stokes": 3, "Jos Buttler": 3, "Jason Holder": 3, "Shakib Al Hasan": 3, "David Miller": 2,
  "Rishabh Pant": 2, "Ravindra Jadeja": 2, "Nitish Rana": 2, "Sam Curran": 2, "Jitesh Sharma": 2, "Mayank Agarwal": 2, "Ishan Kishan": 2, "Riyan Parag": 2, "Tilak Varma": 2, "Venkatesh Iyer": 2, "Travis Head": 2, "Michael Bracewell": 2, "Rovman Powell": 2, "Dasun Shanaka": 2, "Abhishek Sharma": 2, "Harry Brook": 2, "Kieron Pollard": 4, "Aaron Finch": 3, "Moises Henriques": 2, "Manish Pandey": 2, "Suresh Raina": 3, "Temba Bavuma": 3, "Dwayne Bravo": 2, "Tim Southee": 3,
};
export const leaderOf = (p: Player) => LEADERS[p.n] ?? 1;
export const titlesOf = (season: number, id: string) => TITLES[season]?.[id] ?? 0;
/** Dressing room (calm above 0, nervous below) and knockout record. RCB's record turns with their titles in 2025 and 2026. */
const ROOM: Record<Code, [calm: number, knockout: number]> = { CSK: [1, 1], MI: [1, 1], KKR: [.4, .6], GT: [.5, .3], SRH: [0, .1], RR: [0, -.5], DC: [-.2, -.4], LSG: [-.7, -.3], RCB: [-.7, -.7], PBKS: [-.9, -.9] };
// A person at the table brings their own ways, so the franchise's past counts half as much, good or bad.
const roomOf = (c: Code, season: number): [number, number] => c === "RCB" && season >= 2026 ? season >= 2027 ? [.5, .8] : [.1, .4] : ROOM[c];

/* ---------- a side ready to play ---------- */
export interface Side {
  code: Code; /** This side was chosen by a person. */ own: boolean; bat: Player[]; field: Player[]; overs: Player[]; bowling: BowlSlot[]; cover: Player | null; bench: Player[]; cap: Player;
  tact: number; /** Titles already won by the players in the side. */ titles: number; stage: number; calm: number; /** Players in the side who were here before the auction. */ settled: number;
  /** Games missed at the start by a player who arrived with a niggle. */ hurt: Record<string, number>; key: string;
}
/** The captain a side would choose for itself. */
export function captainOf(season: number, ps: Player[]): Player { return [...ps].sort((a, b) => leaderOf(b) - leaderOf(a) || titlesOf(season, b.id) - titlesOf(season, a.id) || b.r - a.r || (a.id < b.id ? -1 : 1))[0]; }
/** True when this eleven can take the field from this squad. */
export function pickOk(data: SeasonData, squad: string[], x: XiPick | null | undefined): boolean {
  if (!x || x.xi.length !== 11 || new Set(x.xi).size !== 11 || !x.xi.every(i => squad.includes(i)) || (x.sub != null && (!squad.includes(x.sub) || x.xi.includes(x.sub)))) return false;
  return !ownXI(x.xi.map(i => data.players[i]), x.sub ? data.players[x.sub] : null).problems.length;
}
const sideMemo = new Map<string, Side>();
/** Builds the side a team sends out: the eleven it chose, or the strongest one. */
export function sideOf(data: SeasonData, code: Code, squad: { id: string; how: string }[], pick?: XiPick | null, hurt: Record<string, number> = {}, person = false): Side {
  const ids = squad.map(b => b.id), own = pickOk(data, ids, pick); const lame = ids.filter(i => hurt[i]);
  const key = `${data.season}|${code}|${squad.map(b => b.id + (b.how === "kept" ? "k" : "")).sort().join(",")}|${own ? `${pick!.xi.join(",")}/${pick!.sub}/${pick!.cap}` : `best/${pick?.cap ?? ""}`}|${lame.map(i => i + hurt[i]).join(",")}|${person ? 1 : 0}`; const hit = sideMemo.get(key); if (hit) return hit;
  const P = (i: string) => data.players[i], all = ids.map(P); let bat: Player[], field: Player[], bowling: BowlSlot[], cover: Player | null;
  if (own) {
    const xi = pick!.xi.map(P), sub = pick!.sub ? P(pick!.sub) : null, o = ownXI(xi, sub, strength(data, ids).plan.impact?.out ?? null, pick!.cap ? P(pick!.cap) : null); bowling = o.bowling; cover = o.cover; bat = xi; field = xi;
    if (o.impact) { const ten = xi.filter(p => p !== o.impact!.out); if (o.impact.first === "bat") field = [...ten, sub!]; else bat = placeIn(ten, sub!); }
  } else { const pl = strength(data, ids).plan; bat = pl.order.map(o => o.p); bowling = pl.bowling; cover = pl.cover; field = pl.impact ? [...bat.filter(p => p !== pl.impact!.out), pl.impact.p] : bat; }
  const overs = overMap(bowling).map(p => p ?? field[field.length - 1]); const both = bat.filter(p => field.includes(p)); const wish = pick?.cap ? P(pick.cap) : null; const cap = wish && both.includes(wish) ? wish : captainOf(data.season, both.length ? both : all);
  const twelve = [...new Set([...bat, ...field])], [calm, ko] = roomOf(code, data.season).map(v => person ? v / 2 : v); const titles = twelve.reduce((a, p) => a + titlesOf(data.season, p.id), 0), core = twelve.reduce((a, p) => a + Math.min(3, titlesOf(data.season, p.id)), 0); const kept = new Set(squad.filter(b => b.how === "kept").map(b => b.id)); const tact = leaderOf(cap);
  const side: Side = { code, own, bat, field, overs, bowling, cover, bench: all.filter(p => !twelve.includes(p)).sort((a, b) => b.r - a.r || (a.id < b.id ? -1 : 1)), cap, tact, titles, stage: Math.min(1.2, core / 12) + (tact - 2.5) * .12 + ko * .4, calm, settled: twelve.filter(p => kept.has(p.id)).length, hurt: Object.fromEntries(lame.map(i => [i, hurt[i]])), key };
  if (sideMemo.size > 400) sideMemo.clear(); sideMemo.set(key, side); return side;
}

/* ---------- one match ---------- */
export interface BatLine { id: string; r: number; b: number; f4: number; f6: number; out: boolean }
export interface BowlLine { id: string; b: number; r: number; w: number; d: number }
export interface Innings { team: Code; runs: number; wk: number; balls: number; bat: BatLine[]; bowl: BowlLine[]; /** Runs, wickets, balls and boundaries in the powerplay, then runs and balls at the death. */ pp: [number, number, number, number]; death: [number, number]; dots: number }
export interface Match { n: number; name: string; a: Code; b: Code; /** The home side, or null on neutral ground. */ home: Code | null; toss: Code; chose: "bat" | "bowl"; dew: number; inns: [Innings, Innings]; win: Code; text: string; /** Player of the match. */ star: string; tie?: boolean; out?: Partial<Record<Code, string[]>>; /** Every ball, kept for the playoffs only. */ trace?: Trace }
/** One delivery. `b`, `runs` and `wk` are the balls bowled, the score and the wickets before it. `n` is the runs off the bat, or -1 out, -2 run out, -3 a wide. */
export interface Ball { i: 0 | 1; o: number; b: number; bat: number; non: number; bowl: number; n: number; runs: number; wk: number }
/** What one innings was played with: how good each batter is, and how much each over helps the side batting. */
export interface Plan { eb: number[]; fin: boolean[]; g: number[]; era: number; bat: string[]; bowl: string[] }
export interface Trace { balls: Ball[]; plan: Plan[]; /** The chance of the side batting first if the scores end level. */ even: number }

const mix = (a: number, b: number) => { let h = (a ^ b) >>> 0; h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return h >>> 0; };
const U = 4294967296, clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
interface Unit { p: Player; h: number; pace: boolean; fin: boolean; /** Form at the start and how it moves through the season. */ f0: number; f1: number; from: number; to: number; /** Games missed at the start with a niggle from the medical. */ early: number }
interface Live { s: Side; bat: Unit[]; bowl: Unit[]; over: Int8Array; bench: Unit[]; hurt: boolean; cover: number; lose: number; win: number; played: number; tired: number; peak: number }
interface Par { bat: number; bowl: number; era: number }

// Chances for one ball in the powerplay, the middle and at the death: wicket, dot, two, four, six. The rest are singles.
const PW = [.0415, .0425, .079], P0 = [.424, .285, .232], P2 = [.044, .072, .083], P4 = [.176, .1, .138], P6 = [.074, .062, .124], WIDE = .034;
const R = new Int32Array(12), B = new Int32Array(12), F4 = new Int32Array(12), F6 = new Int32Array(12), O = new Int32Array(12), cR = new Int32Array(16), cB = new Int32Array(16), cW = new Int32Array(16), cD = new Int32Array(16);
interface Tally { runs: number; wk: number; balls: number; ppR: number; ppW: number; ppB: number; ppF: number; dR: number; dB: number; dots: number }
const T: [Tally, Tally] = [0, 1].map(() => ({ runs: 0, wk: 0, balls: 0, ppR: 0, ppW: 0, ppB: 0, ppF: 0, dR: 0, dB: 0, dots: 0 })) as [Tally, Tally];
const eb = new Float64Array(12), wb = new Float64Array(16);

/** Chances for one ball, left here by `aim`: wicket, dot, four, six, two. The rest are singles. */
export const Q = new Float64Array(5);
/** `g` is how far the ball favours the bat, `a` how hard the batter goes for it. */
export function aim(ph: number, g: number, a: number) { Q[0] = PW[ph] * clamp(1 - .15 * g, .3, 2.4) * (1 + .62 * a); Q[1] = P0[ph] * (1 - .1 * g) * (1 + .05 * a); Q[2] = P4[ph] * Math.max(.12, 1 + .2 * g) * (1 + .22 * a); Q[3] = P6[ph] * Math.max(.08, 1 + .25 * g) * (1 + .5 * a); Q[4] = P2[ph]; }
/** How hard a side goes with this many wickets and overs left. `rr` is the rate it needs, or -1 when batting first. */
export function push(ph: number, L: number, left: number, rr: number, era: number): number { if (rr < 0) return clamp((L - left * .42) * .1, -.5, .55); const ex = (ph === 0 ? 9.4 : ph === 1 ? 9.7 : 10.8) * era * .021 + (ph === 0 ? 9.2 : ph === 1 ? 9.5 : 10.6); return clamp((rr - ex) / ex * 1.7 + (L - left * .42) * .03, -.55, 1.35); }
export { WIDE };

/** One innings. Returns nothing: the totals are left in `T[i]` and the player figures in the shared arrays. */
function innings(i: 0 | 1, X: Live, Y: Live, v: Venue, dew: number, homeBat: number, par: Par, t: number, ko: number, r: () => number, trace: Trace | null = null) {
  const k = T[i], chase = i === 1, target = chase ? T[0].runs + 1 : 0; k.runs = k.wk = k.balls = k.ppR = k.ppW = k.ppB = k.ppF = k.dR = k.dB = k.dots = 0; R.fill(0); B.fill(0); F4.fill(0); F6.fill(0); O.fill(0); cR.fill(0); cB.fill(0); cW.fill(0); cD.fill(0);
  const tt = t * 2 - 1, nb = X.bat.length; for (let j = 0; j < nb; j++) { const u = X.bat[j]; eb[j] = eff(u.p, j + 1) + u.f0 + u.f1 * tt + X.peak * tt; } for (let j = 0; j < Y.bowl.length; j++) { const u = Y.bowl[j]; wb[j] = bowlSkill(u.p) + u.f0 + u.f1 * tt + Y.peak * tt; }
  const mood = (L: Live) => L.lose >= 3 ? L.s.calm < 0 ? L.s.calm * .18 : L.s.calm > 0 ? 0 : -.06 : L.win >= 3 ? .05 : 0; const nerve = X.s.stage - Y.s.stage;
  // Everything that is the same for every ball of the innings, in units of a fifth of a run.
  const all = par.era + v.runs / 24 + homeBat * .115 + mood(X) - mood(Y) - (Y.s.tact - 2.5) * (ko ? .05 : .03) + (X.s.settled - Y.s.settled) * .005 - X.tired + Y.tired + (ko ? nerve * (ko === 2 ? .13 : .105) : 0) + (chase && !dew ? -.07 - Math.max(0, v.spin) * .1 : 0);
  const lift = (w: number, ph: number) => { const pace = Y.bowl[w].pace; return all - (wb[w] - par.bowl) * .046 - (pace ? v.pace * .22 : v.spin * .3) + (chase ? dew * (pace ? .5 : .82) : 0) + (pace ? ph === 1 ? .05 : -.03 : ph === 1 ? -.08 : ph === 2 ? .16 : .08); };
  const plan: Plan | null = trace ? { eb: X.bat.map((_, j) => (eb[j] - par.bat) * .04), fin: X.bat.map(u => u.fin), g: Array.from({ length: 20 }, (_, o) => lift(Y.over[o], o < 6 ? 0 : o < 15 ? 1 : 2)), era: par.era, bat: X.bat.map(u => u.p.id), bowl: Y.bowl.map(u => u.p.id) } : null; if (plan) trace!.plan.push(plan);
  let on = 0, off = 1, next = 2, need = target, swap = 0;
  for (let o = 0; o < 20; o++) {
    const ph = o < 6 ? 0 : o < 15 ? 1 : 2; let w = Y.over[o]; if (Y.cover >= 0 && w !== Y.cover) { if (o >= 6 && o < 16 && swap < 2 && cB[w] >= 12 && cR[w] * 6 > cB[w] * (15 - Y.s.tact * .6)) { w = Y.cover; swap++; } }
    let g0 = lift(w, ph); if (plan) plan.g[o] = g0;
    const left = 20 - o; let good = 0;
    while (good < 6) {
      const L = 10 - k.wk, a = push(ph, L, left, chase ? need * 6 / (120 - k.balls) : -1, par.era); if (chase && o >= 15 && a > -.3 && a < .7 && !ko) g0 += nerve * .003;
      const note = (n: number) => trace!.balls.push({ i, o, b: k.balls, bat: on, non: off, bowl: w, n, runs: k.runs, wk: k.wk });
      let u = r(); if (u < WIDE) { if (trace) note(-3); k.runs++; cR[w]++; if (ph === 0) k.ppR++; else if (ph === 2) k.dR++; if (chase && --need <= 0) return; continue; } u = (u - WIDE) / (1 - WIDE);
      const face = B[on], g = clamp(g0 + (eb[on] - par.bat) * .04 + (face < 5 ? -.34 : face > 22 ? .2 : 0) + (X.bat[on].fin ? ph === 2 ? .2 : ph === 0 ? -.1 : 0 : 0), -3.4, 3.4);
      aim(ph, g, a); const pw = Q[0], p0 = Q[1], p4 = Q[2], p6 = Q[3], p2 = Q[4]; let n = 1; if (u < pw) n = u < pw * .93 ? -1 : -2; else if ((u -= pw) < p0) n = 0; else if ((u -= p0) < p4) n = 4; else if ((u -= p4) < p6) n = 6; else if ((u -= p6) < p2) n = 2; if (trace) note(n);
      good++; k.balls++; B[on]++; cB[w]++; if (ph === 0) k.ppB++; else if (ph === 2) k.dB++;
      if (n < 0) { O[on] = 1; k.wk++; k.dots++; cD[w]++; if (n === -1) cW[w]++; if (ph === 0) k.ppW++; if (k.wk >= 10 || next >= nb) return; on = next++; if (chase && k.balls >= 120) return; continue; }
      if (!n) { k.dots++; cD[w]++; } else if (n >= 4) { if (n === 4) F4[on]++; else F6[on]++; if (ph === 0) k.ppF++; }
      if (n) { k.runs += n; R[on] += n; cR[w] += n; if (ph === 0) k.ppR += n; else if (ph === 2) k.dR += n; if (chase) { need -= n; if (need <= 0) return; } if (n === 1) { const q = on; on = off; off = q; } }
    }
    const q = on; on = off; off = q;
  }
}
const cardOf = (i: 0 | 1, X: Live, Y: Live): Innings => { const k = T[i]; return { team: X.s.code, runs: k.runs, wk: k.wk, balls: k.balls, bat: X.bat.map((u, j) => ({ id: u.p.id, r: R[j], b: B[j], f4: F4[j], f6: F6[j], out: !!O[j] })).filter((x, j) => x.b || x.out || j < 2), bowl: Y.bowl.map((u, j) => ({ id: u.p.id, b: cB[j], r: cR[j], w: cW[j], d: cD[j] })).filter(x => x.b), pp: [k.ppR, k.ppW, k.ppB, k.ppF], death: [k.dR, k.dB], dots: k.dots }; };

/** Plays one match. `ko` is 0 for the league, 1 for a playoff and 2 for the final. */
function play(A: Live, B_: Live, home: Code | null, par: Par, seed: number, t: number, ko: number, full: boolean): { win: Live; lose: Live; A1: boolean; m: Pick<Match, "toss" | "chose" | "dew" | "inns" | "tie" | "trace"> | null } {
  const r = mulberry(seed), v = home ? HOMES[home] : NEUTRAL; const tossA = r() < .5, wet = r() < v.dew, dew = wet ? .35 + r() * .65 : (r(), 0), read = r(); const W = tossA ? A : B_;
  // Most captains chase when dew is likely. The sharper ones call the weather right more often.
  const bowl = wet ? read < .72 + W.s.tact * .05 : read < .62 - W.s.tact * .04; const A1 = tossA ? !bowl : bowl; const X = A1 ? A : B_, Y = A1 ? B_ : A;
  const h = (L: Live) => !home ? 0 : L.s.code === home ? 1 : -1; let c1: Innings | null = null, c2: Innings | null = null; const even = .5 + (X.s.stage - Y.s.stage) * .06, trace: Trace | null = full && ko ? { balls: [], plan: [], even } : null;
  innings(0, X, Y, v, dew, h(X), par, t, ko, r, trace); if (full) c1 = cardOf(0, X, Y); innings(1, Y, X, v, dew, h(Y), par, t, ko, r, trace); if (full) c2 = cardOf(1, Y, X);
  const tie = T[0].runs === T[1].runs; const first = tie ? r() < even : T[0].runs > T[1].runs; const win = first ? X : Y;
  return { win, lose: win === X ? Y : X, A1, m: full ? { toss: W.s.code, chose: bowl ? "bowl" : "bat", dew, inns: [c1!, c2!], ...(tie ? { tie } : {}), ...(trace ? { trace } : {}) } : null };
}

/* ---------- the season ---------- */
export interface Row { code: Code; p: number; w: number; l: number; pts: number; nrr: number; home: number; form: string }
export interface PhaseRow { code: Code; /** Powerplay wickets a game, death economy, balls per powerplay boundary, death strike rate, dot balls bowled minus faced a game. */ ppW: number; deathEco: number; ppBoundary: number; deathSr: number; dots: number; rank: [number, number, number, number]; top3: number }
export interface Best { id: string; team: Code; n: number; sub: string }
export interface SeasonSim { run: number; table: Row[]; matches: Match[]; playoffs: Match[]; champion: Code; runnerUp: Code; orange: Best[]; purple: Best[]; mvp: Best | null; phases: Record<string, PhaseRow>; sides: Partial<Record<Code, Side>>; /** Where things stood after the league and before the final, to work out the chances from there. */ after: Stand; before: Stand; /** Players' season figures. */ bat: Map<string, { r: number; b: number; o: number; m: number; hi: number; f6: number }>; bowl: Map<string, { w: number; b: number; r: number; m: number }> }

/** Who plays whom and where. Everyone gets fourteen games, seven of them at home. */
export function fixtures(codes: Code[], seed: number): [Code, Code][] {
  const r = mulberry(hash(seed, "fixtures")); const c = [...codes]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } const g: [Code, Code][] = [];
  if (c.length === 10) { for (const [a, b] of [[0, 5], [5, 10]]) for (let i = a; i < b; i++) for (let j = a; j < b; j++) if (i !== j) g.push([c[i], c[j]]); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const k = (j - i + 5) % 5, X = c[i], Y = c[5 + j]; if (k === 0) g.push([X, Y], [Y, X]); else if (k <= 2) g.push([X, Y]); else g.push([Y, X]); } }
  else for (let i = 0; i < c.length; i++) for (let j = 0; j < c.length; j++) if (i !== j) g.push([c[i], c[j]]);
  // Spread the games out, so everyone has played about as many at any point in the season.
  const pool = g.map(x => ({ x, k: r() })).sort((a, b) => a.k - b.k).map(o => o.x), out: [Code, Code][] = [], n = new Map(c.map(x => [x, 0])), last = new Map(c.map(x => [x, -9]));
  while (pool.length) { let bi = 0, bv = 1e9; pool.forEach(([a, b], i) => { const v = n.get(a)! + n.get(b)! + Math.max(n.get(a)!, n.get(b)!) * 2 + (out.length - last.get(a)! < 2 ? 3 : 0) + (out.length - last.get(b)! < 2 ? 3 : 0); if (v < bv) { bv = v; bi = i; } }); const m = pool.splice(bi, 1)[0]; for (const x of m) { n.set(x, n.get(x)! + 1); last.set(x, out.length); } out.push(m); }
  return out;
}
/** Draws a player's form for the year, and whether and when he gets hurt. */
function unit(p: Player, S: number, side: Side): Unit {
  const h = mix(hash(p.id), S); let a = h; const u = () => { a = mix(a, 0x9e3779b9); return a / U; }; const g = () => (u() + u() + u() - 1.5) * 2; const f0 = g() * 2.8, f1 = g() * 2.4; const hit = u() < (isPace(p) && bowls(p) ? .15 : .09), at = Math.floor(u() * 14), len = 3 + Math.floor(u() * 5); const early = side.hurt[p.id] ?? 0;
  return { p, h, pace: isPace(p), fin: slotOf(p) === "F", f0, f1, from: hit ? at : 99, to: hit ? at + len : 0, early };
}
/** The side as picked, with everyone fit. */
function live(s: Side, S: number): Live {
  const m = new Map<string, Unit>(); const u = (p: Player) => { let x = m.get(p.id); if (!x) m.set(p.id, x = unit(p, S, s)); return x; }; const bat = s.bat.map(u), names = [...new Set(s.overs)]; if (s.cover && !names.includes(s.cover)) names.push(s.cover); const bowl = names.map(u); const over = new Int8Array(20); for (let i = 0; i < 20; i++) over[i] = Math.max(0, names.indexOf(s.overs[i])); const bench = s.bench.map(u); let hurt = false; for (const x of m.values()) if (x.from < 99 || x.early) hurt = true;
  let a = mix(hash(s.code, "peak"), S); const q = () => { a = mix(a, 0x9e3779b9); return a / U; }; return { s, bat, bowl, over, bench, hurt, cover: s.cover ? names.indexOf(s.cover) : -1, lose: 0, win: 0, played: 0, tired: 0, peak: (q() + q() + q() - 1.5) * 1.8 };
}
/** Fills the places of anyone injured for this game with the best cover on the bench. */
function fit(L: Live, g: number): { L: Live; out: string[] } {
  if (!L.hurt) return { L, out: [] }; const isOut = (u: Unit) => g < u.early || (g >= u.from && g < u.to); const gone = [...new Set([...L.bat, ...L.bowl])].filter(isOut); if (!gone.length) return { L, out: [] };
  const bat = [...L.bat], bowl = [...L.bowl], spare = L.bench.filter(u => !isOut(u)); const out: string[] = [];
  for (const x of gone) {
    const i = bat.indexOf(x), j = bowl.indexOf(x); let ov = 0; if (j >= 0) for (let k = 0; k < 20; k++) if (L.over[k] === j) ov++; const os = osOf(bat.map(u => u.p)) - (i >= 0 ? x.p.os : 0), osB = osOf([...new Set([...bowl, ...bat.filter(u => !bowl.includes(u))])].map(u => u.p)) - x.p.os; let bi = -1, bv = -1e9;
    for (let k = 0; k < spare.length; k++) { const p = spare[k].p; if (p.os && (os >= 4 || osB >= 4)) continue; const v = (i >= 0 ? BALLS[i] * .012 * eff(p, i + 1) : 0) + (j >= 0 ? (ov || 1) * .085 * bowlSkill(p) : 0) + (x.p.role === "WK" && p.role === "WK" ? 1.5 : 0); if (v > bv) { bv = v; bi = k; } }
    if (bi < 0) continue; const y = spare.splice(bi, 1)[0]; if (i >= 0) bat[i] = y; if (j >= 0) bowl[j] = y; out.push(x.p.id);
  }
  return { L: { ...L, bat, bowl }, out };
}
/** What an average batter and bowler look like this year, so scores match the real season whatever the squads are. */
function parOf(sides: Side[], season: number): Par {
  let b = 0, bn = 0, w = 0, wn = 0; for (const s of sides) { s.bat.forEach((p, i) => { b += eff(p, i + 1) * BALLS[i]; bn += BALLS[i]; }); for (const p of s.overs) { w += bowlSkill(p); wn++; } } return { bat: b / bn, bowl: w / wn, era: .16 + ((RATE[season] ?? 9.88) - 9.88) * .5 };
}
const RUNBOOK = { league: 14 };
export interface Entry { sides: Side[]; seed: number; season: number }
/** Everything a season needs. Same entry and run number, same season on every device. */
export function entry(data: SeasonData, s: GameState, picks: Partial<Record<Code, XiPick | null>> = s.post?.picks ?? {}, hurt: Record<string, number> = s.post?.hurt ?? {}): Entry { return { sides: s.codes.map(c => sideOf(data, c, s.teams[c]!.squad, picks[c], hurt, s.post ? s.post.people.includes(c) : s.cfg.seats[c]?.kind === "human")), seed: s.cfg.seed, season: data.season }; }
const gamesMemo = new Map<string, [Code, Code][]>();
const gamesOf = (e: Entry) => { const k = e.seed + e.sides.map(s => s.code).join(); let g = gamesMemo.get(k); if (!g) { if (gamesMemo.size > 20) gamesMemo.clear(); gamesMemo.set(k, g = fixtures(e.sides.map(s => s.code), e.seed)); } return g; };

interface Acc { code: Code; p: number; w: number; pts: number; rf: number; bf: number; ra: number; ba: number; home: number; form: string; ppW: number; dR: number; dB: number; ppB: number; ppF: number; sR: number; sB: number; dots: number }
/** The sides as they stood at one point of a season, with their form and injuries. */
export interface Stand { L: Map<Code, Live>; who: Code[]; par: Par }
const freeze = (L: Map<Code, Live>, who: Code[], par: Par): Stand => ({ L: new Map(who.map(c => [c, { ...L.get(c)! }])), who, par });
/** Two sides meet. Injured players are replaced and the result goes into each side's run of wins or losses. */
function meet(LA: Live, LB: Live, home: Code | null, par: Par, seed: number, ko: number, full: boolean) {
  const fa = fit(LA, LA.played), fb = fit(LB, LB.played); const t = ko ? 1.05 : (LA.played + LB.played) / (2 * RUNBOOK.league); const g = play(fa.L, fb.L, home, par, seed, t, ko, full); const aWon = g.win.s.code === LA.s.code, W = aWon ? LA : LB, X = aWon ? LB : LA; LA.played++; LB.played++; W.win++; W.lose = 0; X.lose++; X.win = 0; return { g, fa, fb, win: W.s.code, lose: X.s.code };
}
/** The four playoff matches. `one` plays a match and says who won. */
function knock<R extends { win: Code; lose: Code }>(L: Map<Code, Live>, [t1, t2, t3, t4]: Code[], one: (a: Code, b: Code, name: string, ko: number) => R, last?: (a: Code, b: Code) => void): R {
  const q1 = one(t1, t2, "Qualifier 1", 1), el = one(t3, t4, "Eliminator", 1); L.get(el.win)!.tired = .1; const q2 = one(q1.lose, el.win, "Qualifier 2", 1); if (q2.win === el.win) L.get(q2.win)!.tired = .24; last?.(q1.win, q2.win); return one(q1.win, q2.win, "Final", 2);
}
/** Each side's chance of the title from here, playing what is left `n` times. `from` lets the work be done in parts. */
export function chanceFrom(x: Stand, S: number, n = 400, from = 0): Partial<Record<Code, number>> {
  const won = new Map<Code, number>(); for (let i = from; i < from + n; i++) { const L = freeze(x.L, x.who, x.par).L; let k = 0; const one = (a: Code, b: Code, name: string, ko: number) => meet(L.get(a)!, L.get(b)!, null, x.par, mix(mix(S, i + 1), hash(name, a, b, k++)), ko, false); const w = (x.who.length === 2 ? one(x.who[0], x.who[1], "Final", 2) : knock(L, x.who, one)).win; won.set(w, (won.get(w) ?? 0) + 1); } return Object.fromEntries(x.who.map(c => [c, (won.get(c) ?? 0) / n]));
}
/** `S` draws form and injuries. `B` draws what happens on the field, and is the same number unless the same form is played again. */
function run(e: Entry, S: number, full: boolean, B = S) {
  const par = parOf(e.sides, e.season), L = new Map<Code, Live>(), acc = new Map<Code, Acc>(); for (const s of e.sides) { L.set(s.code, live(s, S)); acc.set(s.code, { code: s.code, p: 0, w: 0, pts: 0, rf: 0, bf: 0, ra: 0, ba: 0, home: 0, form: "", ppW: 0, dR: 0, dB: 0, ppB: 0, ppF: 0, sR: 0, sB: 0, dots: 0 }); }
  const games = gamesOf(e), matches: Match[] = []; let n = 0;
  const one = (a: Code, b: Code, home: Code | null, name: string, ko: number) => {
    const { g, fa, fb, win, lose } = meet(L.get(a)!, L.get(b)!, home, par, mix(B, hash(name, a, b, n)), ko, full); n++;
    if (g.m) { const [i1, i2] = g.m.inns; const text = g.m.tie ? "in the Super Over" : i1.team === win ? `by ${i1.runs - i2.runs} ${i1.runs - i2.runs === 1 ? "run" : "runs"}` : `by ${10 - i2.wk} ${i2.wk === 9 ? "wicket" : "wickets"}`; const out = { ...(fa.out.length ? { [a]: fa.out } : {}), ...(fb.out.length ? { [b]: fb.out } : {}) }; matches.push({ n, name, a, b, home, ...g.m, win, text, star: starOf(g.m.inns, win), ...(fa.out.length || fb.out.length ? { out } : {}) }); }
    return { win, lose, A1: g.A1 };
  };
  for (const [a, b] of games) {
    const g = one(a, b, a, "League", 0); const A = acc.get(a)!, B2 = acc.get(b)!, [f, s2] = g.A1 ? [A, B2] : [B2, A]; const x = T[0], y = T[1]; A.p++; B2.p++; const W = g.win === a ? A : B2; W.w++; W.pts += 2; if (g.win === a) A.home++; A.form += g.win === a ? "W" : "L"; B2.form += g.win === b ? "W" : "L";
    const xb = x.wk >= 10 ? 120 : x.balls, yb = y.wk >= 10 ? 120 : y.balls; f.rf += x.runs; f.bf += xb; s2.ra += x.runs; s2.ba += xb; s2.rf += y.runs; s2.bf += yb; f.ra += y.runs; f.ba += yb;
    if (full) for (const [bat, bowl, k] of [[f, s2, x], [s2, f, y]] as const) { bowl.ppW += k.ppW; bowl.dR += k.dR; bowl.dB += k.dB; bat.ppB += k.ppB; bat.ppF += k.ppF; bat.sR += k.dR; bat.sB += k.dB; bowl.dots += k.dots; bat.dots -= k.dots; }
  }
  const nrr = (q: Acc) => q.rf * 6 / Math.max(1, q.bf) - q.ra * 6 / Math.max(1, q.ba); const table = [...acc.values()].sort((a, b) => b.pts - a.pts || nrr(b) - nrr(a) || (a.code < b.code ? -1 : 1));
  const four = table.slice(0, 4).map(x => x.code), after = full ? freeze(L, four, par) : null; let before: Stand | null = null; const fin = knock(L, four, (a, b, name, ko) => one(a, b, null, name, ko), (a, b) => { if (full) before = freeze(L, [a, b], par); });
  return { table, nrr, matches, champion: fin.win, runnerUp: fin.lose, four, after, before: before as Stand | null };
}
/** The table after these league games, in order. */
export function standings(codes: Code[], games: Match[]): Row[] {
  const m = new Map(codes.map(c => [c, { code: c, p: 0, w: 0, l: 0, pts: 0, nrr: 0, home: 0, form: "", rf: 0, bf: 0, ra: 0, ba: 0 }])); for (const g of games) { const [x, y] = g.inns; for (const [i, o] of [[x, y], [y, x]]) { const r = m.get(i.team)!, won = g.win === i.team; r.p++; if (won) { r.w++; r.pts += 2; if (g.home === i.team) r.home++; } else r.l++; r.form += won ? "W" : "L"; r.rf += i.runs; r.bf += i.wk >= 10 ? 120 : i.balls; r.ra += o.runs; r.ba += o.wk >= 10 ? 120 : o.balls; } }
  return [...m.values()].map(({ rf, bf, ra, ba, ...r }) => ({ ...r, nrr: rf * 6 / Math.max(1, bf) - ra * 6 / Math.max(1, ba) })).sort((a, b) => b.pts - a.pts || b.nrr - a.nrr || (a.code < b.code ? -1 : 1));
}
/** Runs and wickets put on one scale, for the player of the match and the season's best. */
const batPts = (x: BatLine) => x.r + (x.r - x.b * 1.45) * .55, bowlPts = (x: BowlLine) => x.w * 21 + (x.b * 1.5 - x.r) * .7;
function starOf(inns: [Innings, Innings], win: Code): string {
  const v = new Map<string, number>(); for (const i of inns) { for (const x of i.bat) v.set(x.id, (v.get(x.id) ?? 0) + batPts(x) * (i.team === win ? 1.15 : .8)); for (const x of i.bowl) v.set(x.id, (v.get(x.id) ?? 0) + bowlPts(x) * (i.team === win ? .8 : 1.15)); } let best = "", top = -1e9; for (const [k, x] of v) if (x > top) { top = x; best = k; } return best;
}
export const seedOf = (e: Entry, k: string, n: number) => hash(e.seed, k, n);
/** Plays season number `n` with these sides, with full scorecards. */
export function playSeason(e: Entry, n: number): SeasonSim {
  const o = run(e, seedOf(e, "season", n), true); const bat: SeasonSim["bat"] = new Map(), bowl: SeasonSim["bowl"] = new Map(), team = new Map<string, Code>(), pts = new Map<string, number>(); const add = (id: string, v: number) => pts.set(id, (pts.get(id) ?? 0) + v);
  for (const m of o.matches) for (const i of m.inns) { const other = i.team === m.a ? m.b : m.a; for (const x of i.bat) { const q = bat.get(x.id) ?? { r: 0, b: 0, o: 0, m: 0, hi: 0, f6: 0 }; q.r += x.r; q.b += x.b; q.o += x.out ? 1 : 0; q.m++; q.hi = Math.max(q.hi, x.r); q.f6 += x.f6; bat.set(x.id, q); team.set(x.id, i.team); add(x.id, batPts(x)); } for (const x of i.bowl) { const q = bowl.get(x.id) ?? { w: 0, b: 0, r: 0, m: 0 }; q.w += x.w; q.b += x.b; q.r += x.r; q.m++; bowl.set(x.id, q); team.set(x.id, other); add(x.id, bowlPts(x)); } }
  const orange = [...bat].sort((a, b) => b[1].r - a[1].r || a[1].b - b[1].b).slice(0, 5).map(([id, q]) => ({ id, team: team.get(id)!, n: q.r, sub: `strike rate ${Math.round(q.r / Math.max(1, q.b) * 100)}` })), purple = [...bowl].sort((a, b) => b[1].w - a[1].w || a[1].r / a[1].b - b[1].r / b[1].b).slice(0, 5).map(([id, q]) => ({ id, team: team.get(id)!, n: q.w, sub: `${(q.r * 6 / q.b).toFixed(2)} an over` })); const mv = [...pts].sort((a, b) => b[1] - a[1])[0];
  const ph = o.table.map(q => ({ code: q.code, ppW: q.ppW / q.p, deathEco: q.dR * 6 / Math.max(1, q.dB), ppBoundary: q.ppB / Math.max(1, q.ppF), deathSr: q.sR * 100 / Math.max(1, q.sB), dots: q.dots / q.p, rank: [0, 0, 0, 0] as [number, number, number, number], top3: 0 }));
  ([["ppW", -1], ["deathEco", 1], ["ppBoundary", 1], ["deathSr", -1]] as const).forEach(([k, d], i) => [...ph].sort((a, b) => (a[k] - b[k]) * d).forEach((x, j) => { x.rank[i] = j + 1; if (j < 3) x.top3++; }));
  return { run: n, table: o.table.map(q => ({ code: q.code, p: q.p, w: q.w, l: q.p - q.w, pts: q.pts, nrr: o.nrr(q), home: q.home, form: q.form })), matches: o.matches.filter(m => m.name === "League"), playoffs: o.matches.filter(m => m.name !== "League"), champion: o.champion, runnerUp: o.runnerUp, orange, purple, mvp: mv ? { id: mv[0], team: team.get(mv[0])!, n: Math.round(mv[1]), sub: "" } : null, phases: Object.fromEntries(ph.map(x => [x.code, x])), sides: Object.fromEntries(e.sides.map(s => [s.code, s])), after: o.after!, before: o.before!, bat, bowl };
}

/* ---------- the odds: hundreds of seasons, to tell a better side from a lucky one ---------- */
export interface Odds { n: number; title: Partial<Record<Code, number>>; four: Partial<Record<Code, number>>; wins: Partial<Record<Code, number>> }
/** Plays many seasons a few at a time. With `year`, form and injuries stay as they were in that season and only the matches are played again. The luck is the same for every entry of a game, so two sides can be compared fairly. */
export function oddsJob(e: Entry, n = 400, year = 0) {
  const t = new Map<Code, number>(), f = new Map<Code, number>(), w = new Map<Code, number>(); let i = 0; const up = (m: Map<Code, number>, c: Code, v: number) => m.set(c, (m.get(c) ?? 0) + v);
  return { /** Plays up to `k` more seasons. True when finished. */ step(k: number) { for (const to = Math.min(n, i + k); i < to; i++) { const B = seedOf(e, "odds", i), o = run(e, year ? seedOf(e, "season", year) : B, false, B); up(t, o.champion, 1); for (const c of o.four) up(f, c, 1); for (const q of o.table) up(w, q.code, q.w); } return i >= n; },
    get(): Odds { const by = (m: Map<Code, number>) => Object.fromEntries(e.sides.map(s => [s.code, (m.get(s.code) ?? 0) / Math.max(1, i)])); return { n: i, title: by(t), four: by(f), wins: by(w) }; } };
}
export function odds(e: Entry, n = 400): Odds { const j = oddsJob(e, n); j.step(n); return j.get(); }
export const entryKey = (e: Entry) => `${e.seed}#${e.sides.map(s => s.key).join("#")}`;
export { batSkill };
