// Tells the story of a playoff match from its balls: each side's chance before every delivery, and the passage that swung it most.
//
// The chance is worked out, not played out. From the last ball backwards, every score a side could be on gets the chance of
// winning from there, using the same ball odds the match was played with. Only + - * / are used, so every device agrees.
import { aim, push, Q, WIDE, type Ball, type Match, type Plan, type SeasonSim, type Trace } from "./season.ts";
import type { Code } from "./types.ts";

const N = 330, BIG = N + 1, cl = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
type Layer = Float64Array; const layer = (): Layer => new Float64Array(121 * BIG);
/** How good the pair in the middle is likely to be once `k` wickets are down: the next one in, and somebody who has lasted. */
const pairOf = (p: Plan, k: number): [number, number] => { const mixed = (f: (j: number) => number) => .5 * f(Math.min(k + 1, 10)) + .3 * f(k) + .2 * f(Math.max(0, k - 1)); return [mixed(j => p.eb[j] ?? p.eb[p.eb.length - 1]), mixed(j => p.fin[j] ? 1 : 0)]; };
const NEW = -.07;
const edge = (p: Plan, b: number, eb: number, fin: number) => { const o = Math.floor(b / 6); return cl(p.g[o] + eb + (o >= 15 ? .2 : o < 6 ? -.1 : 0) * fin, -3.4, 3.4); };
const phase = (b: number) => b < 36 ? 0 : b < 90 ? 1 : 2;

/** Chances with `k` wickets down for a known or likely pair. `down` is the layer with one more wicket gone. `end` is the value when the innings is over. */
function solve(p: Plan, k: number, chase: boolean, down: Layer | null, end: Float64Array, two: [number, number][]): Layer[] {
  const V = two.map(layer), L = 10 - k, one = two.length === 1; for (const v of V) for (let x = 0; x <= N; x++) v[120 * BIG + x] = end[x];
  for (let b = 119; b >= 0; b--) {
    const ph = phase(b), left = 20 - Math.floor(b / 6), turn = (b + 1) % 6 === 0, at = b * BIG, up = at + BIG;
    for (let s = 0; s < two.length; s++) {
      const g = edge(p, b, two[s][0], two[s][1]), v = V[s], same = V[one ? 0 : turn ? 1 - s : s], other = V[one ? 0 : turn ? s : 1 - s];
      if (chase) {
        v[at] = 1; for (let x = 1; x <= N; x++) { aim(ph, g, push(ph, L, left, x * 6 / (120 - b), p.era)); const w = Q[0], z = Q[1], f = Q[2], h = Q[3], t = Q[4]; const on = w * (down ? down[up + x] : end[x]) + z * same[up + x] + (1 - w - z - f - h - t) * other[up + x - 1] + t * (x > 2 ? same[up + x - 2] : 1) + f * (x > 4 ? same[up + x - 4] : 1) + h * (x > 6 ? same[up + x - 6] : 1); v[at + x] = WIDE * v[at + x - 1] + (1 - WIDE) * on; }
      } else {
        aim(ph, g, push(ph, L, left, -1, p.era)); const w = Q[0], z = Q[1], f = Q[2], h = Q[3], t = Q[4], q = 1 - w - z - f - h - t; const c = (x: number) => x > N ? N : x;
        for (let x = N; x >= 0; x--) { const on = w * (down ? down[up + x] : end[x]) + z * same[up + x] + q * other[up + c(x + 1)] + t * same[up + c(x + 2)] + f * same[up + c(x + 4)] + h * same[up + c(x + 6)]; v[at + x] = WIDE * (x < N ? v[at + x + 1] : 1) + (1 - WIDE) * on; }
      }
    }
  }
  return V;
}
/** Every likely state of an innings, by wickets down. */
function base(p: Plan, chase: boolean, end: Float64Array): Layer[] { const out: Layer[] = []; for (let k = 9; k >= 0; k--) out[k] = solve(p, k, chase, out[k + 1] ?? null, end, [pairOf(p, k)])[0]; return out; }

