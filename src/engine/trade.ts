// The trading window after the auction, and everything else a table can do once the last hammer has fallen.
//
// Adapted from the IPL Player Regulations for 2025 to 2027. Kept: cash trades and swaps, regular and revised fees, the player's
// half of a pay rise, the pay gap on a pay cut, transfer fees outside the purse, the seller's veto, the player's consent, the
// medical, and the Governing Council's checks on purse, squad size and overseas players. Left out because they would only slow
// the game down: the lock on players bought this year, and payments in later seasons. Forty-eight hours pass in ninety seconds.
// All money is whole lakh. Every device replays the same actions, so nothing here may depend on anything but the shared state.
import type { Action, Bought, Code, GameState, Offer, Player, PostState, SeasonData, TeamState, XiPick } from "./types.ts";
import { hash, mulberry } from "./rng.ts";
import { worth } from "./bots.ts";
import { sentiment } from "./sentiment.ts";
import { pickOk } from "./season.ts";
import { osOf, quickTwelve } from "./xi.ts";
import { FEES } from "../generated/past.ts";

/** The seller's 48 hours, in ms. */
export const VETO = 90_000;
const STEP_MS = 1500, CASH = 1000, MAX_OPEN = 3, KEEP = 40;
export const PAY_STEP = 25;
const isHuman = (s: GameState, c: Code) => s.cfg.seats[c]?.kind === "human";
const live = (o: Offer) => o.step === "ask" || o.step === "consent" || o.step === "medical" || o.step === "council";
export { live as isLive };
const luck = (s: GameState, k: string, n: number) => mulberry(hash(s.cfg.seed, "trade", k, n))();

