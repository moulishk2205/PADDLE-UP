/**
 * Bot brain 2: tables that read the room.
 * Each table gets a plan for the day and a short wish list. It counts who is still to come, remembers the fights it lost,
 * and now and then pushes up a rival's price. Only games started with `brain: 2` use this file, so older rooms and saves
 * replay exactly as they were played. Nothing here may call `roll()`: the screen also asks for reasons, and only the
 * engine may move the shared dice.
 */
import type { Aim, Code, GameState, Loss, Mind, Player, SeasonData, Style, TeamState } from "./types.ts";
import { gauss, hash, mulberry } from "./rng.ts";
import { canTake, freeMoney, gaps, kindOf, LEVEL, market, maxBid, NAME, PERSONAS, PLURAL, STARTERS, TARGET, worth, type Kind, type Market } from "./bots.ts";
import { feel, sentiment } from "./sentiment.ts";

/** The newest bot brain this copy of the game knows. */
export const BRAIN = 3;
export const brainOf = (s: GameState) => s.cfg.brain ?? 1;
/** Brain 3 adds feelings: the few tables and players with a past between them. */
const feelings = (data: SeasonData, s: GameState, c: Code, p: Player) => brainOf(s) >= 3 ? sentiment(data.season, c, p) : null;

/* ---------- groups of players ---------- */
/** A finer split than role: Indian or overseas, and pace or spin for bowlers and all-rounders. All-rounders whose bowling is not known stay plain all-rounders. */
export function groupOf(p: Player): string {
  const k = kindOf(p), o = p.os ? "o" : "i";
  if (k === "P" || (k === "AR" && p.st === "P")) return o + "pace";
  if (k === "S" || (k === "AR" && p.st === "S")) return o + "spin";
  return o + (k === "WK" ? "wk" : k === "AR" ? "ar" : "bat");
}
const GROUP: Record<string, string> = { ipace: "Indian fast bowler", opace: "overseas fast bowler", ispin: "Indian spinner", ospin: "overseas spinner", iwk: "Indian keeper", owk: "overseas keeper", iar: "Indian all-rounder", oar: "overseas all-rounder", ibat: "Indian batter", obat: "overseas batter" };
export const groupName = (g: string) => GROUP[g] ?? "player";

/** Everything a table can see before it decides: the usual market, plus who is left in each group and who is still in the list to come. */
export interface Room extends Market { g: Record<string, number[]>; later: Record<string, { id: string; r: number }[]>; coming: Set<string>; prog: number }
export function readRoom(data: SeasonData, s: GameState): Room {
  const mk = market(data, s); const g: Room["g"] = {}, later: Room["later"] = {}; const seen = new Set<string>(), coming = new Set<string>();
  const add = (id: string, queued: boolean) => { if (seen.has(id)) return; seen.add(id); const p = data.players[id]; if (!p) return; const k = groupOf(p); (g[k] ??= []).push(p.r); if (queued) { (later[k] ??= []).push({ id, r: p.r }); coming.add(id); } };
  for (let i = s.qi; i < s.queue.length; i++) add(s.queue[i].id, true);
  if (s.round < s.maxRounds && data.sets) for (const x of data.sets) for (const id of x.ids) if (s.results[id]?.s !== "sold" && s.lot?.id !== id && data.players[id].r >= 66) add(id, false);
  return { ...mk, g, later, coming, prog: s.round > 0 ? 1 : s.qi / Math.max(1, s.queue.length) };
}