/** The chance of `win` before every ball of the match, and 1 at the end. */
export function curve(m: Match): number[] {
  const t = m.trace!, [p1, p2] = t.plan, chase = new Float64Array(BIG), first = new Float64Array(BIG); chase[0] = 1; chase[1] = 1 - t.even; const second = base(p2, true, chase), open = solve(p2, 0, true, second[1], chase, [[p2.eb[0] + NEW, +p2.fin[0]], [p2.eb[1] + NEW, +p2.fin[1]]]); for (let x = 0; x <= N; x++) first[x] = x < N ? 1 - open[0][x + 1] : 1;
  const one = base(p1, false, first); const known = new Map<string, { V: Layer[]; x: number }>(); const faced = [new Map<number, number>(), new Map<number, number>()];
  const out = t.balls.map(q => {
    const p = t.plan[q.i], key = `${q.i}/${q.wk}`; let l = known.get(key); if (!l) { const set = (j: number): [number, number] => [p.eb[j] + ((faced[q.i].get(j) ?? 0) >= 12 ? .12 : NEW), +p.fin[j]]; known.set(key, l = { x: q.bat, V: solve(p, q.wk, q.i === 1, (q.i ? second : one)[q.wk + 1] ?? null, q.i ? chase : first, [set(q.bat), set(q.non)]) }); }
    if (q.n !== -3) faced[q.i].set(q.bat, (faced[q.i].get(q.bat) ?? 0) + 1); const x = q.i ? t.balls.length ? target(t) - q.runs : 0 : q.runs; const v = l.V[q.bat === l.x ? 0 : 1][q.b * BIG + Math.min(N, x)]; return (q.i === 1) === (m.win === m.inns[1].team) ? v : 1 - v;
  });
  return [...out, 1];
}
const target = (t: Trace) => { let r = 0; for (let j = t.balls.length - 1; j >= 0; j--) if (t.balls[j].i === 0) { const q = t.balls[j]; r = q.runs + gain(q); break; } return r + 1; };
/** Runs a ball adds to the total. */
export const gain = (q: Ball) => q.n === -3 ? 1 : Math.max(0, q.n);