/* ---------- money ---------- */
/** What a player is worth on the open market, in whole lakh. */
export const valueOf = (p: Player) => Math.round(worth(p) / 5) * 5;
/** The fee a player is on. Players kept from last year use their real contract where it is known, or a fair guess. */
export function feeOf(data: SeasonData, b: Bought): number { return b.price ?? FEES[data.season]?.[b.id] ?? guess(data.players[b.id]); }
export const feeKnown = (data: SeasonData, b: Bought) => b.price != null || FEES[data.season]?.[b.id] != null;
const guess = (p: Player) => Math.max(20, Math.round(worth(p) * .8 / 25) * 25);
/** The lowest and highest yearly fee a trade may set for a player. */
export const payRange = (fee: number): [number, number] => [Math.max(20, Math.ceil(fee * .5 / 5) * 5), fee + 1000];
export interface Terms { give: Moved[]; get: Moved[]; purse: [number, number]; cash: [number, number]; squad: [number, number]; os: [number, number] }
export interface Moved { p: Player; old: number; fee: number }
type Plan = Pick<Offer, "from" | "to" | "give" | "get" | "fee" | "cash" | "share">;
const boughtOf = (t: TeamState, id: string) => t.squad.find(b => b.id === id);
/** What both tables would be left with. The asking table comes first in each pair. Null when a player is no longer there. */
export function terms(data: SeasonData, s: GameState, o: Plan): Terms | null {
  const A = s.teams[o.from], B = s.teams[o.to], post = s.post; if (!A || !B || !post) return null; const row = (t: TeamState, ids: string[]) => ids.map(id => { const b = boughtOf(t, id); if (!b) return null; const old = feeOf(data, b); return { p: data.players[id], old, fee: o.fee[id] ?? old }; });
  const give = row(A, o.give), get = row(B, o.get); if (give.includes(null) || get.includes(null)) return null; const G = give as Moved[], T = get as Moved[];
  let pa = A.purse, pb = B.purse, ca = post.cash[o.from] ?? 0, cb = post.cash[o.to] ?? 0; if (o.cash > 0) { ca -= o.cash; cb += o.cash - cut(o.cash, o.share); } else { cb += o.cash; ca -= o.cash + cut(-o.cash, o.share); }
  // The buyer's purse takes the whole new fee and the seller's gets the old fee back. The seller keeps the rest of a rise, and pays the gap on a cut.
  for (const m of T) { pa -= m.fee; pb += m.old; const d = m.fee - m.old; if (d > 0) cb += d - cut(d, o.share); else { cb += d; ca -= d; } }
  for (const m of G) { pb -= m.fee; pa += m.old; const d = m.fee - m.old; if (d > 0) ca += d - cut(d, o.share); else { ca += d; cb -= d; } }
  const n = T.length - G.length, os = osOf(T.map(m => m.p)) - osOf(G.map(m => m.p)); return { give: G, get: T, purse: [pa, pb], cash: [ca, cb], squad: [A.squad.length + n, B.squad.length - n], os: [A.os + os, B.os - os] };
}
const cut = (v: number, share: number) => Math.round(v * share / 100);
/** How far a trade leans to the asking table, in lakh of market value. */
function lean(t: Terms, o: Plan): number { const sum = (l: Moved[], f: "old" | "fee") => l.reduce((a, m) => a + valueOf(m.p) - m[f], 0); const a = sum(t.get, "fee") - sum(t.give, "old"), b = sum(t.give, "fee") - sum(t.get, "old"); return (a - b) / 2 - o.cash; }
export interface Snag { side: 0 | 1 | null; text: string }
/** Why the Governing Council would refuse this trade, or null. `side` says whose problem it is: 0 for the asking table. */
export function snag(data: SeasonData, s: GameState, o: Plan): Snag | null {
  const t = terms(data, s, o); if (!t) return { side: null, text: "a player in it has already moved" }; if (!o.get.length && !o.give.length) return { side: null, text: "there is nobody in it" };
  for (const i of [0, 1] as const) { if (t.purse[i] < 0) return { side: i, text: "over the salary cap" }; if (t.cash[i] < 0) return { side: i, text: "not enough cash outside the purse" }; if (t.squad[i] > data.maxSquad) return { side: i, text: `more than ${data.maxSquad} players` }; if (t.squad[i] < data.minSquad && t.squad[i] < s.teams[i ? o.to : o.from]!.squad.length) return { side: i, text: `fewer than ${data.minSquad} players` }; if (t.os[i] > data.maxOverseas) return { side: i, text: `more than ${data.maxOverseas} overseas players` }; }
  const l = lean(t, o), top = Math.max(0, ...[...t.give, ...t.get].map(m => valueOf(m.p))); if (Math.abs(l) > 700 + top * .25) return { side: l > 0 ? 1 : 0, text: "too one-sided to be fair" };
  return null;
}

/* ---------- what a squad is worth on the field ---------- */
interface Base { twelve: Player[]; v: number } const bases = new Map<string, Base>(), what = new Map<string, number>();
const idsOf = (t: TeamState) => t.squad.map(b => b.id); const keyOf = (data: SeasonData, ids: string[]) => data.season + ":" + [...ids].sort().join();
function baseOf(data: SeasonData, ids: string[]): Base { const k = keyOf(data, ids); let b = bases.get(k); if (!b) { b = quickTwelve(ids.map(i => data.players[i])) ?? { twelve: [], v: -20 }; if (bases.size > 200) bases.clear(); bases.set(k, b); } return b; }
/** Runs a match this squad would gain or lose with these players in and out. Always worked out from the same start, so every device agrees. */
export function shift(data: SeasonData, ids: string[], out: string[], into: string[]): number {
  const k = keyOf(data, ids) + "-" + [...out].sort().join() + "+" + [...into].sort().join(); const hit = what.get(k); if (hit != null) return hit; const b = baseOf(data, ids); let v = 0;
  if (into.length || out.some(i => b.twelve.some(p => p.id === i))) { const q = quickTwelve([...ids.filter(i => !out.includes(i)), ...into].map(i => data.players[i]), b.twelve); v = Math.round(((q?.v ?? -20) - b.v) * 100) / 100; }
  if (what.size > 6000) what.clear(); what.set(k, v); return v;
}
/** True when this player is in the best twelve of that squad. */
const starts = (data: SeasonData, ids: string[], id: string) => baseOf(data, ids).twelve.some(p => p.id === id);