/* ---------- the plan for the day ---------- */
const STYLE: Record<Style, string> = { stars: "Big names, cheap fillers", depth: "Good players in every role", patient: "Saving money for later", early: "Spending early" };
export const styleName = (x: Style) => STYLE[x];
/** The rating of the weakest first-choice player this table has in a role. */
function holderOf(data: SeasonData, t: TeamState, k: Kind): number {
  const mine = t.squad.map(b => data.players[b.id]).filter(q => kindOf(q) === k).map(q => q.r).sort((a, b) => b - a); return mine[STARTERS[k] - 1] ?? 57;
}
/** Made once when the game starts, from the game's seed, so no two auctions run alike but every screen agrees. */
export function makeMind(data: SeasonData, s: GameState): Mind {
  const plan: Mind["plan"] = {}; const mini = data.type === "mini"; const avg = s.codes.reduce((a, c) => a + s.teams[c]!.purse, 0) / Math.max(1, s.codes.length);
  for (const c of s.codes) {
    const t = s.teams[c]!, per = PERSONAS[c], r = mulberry(hash(s.cfg.seed, "plan", c)); const rich = Math.sqrt(Math.max(.3, t.purse / Math.max(1, avg)));
    const w: [Style, number][] = [["stars", per.star * rich * (mini ? 1.15 : 1)], ["depth", (mini ? .7 : 1.25) / per.star], ["patient", 1.05 / per.heat], ["early", .85 * per.heat]];
    let pick = r() * w.reduce((a, x) => a + x[1], 0), style: Style = "depth"; for (const [k, v] of w) { if (pick < v) { style = k; break; } pick -= v; }
    // The players it wants most: good enough to start, in a role it is short of, seen through this game's own opinion.
    const g = gaps(data, t); const mb = maxBid(data, t);
    const want = s.queue.map(x => data.players[x.id]).filter(p => (p.r >= (mini ? 74 : 77) || (feelings(data, s, c, p) ?? 0) > 90) && canTake(data, t, p) && (p.b ?? 0) <= mb && (feelings(data, s, c, p) ?? 100) > 50).map(p => {
      const k = kindOf(p); const up = p.r - holderOf(data, t, k); const need = g[k] > 0 ? 1.2 + .1 * g[k] : up >= 4 ? 1 : .3; const taste = (k === "P" ? per.pace : k === "S" ? per.spin : k === "BAT" ? per.bat : k === "AR" ? per.ar : per.wk) * (p.os ? per.os : 1);
      return { id: p.id, v: ((feelings(data, s, c, p) ?? 0) > 90 ? 1e9 : 1) * worth(p) * need * taste * taste * Math.exp(.55 * gauss(hash(s.cfg.seed, "want", c, p.id))) };
    }).sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1));
    plan[c] = { style, bold: Math.round(Math.exp(.08 * gauss(hash(s.cfg.seed, "bold", c))) * 1000) / 1000, targets: want.slice(0, mini ? 2 : 3).map(x => x.id) };
  }
  return { plan, lost: [], n: 0 };
}
function styleLift(x: Style, p: Player, prog: number): number {
  if (x === "stars") return p.r >= 84 ? 1.18 : p.r >= 78 ? 1 : .86;
  if (x === "depth") return p.r >= 86 ? .88 : p.r >= 72 ? 1.08 : 1;
  if (x === "patient") return prog < .3 ? .84 : prog > .6 ? 1.14 : 1;
  return prog < .3 ? 1.12 : prog > .6 ? .9 : 1;
}