/* ---------- the passage that swung it ---------- */
export interface Moment { /** Balls `from` up to, not including, `to`. */ from: number; to: number; /** The winner's chance before and after. */ p0: number; p1: number; over: number; /** Where the match stood. */ state: string; /** What happened. */ text: string }
export interface Tale { m: Match; p: number[]; /** The first ball of the second innings. */ half: number; moment: Moment; /** The winner's lowest chance and where the match stood then. */ low: { p: number; at: number; state: string } }
type Name = (id: string) => string;
export const ord = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th");
const num = (n: number) => ["no", "one", "two", "three", "four", "five", "six"][n] ?? String(n), many = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const balls = (n: number) => `${num(n)} ball${n === 1 ? "" : "s"}`;
const join = (l: string[]) => l.length < 2 ? l.join() : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
const overs = (b: number) => b % 6 ? `${Math.floor(b / 6)}.${b % 6} overs` : many(b / 6, "over");
/** Where the match stood before this ball. */
export function stateOf(m: Match, q: Ball): string { const side = m.inns[q.i].team; if (q.i) return `${side} needed ${target(m.trace!) - q.runs} from ${many(120 - q.b, "ball")} with ${many(10 - q.wk, "wicket")} left`; return q.b ? `${side} were ${q.runs} for ${q.wk} after ${overs(q.b)}` : `${side} were just starting out`; }
/** Finds the few balls that did most for the side that won. Short passages are preferred to long ones. */
export function tale(m: Match, name: Name): Tale {
  const p = curve(m), B = m.trace!.balls, half = B.findIndex(q => q.i === 1), late = B.length; const even = m.win === m.inns[0].team ? m.trace!.even : 1 - m.trace!.even; if (m.tie) p[late] = even;
  let best = { from: 0, to: 1, v: -9 }; for (let a = 0; a < late; a++) { const mine = m.inns[B[a].i].team === m.win; for (let z = a; z < late && B[z].i === B[a].i && B[z].o === B[a].o; z++) { if (mine ? B[z].n === -1 || B[z].n === -2 : B[z].n >= 4) break; const v = p[z + 1] - p[a] - .02 * (z - a); if (v > best.v) best = { from: a, to: z + 1, v }; } }
  let lo = 0; p.forEach((x, i) => { if (x < p[lo] && i < late) lo = i; }); const low = { p: p[lo], at: lo, state: stateOf(m, B[lo]) }; if (!m.tie) return { m, p, half, low, moment: tell(m, p, best.from, best.to, name) };
  // Level scores: the Super Over itself can be the biggest swing.
  const state = `${m.inns[0].team} and ${m.inns[1].team} were level on ${m.inns[0].runs}`; if (even < low.p) Object.assign(low, { p: even, at: late, state }); const won: Moment = { from: late, to: late + 1, p0: even, p1: 1, over: 20, state, text: `${m.win} won the Super Over` };
  return { m, p: [...p, 1], half, low, moment: 1 - even > best.v ? won : tell(m, p, best.from, best.to, name) };
}
function tell(m: Match, p: number[], from: number, to: number, name: Name): Moment {
  const all = m.trace!.balls, B = all.slice(from, to), q = B[0], z = B[B.length - 1], plan = m.trace!.plan[q.i], bat = (j: number) => name(plan.bat[j]), arm = name(plan.bowl[q.bowl]), side = m.inns[q.i].team, legal = B.filter(x => x.n !== -3).length, wide = B.length - legal, R = B.reduce((a, x) => a + gain(x), 0);
  const over = all.filter(x => x.i === q.i && x.o === q.o), ends = to === all.length, last = ends && z.b === 119 && z.n !== -3, left = many(z.n === -3 ? 120 - z.b : 119 - z.b, "ball"), where = `in the ${ord(q.o + 1)} over`; let text: string;
  if (side === m.win) {
    const hit = B.filter(x => x.n >= 4), who = [...new Set(hit.map(x => x.bat))], row = hit.length > 1 && all.indexOf(hit[hit.length - 1]) - all.indexOf(hit[0]) === hit.length - 1, more = over.filter(x => x.n >= 4).length > hit.length ? `, which went for ${over.reduce((a, x) => a + gain(x), 0)}` : ""; const kind = (n: number, one: boolean) => n === 6 ? one ? "six" : "sixes" : one ? "four" : "fours";
    if (B.length === 1) text = q.n === -3 ? `${arm} bowled a wide ${where}` : last ? `${bat(q.bat)} ${q.n >= 4 ? `hit a ${kind(q.n, true)}` : `took ${many(q.n, "run")}`} off the final ball from ${arm}` : `${bat(q.bat)} ${q.n >= 4 ? `hit a ${kind(q.n, true)}` : `took ${many(q.n, "run")}`} off ${arm} ${where}`;
    else if (who.length === 1) { const same = hit.every(x => x.n === hit[0].n); const say = hit.length === 1 ? `a ${kind(hit[0].n, true)}` : same ? row && hit.length === 2 ? `back-to-back ${kind(hit[0].n, false)}` : `${num(hit.length)} ${kind(hit[0].n, false)}${row ? " in a row" : ""}` : `${join(hit.map(x => String(x.n)))}${row ? " off successive balls" : ""}`; text = `${bat(who[0])} hit ${say} ${say.endsWith("balls") ? "from" : "off"} ${arm} ${where}`; }
    else if (who.length > 1 && !wide) text = `${join(who.map(bat))} took ${many(R, "run")} off ${balls(legal)} from ${arm} ${where}`;
    else if (!legal) text = `${arm} bowled ${num(B.length)} wides ${where}`;
    else text = `${side} took ${many(R, "run")} off ${balls(legal)} from ${arm} ${where}${wide ? `, ${num(wide)} of them ${wide === 1 ? "a wide" : "wides"}` : ""}`;
    if (!ends) text += more; else if (m.tie) text += `${more}, and that forced a Super Over`;
    else if (B.length === 1) text += last ? ", and won it" : `, and that won it with ${left} left`;
    else if (z.n >= 4) text += last ? who.length === 1 ? hit.length > 1 ? ", the last of them off the final ball" : ", off the final ball" : ", and won it off the final ball" : `, and it was over with ${left} left`;
    else text += `, and ${z.n === -3 ? "a wide" : z.n === 1 ? "a single" : `${num(z.n)} more`} ${last ? "off the final ball won it" : `won it with ${left} left`}`;
  } else {
    const out = B.filter(x => x.n === -1 || x.n === -2), gone = out.map(x => { const l = all.slice(0, all.indexOf(x) + 1).filter(y => y.i === x.i && y.bat === x.bat && y.n !== -3); return { x, r: l.reduce((a, y) => a + Math.max(0, y.n), 0), b: l.length, n: bat(x.bat) }; }), by = gone.filter(g => g.x.n === -1), ran = gone.filter(g => g.x.n === -2), score = (g: typeof gone[0]) => g.r >= 25 ? `${g.r} off ${many(g.b, "ball")}` : String(g.r);
    // From the first wicket to the last, not the whole passage.
    const span = out.length ? balls(out[out.length - 1].b - out[0].b + 1) : "", w = over.filter(x => x.n === -1 || x.n === -2).length, more = w > out.length ? `, ${out.length === 1 ? "one" : `${num(out.length)}`} of ${num(w)} wickets in the over` : "", quiet = many(R, "run");
    if (by.length === 1 && !ran.length) text = `${arm} got ${by[0].n} out for ${score(by[0])} ${where}${more}`;
    else if (by.length > 1 && !ran.length) text = `${arm} took ${num(by.length)} wickets in ${span} ${where}: ${join(by.map(g => `${g.n} for ${score(g)}`))}`;
    else if (ran.length === 1 && !by.length) text = `${ran[0].n} was run out for ${score(ran[0])} ${where}${more}`;
    else if (out.length) text = `${side} lost ${num(gone.length)} wickets in ${span} ${where}: ${join(gone.map(g => `${g.n} for ${score(g)}`))}`;
    else if (legal === 1 && B.length === 1) text = R ? `${arm} gave away only ${quiet} off the ${last ? "final" : "next"} ball${last ? "" : `, ${where}`}` : last ? `${arm} bowled a dot with the final ball` : `${arm} bowled a dot ball ${where}`;
    else text = R ? `${arm} gave away only ${quiet} off ${balls(legal)} ${where}` : `${arm} bowled ${num(legal)} dot balls in a row ${where}`;
    if (ends && q.i === 1) text += m.tie ? ", and that forced a Super Over" : m.inns[1].wk >= 10 ? ", and that was the last wicket" : `, and ${side} finished ${many(m.inns[0].runs - m.inns[1].runs, "run")} short`;
  }
  return { from, to, p0: p[from], p1: p[to], over: q.o, state: stateOf(m, q), text };
}