/* ---------- would the player sign? ---------- */
export interface Mood { p: number; word: "Ready to sign" | "Could go either way" | "Not keen" | "Will not sign"; why: string }
/** Nobody moves without signing the consent form. Role, pay and history decide it. */
export function mood(data: SeasonData, s: GameState, id: string, from: Code, to: Code, old: number, fee: number, extra: number): Mood {
  const p = data.players[id], A = idsOf(s.teams[from]!), B = idsOf(s.teams[to]!); let v = .74, why = "Happy with the move", big = 0; const add = (x: number, w: string) => { v += x; if (Math.abs(x) > big) { big = Math.abs(x); why = w; } };
  const here = sentiment(data.season, from, p), there = sentiment(data.season, to, p); if (here != null && here >= 95) return { p: 0, word: "Will not sign", why: `Will only play for ${from}` };
  if (here != null) { if (here > 60) add(-(here - 60) / 80, `Settled at ${from}`); else if (here < 40) add(.16, `Ready to leave ${from}`); } if (there != null) { if (there < 15) add(-.65, `Bad history with ${to}`); else if (there < 40) add(-.25, `Uneasy about ${to}`); else if (there > 60) add(.18, `Fond of ${to}`); }
  const was = starts(data, A, id), will = shift(data, B, [], [id]) > .05; if (!was && will) add(.24, "Would get more games"); else if (was && !will) add(-.34, "Would lose the starting place");
  if (fee < old) add(-(old - fee) / old * 1.35, "Does not like the pay cut"); else if (extra > 0) add(Math.min(.4, extra / Math.max(100, old) * 1.6), "Likes the pay rise");
  v = Math.round(Math.max(0, Math.min(1, v)) * 100) / 100; return { p: v, word: v >= .7 ? "Ready to sign" : v >= .4 ? "Could go either way" : v >= .1 ? "Not keen" : "Will not sign", why };
}
/** Every player in a trade with how they feel about it. */
export function moods(data: SeasonData, s: GameState, o: Plan): { id: string; m: Mood }[] {
  const t = terms(data, s, o); if (!t) return []; const got = cut(Math.abs(o.cash), o.share); const one = (m: Moved, from: Code, to: Code, bonus: number) => ({ id: m.p.id, m: mood(data, s, m.p.id, from, to, m.old, m.fee, cut(Math.max(0, m.fee - m.old), o.share) + bonus) });
  return [...t.get.map(m => one(m, o.to, o.from, o.cash > 0 ? got / t.get.length : 0)), ...t.give.map(m => one(m, o.from, o.to, o.cash < 0 ? got / t.give.length : 0))];
}