/* ---------- memory ---------- */
/** Called when a player is sold: every table that bid and lost remembers it, with how close it came. */
export function remember(data: SeasonData, s: GameState, buyer: Code, price: number) {
  const m = s.mind, l = s.lot; if (!m || !l || price < 100) return; const p = data.players[l.id]; const top = new Map<Code, number>();
  for (const b of l.bids) if (b.team !== buyer) top.set(b.team, Math.max(top.get(b.team) ?? 0, b.amt));
  for (const [c, amt] of top) { const near = amt / price; const hot = !!m.plan[c]?.targets.includes(p.id); if (near < .7 || (price < 300 && !hot)) continue; m.lost.push({ team: c, by: buyer, id: p.id, g: groupOf(p), n: m.n, near: Math.round(near * 100) / 100, hot }); }
  if (m.lost.length > 60) m.lost.splice(0, m.lost.length - 60);
}
const FADE = 12;
/** The lost fight that still stings most when a player about as good as that one comes up. Same group counts fully; the same skill from the other pool (Indian or overseas) counts half. */
export function sting(data: SeasonData, s: GameState, code: Code, p: Player): { l: Loss; b: number } | null {
  const m = s.mind; if (!m) return null; const gp = groupOf(p); let best: { l: Loss; b: number } | null = null;
  for (let i = m.lost.length - 1; i >= 0; i--) {
    const l = m.lost[i]; const age = m.n - l.n; if (age > FADE) break; if (l.team !== code || l.id === p.id) continue;
    const same = l.g === gp ? 1 : l.g.slice(1) === gp.slice(1) ? .5 : 0; if (!same || p.r < (data.players[l.id]?.r ?? 0) - 5) continue;
    const b = (l.hot ? .32 : .2) * (1 - age / (FADE + 1)) * same * Math.min(1, l.near + .15); if (!best || b > best.b) best = { l, b };
  }
  return best && best.b > .04 ? best : null;
}
/** The table that beat this one in a close fight lately, if any. */
export function nemesis(s: GameState, code: Code): Code | null {
  const m = s.mind; if (!m) return null; for (let i = m.lost.length - 1; i >= 0; i--) { const l = m.lost[i]; if (m.n - l.n > 20) break; if (l.team === code && l.near >= .85) return l.by; } return null;
}