/** A swing big enough to be called the turning point. Smaller ones are only the biggest moment of the match. */
export const TURN = .25;
export const swing = (t: Tale) => t.moment.p1 - t.moment.p0;
/** How a match without a turning point was won. */
export function steady(t: Tale): string { const n = t.p.length - 1, ahead = t.p.slice(0, n).filter(v => v > .5).length / n; return ahead >= .7 ? `${t.m.win} were ahead for most of the match` : "It was won bit by bit, not in one moment"; }
/** The toss, and the dew if there was a lot of it. */
export const tossOf = (m: Match) => `${m.toss} won the toss and chose to ${m.chose}${m.dew > .5 ? ", with heavy dew expected" : ""}.`;

/** The passage that did most for the champions: in the final if it turned there, otherwise in an earlier knockout they won. A side that loses Qualifier 1 gets a second chance, so that match counts for less. */
export function turning(tales: Tale[], c: Code): Tale { const fin = tales[3], of = (t: Tale) => swing(t) * (t.m.name === "Qualifier 1" ? .6 : t === fin ? 1 : .85); if (swing(fin) >= TURN) return fin; const top = tales.filter(t => t.m.win === c).sort((a, b) => of(b) - of(a))[0]; return swing(top) >= TURN && of(top) > of(fin) + .08 ? top : fin; }