/* ---------- how a bot table judges a trade ---------- */
const FUSSY = { easy: .05, sharp: .25, shark: .5 } as const;
export interface Verdict { yes: boolean; /** Runs a match short of saying yes. */ short: number; why: string }
/** Looks at the trade from one side. Everything is counted in runs a match. */
export function judge(data: SeasonData, s: GameState, o: Plan, me: Code): Verdict {
  const t = terms(data, s, o); if (!t) return { yes: false, short: 9, why: "That player has moved" }; const asking = me === o.from, other = asking ? o.to : o.from; const into = asking ? t.get : t.give, out = asking ? t.give : t.get; const i = asking ? 0 : 1; const T = s.teams[me]!, ids = idsOf(T);
  for (const m of out) { const f = sentiment(data.season, me, m.p); if (f != null && f >= 90) return { yes: false, short: 9, why: `${m.p.n} is not for sale` }; } for (const m of into) { const f = sentiment(data.season, me, m.p); if (f != null && f < 12) return { yes: false, short: 9, why: `We will not bring ${m.p.n} back` }; }
  const inIds = into.map(m => m.p.id), outIds = out.map(m => m.p.id); const dv = shift(data, ids, outIds, inIds), theirs = shift(data, idsOf(s.teams[other]!), inIds, outIds); const cr = (l: Moved[]) => l.reduce((a, m) => a + valueOf(m.p), 0) / 100;
  let g = dv + (cr(into) - cr(out)) * .05 + (t.purse[i] - T.purse) / 100 * .06 + (t.cash[i] - (s.post!.cash[me] ?? 0)) / 100 * .22 - Math.max(0, theirs) * .08; for (const m of out) { if (m.p.r >= 88) g -= .5; const f = sentiment(data.season, me, m.p); if (f != null) g -= f > 60 ? (f - 60) / 15 : f < 40 ? -(40 - f) / 20 : 0; }
  const need = FUSSY[s.cfg.bots], short = Math.round((need - g) * 100) / 100, yes = short <= 0;
  return { yes, short, why: yes ? dv > .3 ? `${into[0]?.p.n ?? "This"} makes us stronger` : (t.cash[i] - (s.post!.cash[me] ?? 0)) > 0 ? "The money is right" : "It gives us room in the purse" : dv < -.8 ? `We would be ${(-dv).toFixed(1)} runs a match weaker` : into.length && dv < .2 ? `${into[0].p.n} would not get into our side` : "There is not enough in it for us" };
}

/* ---------- finding a trade that helps both sides ---------- */
/** The best trade between two tables that both would want, judged from their squads. Used by bots, and by the "Suggest a trade" button. */
export function findDeal(data: SeasonData, s: GameState, A: Code, B: Code, floor = .25): Plan | null {
  const a = idsOf(s.teams[A]!), b = idsOf(s.teams[B]!), busy = new Set(s.post!.offers.filter(o => live(o) && o.step !== "ask").flatMap(o => [...o.give, ...o.get])); const best = (ids: string[], into: string[], n: number) => ids.filter(i => !busy.has(i)).map(i => ({ i, w: shiftGuess(data, into, i) })).sort((x, y) => y.w - x.w || (x.i < y.i ? -1 : 1)).slice(0, n);
  const wantA = best(b, a, 10).map(({ i }) => ({ i, up: shift(data, a, [], [i]), dn: shift(data, b, [i], []) })).filter(x => x.up > .15), wantB = best(a, b, 10).map(({ i }) => ({ i, up: shift(data, b, [], [i]), dn: shift(data, a, [i], []) }));
  const c: { p: Plan; v: number }[] = []; const plan = (give: string[], get: string[]): Plan => ({ from: A, to: B, give, get, fee: {}, cash: 0, share: 50 }); const good = (va: number, vb: number) => Math.min(va, vb + .5) + (va + vb) * .25;
  for (const x of wantA) {
    const alone = x.dn; for (let j = 0; j < wantB.length; j++) { const y = wantB[j], va = x.up + y.dn, vb = y.up + alone; if (va > floor * .5 && vb > -1.6) c.push({ p: plan([y.i], [x.i]), v: good(va, vb) }); if (vb < floor && va > .8) for (let k = j + 1; k < wantB.length; k++) { const z = wantB[k], v2 = va + z.dn, w2 = vb + z.up * .8; if (v2 > floor && w2 > -.4) c.push({ p: plan([y.i, z.i], [x.i]), v: good(v2, w2) - .35 }); } }
    if (x.up > floor && alone > -1) c.push({ p: plan([], [x.i]), v: good(x.up, alone + .3) - .2 });
  }
  for (const y of wantB) if (y.dn > -.1 && y.up > .5) c.push({ p: plan([y.i], []), v: y.up * .25 });
  c.sort((x, y) => y.v - x.v || (x.p.give.join() + x.p.get.join() < y.p.give.join() + y.p.get.join() ? -1 : 1)); let tries = 0;
  for (const { p: raw } of c) {
    if (tries >= 9) break; const p = fitPay(data, s, raw); if (!p || snag(data, s, p)) continue; tries++; const up = shift(data, a, p.give, p.get), other = shift(data, b, p.get, p.give); if (p.get.length ? up < floor : up < -.15) continue;
    // The side that gains less can be won over with a transfer fee.
    if (isHuman(s, B)) { if (p.give.length && other < .1) { if (other < -.9) continue; p.cash = 100 + Math.ceil((.1 - other) * 4) * 100; } else if (!p.give.length) p.cash = Math.max(0, Math.ceil(-other * 5) * 100); }
    else { const v = judge(data, s, p, B); if (!v.yes) { const pay = Math.ceil(v.short / .11 * 100 / 50) * 50; if (pay > 900 || !p.get.length) continue; p.cash = pay; if (!judge(data, s, p, B).yes) continue; } }
    if (p.cash && snag(data, s, p)) continue; if (!isHuman(s, A) && !judge(data, s, p, A).yes) continue; if (moods(data, s, p).some(m => m.m.p < .4)) continue; return p;
  }
  return null;
}
/** Makes a trade fit both purses. A player whose fee is too big for the buying side is asked to take less, as Rishabh Pant did for 2027. */
export function fitPay(data: SeasonData, s: GameState, o: Plan): Plan | null {
  const p: Plan = { ...o, fee: { ...o.fee } }, t = terms(data, s, p); if (!t) return null;
  for (const i of [0, 1] as const) { if (t.purse[i] >= 0) continue; const m = [...(i ? t.give : t.get)].sort((x, y) => y.fee - x.fee)[0]; if (!m) return null; const fee = Math.floor((m.fee + t.purse[i]) / 5) * 5; if (fee < payRange(m.old)[0]) return null; p.fee[m.p.id] = fee; }
  return p;
}
/** A quick look at who might help a side, before the proper sum: better than what it has in that job. */
function shiftGuess(data: SeasonData, ids: string[], i: string): number { const p = data.players[i]; let n = 0; for (const j of ids) { const q = data.players[j]; if (q.role === p.role && q.st === p.st && q.r >= p.r) n++; } return p.r - n * 5; }