/* ---------- deciding ---------- */
/** Tables other than `me` that look short of this kind of player, judged only from what everyone can see: squads, places and money. */
function rivalsFor(data: SeasonData, s: GameState, me: Code, p: Player): Code[] {
  const k = kindOf(p); return s.codes.filter(c => { if (c === me) return false; const t = s.teams[c]!; return canTake(data, t, p) && freeMoney(data, t) >= Math.max(60, (p.b ?? 20) * 2) && gaps(data, t)[k] > 0; });
}
const short = (data: SeasonData, id: string) => data.players[id]?.n ?? "that player";
export interface Thought2 { limit: number; why: string; aim?: Aim }
/** What a table will pay for this player and why. `rtm` is set when it is deciding a Right to Match, so it does not hold back. */
export function think2(data: SeasonData, s: GameState, code: Code, p: Player, rm: Room = readRoom(data, s), rtm = false): Thought2 {
  const t = s.teams[code]!; if (!canTake(data, t, p)) return { limit: 0, why: "" };
  const mood = feelings(data, s, code, p); if (mood !== null) { const x = thinkCold(data, s, code, p, rm, rtm); const limit = feel(mood, x.limit, p.b || 20, maxBid(data, t), mulberry(hash(s.cfg.seed, "mood", p.id, code))()); if (mood > 90) return { limit, why: `were never going to let ${p.n} go`, aim: { k: "target" } }; if (mood > 50) return { ...x, limit }; return { limit, why: "took their old player back because the price was right" }; } // no list, no panic and no price pushing for someone it parted with badly
  return thinkCold(data, s, code, p, rm, rtm);
}
/** The same decision on cricket and money alone. */
function thinkCold(data: SeasonData, s: GameState, code: Code, p: Player, rm: Room, rtm: boolean): Thought2 {
  const t = s.teams[code]!;
  const per = PERSONAS[code], k = kindOf(p), gp = groupOf(p), base = p.b || 20, lv = LEVEL[s.cfg.bots], mini = data.type === "mini";
  const plan = s.mind?.plan[code] ?? { style: "depth" as Style, bold: 1, targets: [] }; const rnd = mulberry(hash(s.cfg.seed, "mind", s.round, p.id, code)); const q = Array.from({ length: 10 }, () => rnd()); let aim: Aim | undefined; // drawn up front so one choice never shifts the dice of another
  // 1. The squad: does this player walk into the eleven, add cover, or just sit there?
  const holder = holderOf(data, t, k); const up = p.r - holder; const g = gaps(data, t); const slots = STARTERS[k]; const have = t.squad.filter(b => kindOf(data.players[b.id]) === k).length;
  let need: number, why: string;
  if (up >= 3) { need = .86 + Math.min(16, up) * .024 + (g[k] >= slots ? .12 : g[k] > 0 ? .05 : -.1); why = g[k] >= slots ? `had no first-choice ${NAME[k]}` : g[k] > 0 ? `still needed ${g[k] === 1 ? "one more" : g[k]} ${g[k] === 1 ? NAME[k] : PLURAL[k]}` : `wanted a better ${NAME[k]}`; }
  else if (have < TARGET[k]) { need = .46 + .05 * (TARGET[k] - have); why = `wanted cover for their ${PLURAL[k]}`; }
  else { need = .24; why = "took a bargain"; }
  if (p.os) { const good = t.squad.filter(b => data.players[b.id].os && data.players[b.id].r >= 74).length; const free = data.maxOverseas - t.os; if (good >= 4) need *= up > 8 ? .8 : .6; if (good >= 6) need *= .6; if (free <= 1) need *= .85; }
  // 2. Supply and demand in this player's own group: how many this good are still to come, against how many tables look short.
  const alts = (rm.g[gp] ?? []).filter(x => x >= p.r - 3).length; const rivals = rivalsFor(data, s, code, p); const ratio = alts / Math.max(1, rivals.length);
  const scar = alts === 0 ? (rivals.length ? 1.22 : 1.1) : ratio >= 2 ? .8 : ratio >= 1 ? .9 : ratio >= .5 ? 1.02 : 1.12;
  if (alts === 0 && up >= 3 && p.r >= 72) { why = `saw no other ${groupName(gp)} this good left`; if (rivals.length) aim = { k: "last" }; }
  // 3. Money in the room against talent left in the room.
  const infl = Math.pow(Math.min(3, Math.max(.4, rm.infl)), rm.infl > 1 ? .9 : .7) * (mini ? 2.1 : 1.06);
  // 4. Opinion: the game's own form guide, this table's view of it, its taste, and how bold it feels today.
  const form = Math.exp(.2 * gauss(hash(s.cfg.seed, "form", p.id))); const view = Math.exp(lv.sig * gauss(hash(s.cfg.seed, "view", s.round, p.id, code)) - .02); const taste = (k === "P" ? per.pace : k === "S" ? per.spin : k === "BAT" ? per.bat : k === "AR" ? per.ar : per.wk) * (p.r >= 84 ? per.star : 1) * (p.cat === "U" ? per.youth : 1) * (p.os ? per.os : 1) * (p.pt === code ? per.loyal : 1);
  const w = worth(p); const est = w * infl; let v = est * need * scar * form * view * taste * lv.lift * plan.bold * styleLift(plan.style, p, rm.prog);
  const free = freeMoney(data, t); const open = (x: TeamState) => Math.max(2, Math.min(data.maxSquad, 23) - x.squad.length);
  const wealth = free / open(t) / Math.max(20, rm.perPlace); v *= Math.min(1.5, Math.max(.72, Math.pow(wealth, .34)));
  // 5. Its own wish list. In a mini auction a table comes for one or two pieces, and that is where record prices come from.
  const target = plan.targets.includes(p.id) && up >= 1;
  if (target) { v *= mini ? 1.3 + q[0] * .25 : 1.12 + q[0] * .18; why = `had ${p.n} at the top of their list`; aim = { k: "target" }; }
  // 6. A fight it lost a moment ago: the next good player like that one costs more. If a clearly better one is still to come, it waits for that one instead.
  const better = (rm.later[gp] ?? []).filter(x => x.r >= p.r + 2).sort((a, b) => b.r - a.r || (a.id < b.id ? -1 : 1))[0];
  let hurt = up >= 3 ? sting(data, s, code, p) : null; if (hurt && better) { hurt = null; aim ??= { k: "wait", ref: better.id }; }
  if (hurt) { v *= 1 + hurt.b * per.heat; if (!target) { why = `missed out on ${short(data, hurt.l.id)} earlier and were not going to miss again`; aim = { k: "panic", ref: hurt.l.id }; } }
  // 7. Walking away: someone as good is still to come in the list, so there is no need to fight for this one.
  const keen = target || !!hurt;
  if (!keen && g[k] <= 1) { const next = (rm.later[gp] ?? []).filter(x => x.r >= p.r - 1).sort((a, b) => b.r - a.r || (a.id < b.id ? -1 : 1))[0]; if (next) { v *= plan.style === "patient" ? .8 : plan.style === "early" ? .96 : .88; aim ??= { k: "wait", ref: next.id }; } }
  // 8. A table that can take its old player back with a Right to Match lets the others set the price.
  if (!rtm && p.rtm === code && t.rtm > 0) { v *= .82; if (!aim || aim.k === "wait") aim = { k: "hold" }; }
  // 9. The plan: what else must this purse buy? A wanted player may take a bigger slice.
  let plannedCost = 0, holes = 0; const teamsIn = Math.max(1, s.codes.length);
  for (const j of Object.keys(g) as Kind[]) { const n = g[j] - (j === k && up >= 3 && g[k] > 0 ? 1 : 0); for (let i = 0; i < n; i++) { const rr = rm.left[j][Math.min(rm.left[j].length - 1, Math.round(teamsIn * (.35 + i * .7)))]; if (rr == null) continue; plannedCost += worth({ ...p, role: j === "P" || j === "S" ? "BOWL" : j, st: j === "S" ? "S" : "P", r: rr, os: 0 }) * infl; holes++; } }
  // Money it is keeping back for players on its list who are still to come.
  let reserve = 0; for (const id of plan.targets) { if (id === p.id || !rm.coming.has(id)) continue; const tp = data.players[id]; if (!canTake(data, t, tp) || tp.r - holderOf(data, t, kindOf(tp)) < 1) continue; reserve += worth(tp) * infl * .6; }
  const pot = Math.max(free * (target ? .6 : .4), free - (target ? reserve * .5 : reserve));
  const share = est / Math.max(1, est + plannedCost); const late = rm.lots <= s.codes.length * 2 || holes === 0; const slice = late ? .9 : keen ? Math.max(share * 1.55 + .06, mini ? .7 : .45) : share * 1.55 + .06;
  const cap = Math.max(base, pot * Math.min(.98, slice) * (p.r >= 84 ? per.star : 1)); if (v > cap) { v = cap; if (reserve > 0 && !keen && pot < free * .7 && cap < est * need) aim ??= { k: "wait", ref: plan.targets.find(id => id !== p.id && rm.coming.has(id)) }; }
  // 10. Spare cash late in the day is worth nothing, so a rich table with few places left opens up.
  const places = Math.max(1, data.maxSquad - t.squad.length); if (late && up >= (mini ? -5 : 0) && free / places > w * 1.4) { const was = v; v = Math.max(v, Math.min(free * .5, w * (1.15 + q[1] * .5) * lv.lift)); if (v > was * 1.05 && !keen) { why = "had money to burn and few places left"; aim = { k: "rich" }; } }
  // 11. A squad must reach the minimum: someone useful at base price beats an empty seat.
  const need2 = data.minSquad - t.squad.length; if (v < base && need2 > 0 && q[2] < Math.min(.8, .1 + need2 / Math.max(6, rm.lots) * .55 + (s.round > 0 ? .22 : 0)) * Math.min(1, need + .15)) { v = base * (1 + q[3] * .3); why = "had places to fill"; }
  // 12. Now and then it gets personal.
  if (w >= 250 && up >= 3 && q[4] < .07 * per.heat) { v *= 1.1 + q[5] * .16; if (!keen) why = "had decided not to lose this one"; }
  if (v > 1500) v = 1500 * Math.pow(v / 1500, .58); // past fifteen crore every extra crore needs a much better reason
  let limit = Math.round(Math.min(v, maxBid(data, t)));
  // 13. Making a rival pay: a table that does not need this player may still push the price up for a richer table that does.
  // It never pushes past what the player is fairly worth, so if the rival walks away it is left with a fair buy, not a disaster.
  if (!rtm && !keen && aim?.k !== "hold" && est >= 400 && free >= est * 3.5 && limit < est * .8 && q[6] < .32 * per.heat * (mini ? .8 : 1)) {
    let R: Code | null = null, best = 0; for (const c of rivals) { const x = s.teams[c]!; if (p.r - holderOf(data, x, k) < 6 || freeMoney(data, x) < est * 1.4) continue; const pp = freeMoney(data, x) / open(x); if (pp > best) { best = pp; R = c; } }
    const push = Math.round(Math.min(est * (.48 + q[7] * .14), free * .25, maxBid(data, t)));
    if (R && best >= free / open(t) * 1.2 && push > limit * 1.12 && push > base * 1.5) { aim = { k: "drain", ref: R, own: limit }; limit = push; }
  }
  return { limit, why, aim };
}