/* ---------- why it happened ---------- */
export const stageName = (m: Match) => m.name === "Final" ? "the final" : m.name === "Eliminator" ? "the Eliminator" : m.name;
export const foe = (m: Match, c: Code) => m.a === c ? m.b : m.a;
const lostAt = (sim: SeasonSim, c: Code) => [...sim.playoffs].reverse().find(m => (m.a === c || m.b === c) && m.win !== c);
/** How a season ended for a side that did not win it. */
export function fate(sim: SeasonSim, c: Code): string { const i = sim.table.findIndex(r => r.code === c), m = lostAt(sim, c); return m && i < 4 ? `finished ${ord(i + 1)} and lost ${stageName(m)} to ${m.win} ${m.text}` : `finished ${ord(i + 1)} with ${sim.table[i].pts} points and missed the playoffs`; }
/** The player a side missed most, and for how many games. */
export function missed(sim: SeasonSim, c: Code, r: (id: string) => number): { id: string; n: number } | null { const n = new Map<string, number>(); for (const m of [...sim.matches, ...sim.playoffs]) for (const i of m.out?.[c] ?? []) n.set(i, (n.get(i) ?? 0) + 1); const l = [...n].filter(([, k]) => k >= 3).sort((a, b) => r(b[0]) * Math.min(6, b[1]) - r(a[0]) * Math.min(6, a[1]) || (a[0] < b[0] ? -1 : 1))[0]; return l ? { id: l[0], n: l[1] } : null; }
/** A finish that could have gone either way: eight runs or fewer, a chase into the last over, or one or two wickets left. */
export const tight = (m: Match) => !!m.tie || (m.win === m.inns[0].team ? m.inns[0].runs - m.inns[1].runs <= 8 : m.inns[1].balls >= 115 || m.inns[1].wk >= 8);
/** What made it close. */
const closeBy = (m: Match) => { const left = 120 - m.inns[1].balls; return m.tie || m.win === m.inns[0].team ? m.text : m.inns[1].wk >= 8 ? m.text : left ? `with ${many(left, "ball")} left` : "off the final ball"; };
/** Runs and wickets each player makes in an average season with these elevens. */
export type Usual = Map<string, { r: number; w: number }>;
/** What carried the champions, taken from what happened in the season. */
export function reasons(sim: SeasonSim, tales: Tale[], name: Name, usual: Usual): string[] {
  const c = sim.champion, row = sim.table.find(r => r.code === c)!, out: string[] = [], fin = tales[3]; const mine = tales.filter(t => t.m.win === c);
  const hot = [...new Set([...sim.sides[c]!.bat, ...sim.sides[c]!.field].map(x => x.id))].flatMap(id => { const u = usual.get(id), r = sim.bat.get(id)?.r ?? 0, w = sim.bowl.get(id)?.w ?? 0; if (!u) return []; const l: { up: number; s: string }[] = []; if (r >= 300 && r >= u.r * 1.25) l.push({ up: r / u.r, s: `${name(id)} made ${r} runs (${Math.round(u.r)} in a usual season)` }); if (w >= 14 && w >= u.w * 1.25) l.push({ up: w / u.w, s: `${name(id)} took ${w} wickets (${Math.round(u.w)} in a usual season)` }); return l; }).sort((a, b) => b.up - a.up).slice(0, 2); if (hot.length) out.push(`${join(hot.map(x => x.s))}.`);
  const wins = (s: string) => s.split("").filter(x => x === "W").length, a = wins(row.form.slice(0, 7)), b = wins(row.form.slice(7)); if (b >= a + 2) out.push(`${c} peaked late: ${many(a, "win")} in the first seven league games, then ${b} in the last seven.`);
  const near = sim.matches.filter(m => (m.a === c || m.b === c) && tight(m)), won = near.filter(m => m.win === c).length; if (near.length >= 3 && won / near.length >= .7) out.push(`${c} won ${won} of their ${near.length} close league games.`);
  const back = mine.filter(t => t !== fin && t.low.p < .2 && t.low.at >= 12).sort((x, y) => x.low.p - y.low.p)[0]; if (back) out.push(`${c} nearly ${back.m.name === "Qualifier 1" ? "lost" : "went out in"} ${stageName(back.m)}. Their chance was ${back.low.p < .01 ? "under 1%" : `${Math.round(back.low.p * 100)}%`} when ${back.low.state}.`);
  const gone = mine.map(t => ({ t, l: t.m.out?.[foe(t.m, c)] ?? [] })).filter(x => x.l.length > (x.t.m.out?.[c]?.length ?? 0)).pop(); if (gone) out.push(`${foe(gone.t.m, c)} were without the injured ${join(gone.l.slice(0, 2).map(name))} in ${stageName(gone.t.m)}.`);
  if (fin.m.dew > .5 && fin.m.inns[1].team === c) out.push(`Heavy dew in the final made it hard to grip the ball while ${c} were chasing.`);
  if (row.home >= 6) out.push(`${c} won ${row.home} of 7 at home.`); return out.slice(0, 4);
}
/** A chance in words, with "a" in front where it reads better. */
export const pc = (p: number) => p < .01 ? "less than a 1%" : p > .99 && p < 1 ? "more than a 99%" : `${/^(8|11|18)/.test(String(Math.round(p * 100))) && Math.round(p * 100) !== 1 ? "an" : "a"} ${Math.round(p * 100)}%`;
/** What injuries did to a side, without claiming more than happened. */
function hurt(sim: SeasonSim, c: Code, name: Name, r: (id: string) => number): string { const m = sim.table.findIndex(x => x.code === c) < 4 ? lostAt(sim, c) : undefined, away = [...m?.out?.[c] ?? []].sort((a, b) => r(b) - r(a) || (a < b ? -1 : 1))[0]; if (away) return ` ${name(away)} was injured and missed that match.`; const x = missed(sim, c, r); return x ? ` ${name(x.id)} missed ${x.n} games through injury${m ? ` but was back for ${stageName(m)}` : ""}.` : ""; }
/** Why a side with this title chance won, or did not. `won` counts the titles in `n` seasons played before a ball was bowled. */
export function explain(sim: SeasonSim, won: Partial<Record<Code, number>>, n: number, name: Name, r: (id: string) => number): string[] {
  const c = sim.champion, k = Math.round((won[c] ?? 0) * n), codes = sim.table.map(x => x.code).sort((a, b) => (won[b] ?? 0) - (won[a] ?? 0) || (a < b ? -1 : 1)), top = codes[0], tk = Math.round((won[top] ?? 0) * n), out: string[] = []; const share = (x: number) => x && x / n < .01 ? "under 1%" : `${Math.round(x / n * 100)}%`;
  const first = `Title chance is a forecast made before the first ball. The game plays the whole season ${n} times with these elevens, and ${c} won ${k ? `${k} of them (${share(k)})` : "none of them"}.`;
  if (k === tk) out.push(first, `Nobody won more, but ${c} still missed out in the other ${n - k}. This time it went their way.`);
  else { out.push(`${first} ${k > 1 ? `This season went like one of those ${k}.` : k ? "This season went like that one." : "This season was rarer than that."}`); const level = codes.filter(x => Math.round((won[x] ?? 0) * n) === tk).slice(0, 2); out.push(level.length > 1 ? `${join(level)} won the most, ${tk} each (${share(tk)}). This time ${join(level.map(x => `${x} ${fate(sim, x)}`))}.` : `${top} won the most, ${tk} (${share(tk)}), and still missed out in the other ${n - tk}. This time they ${fate(sim, top)}.${hurt(sim, top, name, r)}`); }
  return out;
}
/** Where a season slipped away for a side that missed the playoffs. */
export function slip(sim: SeasonSim, c: Code): string {
  const i = sim.table.findIndex(r => r.code === c), gap = sim.table[3].pts - sim.table[i].pts; const lost = sim.matches.filter(m => (m.a === c || m.b === c) && m.win !== c && tight(m)); const by = (m: Match) => m.tie ? 0 : m.win === m.inns[0].team ? m.inns[0].runs - m.inns[1].runs : Math.min(1 + 120 - m.inns[1].balls, 2 * (10 - m.inns[1].wk)); const near = [...lost].sort((a, b) => by(a) - by(b) || a.n - b.n)[0];
  return `Missed the top four ${gap ? `by ${gap} points` : "on run rate"}.${near ? ` Lost ${lost.length === 1 ? "one close game" : `${num(lost.length)} close games`}, ${lost.length === 1 ? "" : "the closest "}to ${near.win} ${closeBy(near)}.` : " None of the defeats were close."}`;
}