/* ---------- the window ---------- */
export function openPost(data: SeasonData, s: GameState): PostState {
  const cash: PostState["cash"] = {}; for (const c of s.codes) cash[c] = CASH;
  return { v: 1, open: !!s.cfg.trade, openedAt: s.t, offers: [], n: 0, done: [], cash, hurt: {}, next: s.t + 9000, thinks: 0, talks: 0, picks: {}, run: 0, feed: [], sold: structuredClone(s.teams), people: s.codes.filter(c => isHuman(s, c)) };
}
function put(s: GameState, o: Omit<Offer, "n" | "at">): Offer { const q = s.post!, x = { ...o, n: ++q.n, at: s.t }; q.offers.push(x); while (q.offers.length > KEEP) { const i = q.offers.findIndex(y => !live(y)); if (i < 0) break; q.offers.splice(i, 1); } q.v++; return x; }
function end(s: GameState, o: Offer, step: Offer["step"], why?: string) { o.step = step; o.at = s.t; o.until = 0; if (why) o.why = why; s.post!.v++; }
const go = (s: GameState, o: Offer, step: Offer["step"]) => { o.step = step; o.at = s.t; o.until = s.t + STEP_MS; s.post!.v++; };
/** A bot has looked at an offer. It says yes, says no, or comes back with what it would take. */
/** What a bot table would answer. It never turns down its own recent offer coming back, on the same terms or better ones. */
export function answerOf(data: SeasonData, s: GameState, o: Plan): Verdict {
  const v = judge(data, s, o, o.to); if (v.yes || v.short >= 9) return v; const t = terms(data, s, o); if (!t) return v; const has = (a: string[], b: string[]) => a.length === b.length && a.every(i => b.includes(i));
  for (const p of s.post!.offers) { if (p.from !== o.to || p.to !== o.from || s.t - p.at > VETO * 3 || !has(p.give, o.get) || !has(p.get, o.give)) continue; const w = terms(data, s, p); if (w && t.purse[1] >= w.purse[0] && t.cash[1] >= w.cash[0]) return { yes: true, short: 0, why: "That is what we asked for" }; } return v;
}
function reply(data: SeasonData, s: GameState, o: Offer) {
  const v = answerOf(data, s, o); if (v.yes) { o.why = v.why; go(s, o, "consent"); return; } end(s, o, "no", v.why); if (!isHuman(s, o.from) || v.short > 4 || s.post!.offers.some(x => x.step === "ask" && x.from === o.to && x.to === o.from)) return;
  const back = counter(data, s, o, v.short); if (back) put(s, { ...back, step: "ask", until: s.t + VETO, re: o.n, why: "What we would take instead" });
}
/** Turns a refused offer round: the same players for more money, or with somebody better coming back. */
function counter(data: SeasonData, s: GameState, o: Plan, short: number): Plan | null {
  const more = Math.ceil(short / .22 * 100 / (1 - o.share / 100) / 50) * 50; const same: Plan = { from: o.to, to: o.from, give: o.get, get: o.give, fee: o.fee, cash: 0, share: o.share }; const mine = idsOf(s.teams[o.from]!), theirs = idsOf(s.teams[o.to]!); if (!o.get.length) return null;
  const opts = mine.filter(i => !o.give.includes(i)).map(i => ({ i, w: shiftGuess(data, theirs, i) })).sort((a, b) => b.w - a.w || (a.i < b.i ? -1 : 1)).slice(0, 8); let best: { p: Plan; v: number } | null = null;
  for (const { i } of opts) for (const get of o.give.length === 1 ? [[i], [o.give[0], i]] : [[...o.give, i].slice(-2)]) { const p = fitPay(data, s, { ...same, get, fee: keepFees(o.fee, [...o.get, ...get]) }); if (!p || snag(data, s, p) || !judge(data, s, p, o.to).yes) continue; const v = shift(data, mine, get, o.get) - get.length * .15; if (v > (best?.v ?? -.6)) best = { p, v }; }
  if (best && best.v > 0) return best.p;
  if (more <= 600) { const p: Plan = { ...same, fee: { ...o.fee }, cash: -(o.cash + more) }; if (!snag(data, s, p) && judge(data, s, p, o.to).yes) return p; }
  return best?.p ?? null;
}
const keepFees = (f: Record<string, number>, ids: string[]) => Object.fromEntries(Object.entries(f).filter(([i]) => ids.includes(i)));
/** The next step of a trade both tables want: consent, medical, council. */
function onward(data: SeasonData, s: GameState, o: Offer) {
  if (o.step === "consent") { const i = moods(data, s, o).findIndex((x, j) => x.m.p < .7 && luck(s, `sign${j}`, o.n) > x.m.p); if (i >= 0) { const x = moods(data, s, o)[i]; return end(s, o, "refused", `${data.players[x.id].n} would not sign. ${x.m.why}`); } return go(s, o, "medical"); }
  if (o.step === "medical") { [...o.get, ...o.give].forEach((id, j) => { if (luck(s, `fit${j}`, o.n) < .06) o.hurt = { ...o.hurt, [id]: 2 + Math.floor(luck(s, `out${j}`, o.n) * 3) }; }); return go(s, o, "council"); }
  const no = snag(data, s, o); if (no) return end(s, o, "void", `The Governing Council said no: ${no.side == null ? "" : (no.side ? o.to : o.from) + " would have "}${no.text}`); ratify(data, s, o);
}
function ratify(data: SeasonData, s: GameState, o: Offer) {
  const q = s.post!, t = terms(data, s, o)!, A = s.teams[o.from]!, B = s.teams[o.to]!; const a = idsOf(A), b = idsOf(B); o.gain = [shift(data, a, o.give, o.get), shift(data, b, o.get, o.give)];
  const move = (l: Moved[], X: TeamState, Y: TeamState) => { for (const m of l) { X.squad = X.squad.filter(z => z.id !== m.p.id); Y.squad.push({ id: m.p.id, price: m.fee, how: "trade", from: X.code }); if (m.p.os) { X.os--; Y.os++; } } }; move(t.get, B, A); move(t.give, A, B);
  [A.purse, B.purse] = t.purse; [q.cash[o.from], q.cash[o.to]] = t.cash; if (o.hurt) q.hurt = { ...q.hurt, ...o.hurt }; end(s, o, "done");
  for (const c of [o.from, o.to]) { const p = q.picks[c]; if (p && !pickOk(data, idsOf(s.teams[c]!), p)) { delete q.picks[c]; q.feed.push({ t: s.t, run: q.run, team: c, k: "xi", was: p, now: null, left: (c === o.from ? o.give : o.get).filter(i => p.xi.includes(i) || p.sub === i) }); if (q.feed.length > 24) q.feed.shift(); } } const gone = new Set([...o.give, ...o.get]); for (const x of q.offers) if (x.step === "ask" && [...x.give, ...x.get].some(i => gone.has(i))) end(s, x, "void", "A player in it has moved");
}
/** Every so often a bot picks up the phone: usually to one of the people, sometimes to another bot. */
function think(data: SeasonData, s: GameState) {
  const q = s.post!, k = q.thinks++; const hum = s.codes.filter(c => isHuman(s, c) && !q.done.includes(c)), bots = s.codes.filter(c => !isHuman(s, c)); q.next = s.t + 9000 + Math.floor(luck(s, "gap", k) * 9000); if (!bots.length || k > 26 + hum.length * 8) { q.next = Infinity; return; }
  const A = bots[Math.floor(luck(s, "who", k) * bots.length)]; if (hum.length && k % 3 !== 2) { const H = hum[k % hum.length]; if (q.offers.filter(o => o.step === "ask" && o.to === H && !isHuman(s, o.from)).length >= 2 || q.offers.some(o => o.step === "ask" && o.from === A && o.to === H)) return; const p = findDeal(data, s, A, H); if (p && !told(q, p)) put(s, { ...p, step: "ask", until: s.t + VETO }); else q.next = s.t + 3500; return; }
  const B = bots[Math.floor(luck(s, "whom", k) * bots.length)]; if (A === B || q.talks >= 5) return; const p = findDeal(data, s, A, B, .35); if (p) { q.talks++; const o = put(s, { ...p, step: "consent", until: 0 }); go(s, o, "consent"); }
}
/** The same idea is never put to the same person twice. */
const told = (q: PostState, p: Plan) => q.offers.some(o => o.from === p.from && o.to === p.to && o.get.join() === p.get.join() && o.give.join() === p.give.join());
/** Runs everything in the window that should have happened by `now`. */
export function advancePost(data: SeasonData, s: GameState, now: number): void {
  const q = s.post; if (!q) return; let guard = 0;
  while (q.open && guard++ < 5000) {
    let at = s.codes.some(c => isHuman(s, c)) ? q.next : Infinity, o: Offer | null = null; for (const x of q.offers) if (live(x) && x.until < at) { at = x.until; o = x; } if (at > now) break; s.t = Math.max(s.t, at);
    if (!o) think(data, s); else if (o.step !== "ask") onward(data, s, o); else if (!isHuman(s, o.to)) reply(data, s, o); else end(s, o, "late", "The 48 hours ran out");
  }
}
/** Starts the next season for everyone. */
function kickOff(s: GameState, team: Code) { const q = s.post!; q.run++; q.feed.push({ t: s.t, run: q.run, team, k: "run" }); if (q.feed.length > 24) q.feed.shift(); q.v++; }
/** Trades both tables have agreed go through before the doors shut. The rest lapse. */
function close(data: SeasonData, s: GameState) { const q = s.post!; for (const o of q.offers) { if (o.step === "ask") end(s, o, "late", "The window closed"); for (let i = 0; i < 4 && live(o); i++) onward(data, s, o); } q.open = false; q.next = Infinity; q.v++; }
const allDone = (s: GameState) => { const h = s.codes.filter(c => isHuman(s, c)); return h.length > 0 && h.every(c => s.post!.done.includes(c)); };