/* ---------- during the bidding ---------- */
/** The most a bot will go to right now. A table that is only pushing a rival's price goes past its own value only while that rival holds the bid. */
export function ceilNow(s: GameState, c: Code): number {
  const l = s.lot!; const ce = l.ceil[c] ?? 0; const a = l.aim?.[c]; return a?.k === "drain" && l.leader !== a.ref ? Math.min(ce, a.own ?? 0) : ce;
}
/** Chance that a bot in a bidding war puts its paddle down at this price, judged afresh at every raise. */
export function foldChance2(s: GameState, code: Code): number {
  const l = s.lot!; const ce = ceilNow(s, code) || 1; const x = l.ask / ce; if (x < .62) return 0; const per = PERSONAS[code]; const lead = l.leader ? s.teams[l.leader]! : null; const t = s.teams[code]!;
  let f = Math.pow((x - .62) / .38, 1.4) * .3; if (lead && lead.purse > t.purse * 1.6) f += .06; if (l.ask > t.purse * .4) f += .07;
  const a = l.aim?.[code]; if (a && (a.k === "target" || a.k === "panic" || a.k === "last")) f *= .55; else if (a?.k === "drain") f = f * 2 + .08;
  if (l.leader && l.leader === nemesis(s, code)) f *= .7;
  const lv = s.cfg.bots === "easy" ? 1.5 : s.cfg.bots === "shark" ? .6 : 1; return Math.min(.6, f * lv / per.heat);
}
/** The reason shown after a sale. Worked out when the lot opened, so it reflects what the table knew then. */
export function saleWhy(data: SeasonData, s: GameState, team: Code, how: "bid" | "rtm"): string | undefined {
  const l = s.lot; if (!l || s.cfg.seats[team]?.kind === "human") return undefined;
  if (how === "rtm") return "used a Right to Match card to keep their old player";
  const a = l.aim?.[team]; if (a?.k === "drain") return `were only pushing ${a.ref}'s price, and ended up buying`;
  return l.why?.[team];
}