const list = (v: unknown, max: number): string[] | null => Array.isArray(v) && v.length <= max && v.every(x => typeof x === "string") && new Set(v).size === v.length ? v : null;
/** One person's action after the auction. Anything not allowed is ignored. */
export function applyPost(data: SeasonData, s: GameState, a: Action): boolean {
  const q = s.post; if (!q) return false; const me = "team" in a ? a.team : null; if (me && (!s.teams[me] || !isHuman(s, me))) return false;
  switch (a.k) {
    case "offer": {
      const give = list(a.give, 2), get = list(a.get, 2); if (!q.open || !give || !get || a.to === a.team || !s.teams[a.to] || q.offers.filter(o => o.step === "ask" && o.from === a.team).length >= MAX_OPEN) return false;
      const cash = a.cash ?? 0, share = a.share ?? 50; if (!Number.isInteger(cash) || Math.abs(cash) > 5000 || !Number.isInteger(share) || share < 0 || share > 50) return false; const fee: Record<string, number> = {}; const plan: Plan = { from: a.team, to: a.to, give, get, fee, cash, share };
      const t = terms(data, s, plan); if (!t) return false; for (const m of [...t.give, ...t.get]) { const f = a.fee?.[m.p.id]; if (f == null || f === m.old) continue; const [lo, hi] = payRange(m.old); if (!Number.isInteger(f) || f < lo || f > hi) return false; fee[m.p.id] = f; }
      if (snag(data, s, plan)) return false; q.done = q.done.filter(c => c !== a.team); put(s, { ...plan, step: "ask", until: s.t + (isHuman(s, a.to) ? VETO : 1800 + Math.floor(luck(s, "think", q.n) * 2600)) }); return true;
    }
    case "answer": { const o = q.offers.find(x => x.n === a.n); if (!q.open || !o || o.step !== "ask" || o.to !== a.team) return false; if (!a.yes) { end(s, o, "no", "Turned down"); return true; } if (snag(data, s, o)) return false; go(s, o, "consent"); return true; }
    case "withdraw": { const o = q.offers.find(x => x.n === a.n); if (!o || o.step !== "ask" || o.from !== a.team) return false; end(s, o, "off", "Withdrawn"); return true; }
    case "traded": { if (!q.open) return false; q.done = q.done.filter(c => c !== a.team); if (a.on) q.done.push(a.team); q.v++; if (allDone(s)) close(data, s); return true; }
    case "closeWindow": if (!q.open) return false; close(data, s); if (a.play && isHuman(s, a.play)) kickOff(s, a.play); return true;
    case "xi": {
      const p = a.pick; if (p && (!Array.isArray(p.xi) || !pickOk(data, idsOf(s.teams[a.team]!), p) || (p.cap != null && !p.xi.includes(p.cap)))) return false; const now: XiPick | null = p ? { xi: [...p.xi], sub: p.sub ?? null, cap: p.cap ?? null } : null, was = q.picks[a.team] ?? null; if (JSON.stringify(was) === JSON.stringify(now)) return false;
      if (now) q.picks[a.team] = now; else delete q.picks[a.team]; q.feed.push({ t: s.t, run: q.run, team: a.team, k: "xi", was, now }); if (q.feed.length > 24) q.feed.shift(); q.v++; return true;
    }
    case "season": if (q.open || a.run !== q.run) return false; kickOff(s, a.team); return true;
  }
  return false;
}