/* ---------- for the screen ---------- */
/** One line on what a bot table seems to be after right now. Built only from the plan and memory, so it is the same on every screen. */
export function moodOf(data: SeasonData, s: GameState, c: Code): string {
  const t = s.teams[c]!; const m = s.mind; if (!m) return ""; if (t.squad.length >= data.maxSquad) return "Squad full";
  if (maxBid(data, t) < 60) return "Almost out of money";
  for (let i = m.lost.length - 1; i >= 0; i--) { const l = m.lost[i]; if (m.n - l.n > 8) break; if (l.team === c && l.near >= .9) return `Lost ${short(data, l.id)}, wants the next one`; }
  const coming = new Set(s.queue.slice(s.qi).map(x => x.id)); if (s.lot) coming.add(s.lot.id);
  const tg = m.plan[c]!.targets.filter(id => coming.has(id)).map(id => short(data, id)); if (tg.length) return `After ${tg.join(" and ")}`;
  const got = m.plan[c]!.targets.filter(id => s.results[id]?.team === c).length; if (got) return got === m.plan[c]!.targets.length ? "Got everyone on their list" : "Got part of their list";
  return freeMoney(data, t) / Math.max(1, data.maxSquad - t.squad.length) > 150 ? "Plenty of money left" : "Shopping for value";
}
