import type { Action, Bid, Code, GameConfig, GameEvent, GameState, Lot, Player, Result, SeasonData, TeamState } from "./types.ts";
import { hash, roll } from "./rng.ts";
import { botCeiling, botNominations, canTake, foldChance, kindOf, market, maxBid, needFactor, worth } from "./bots.ts";
import { brainOf, ceilNow, foldChance2, makeMind, readRoom, remember, saleWhy, think2, type Room } from "./brain.ts";
import { advancePost, applyPost, openPost } from "./trade.ts";

/** Bump whenever a change could make two copies of the same room play differently. A tab still running older code is asked to refresh. */
export const ENGINE = 5;
export const TEAM_ORDER: Code[] = ["CSK", "MI", "RCB", "KKR", "DC", "PBKS", "RR", "SRH", "GT", "LSG"];
export const PACE = {
  real: { open: 13000, once: 5200, twice: 8400, sold: 11500, result: 4800, setcard: 4200, bot: 1.35, nom: 60000, rtm: 14000 },
  brisk: { open: 8000, once: 3200, twice: 5200, sold: 7000, result: 3400, setcard: 2800, bot: .8, nom: 45000, rtm: 12000 },
  quick: { open: 5600, once: 2100, twice: 3400, sold: 4700, result: 2400, setcard: 2000, bot: .5, nom: 30000, rtm: 9000 },
} as const;
const GRACE = 450;
/** Two minutes for a person to settle a Right to Match, whatever the pace. */
export const RTM_SECONDS = 120;
const FORMAT = {
  blitz: { lots: 32, accel: [18], nom: 4 },
  highlights: { lots: 64, accel: [36, 14], nom: 6 },
  full: { lots: 999, accel: [110, 50, 20], nom: 14 },
} as const;

export function nextAsk(data: SeasonData, lot: Pick<Lot, "price" | "leader">, base: number): number {
  if (!lot.leader) return base;
  for (const [lim, st] of data.steps) if (lot.price < lim) return lot.price + st;
  return lot.price + 25;
}
export function stepAt(data: SeasonData, price: number): number { for (const [lim, st] of data.steps) if (price < lim) return st; return 25; }
export { maxBid, canTake, kindOf, needFactor };

function emit(s: GameState, e: Omit<GameEvent, "id" | "t">) { s.ev.push({ id: ++s.evId, t: s.t, ...e }); if (s.ev.length > 70) s.ev.splice(0, s.ev.length - 70); }
const isHuman = (s: GameState, c: Code) => s.cfg.seats[c]?.kind === "human";

export function createGame(data: SeasonData, cfg: GameConfig, now: number): GameState {
  if (!data.sets) throw new Error("This season has no auction pool yet");
  const codes = TEAM_ORDER.filter(c => data.teams[c]);
  const teams: GameState["teams"] = {};
  for (const c of codes) {
    const t = data.teams[c]!; const squad = t.squad.map(id => ({ id, price: null, how: "kept" as const }));
    const u = UNCAPPED_KEPT[data.season]?.[c] ?? 0;
    teams[c] = { code: c, purse: t.purse, squad, os: t.squad.filter(i => data.players[i].os).length, rtm: t.rtm ?? 0, keptU: u, keptC: squad.length - u };
  }
  const f = FORMAT[cfg.format];
  let main = data.sets.filter(x => x.no <= data.accelAfter).flatMap(x => x.ids.map(id => ({ id, set: x.no, label: x.code })));
  if (main.length > f.lots) {
    const keep = new Set([...main].sort((a, b) => rankLot(data.players[b.id]) - rankLot(data.players[a.id]) || (a.id < b.id ? -1 : 1)).slice(0, f.lots).map(x => x.id));
    main = main.filter(x => keep.has(x.id));
  }
  const rng = hash(cfg.seed, "game", cfg.season);
  const s: GameState = {
    cfg, t: now, phase: "intro", until: now + (cfg.introMs ?? 5200), paused: false, pausedAt: 0, speed: 1, rng, teams, codes,
    queue: main, qi: 0, round: 0, maxRounds: f.accel.length, setNow: -1, setLabel: "", lot: null, rtm: null, last: null,
    results: {}, unsold: [], noms: {}, nomDone: [], ev: [], evId: 0, vLeft: 0, vStart: 0, purseStart: 0,
  };
  // Expected spend still to come: what is in the main sets plus the best of the rest for the accelerated rounds.
  const inMain = new Set(main.map(x => x.id)); let v = 0; for (const x of main) v += expect(data.players[x.id]);
  const rest = Object.values(data.players).filter(p => p.b != null && !inMain.has(p.id)).map(expect).sort((a, b) => b - a);
  let cap = 0; for (const n of f.accel) cap += n; for (let i = 0; i < Math.min(rest.length, cap); i++) v += rest[i];
  s.vStart = s.vLeft = v; for (const c of codes) s.purseStart += teams[c]!.purse;
  if (brainOf(s) >= 2) s.mind = makeMind(data, s);
  emit(s, { k: "start" });
  return s;
}
const UNCAPPED_KEPT: Record<number, Partial<Record<Code, number>>> = { 2025: { CSK: 1, DC: 1, GT: 2, KKR: 2, LSG: 2, PBKS: 2, RR: 1, RCB: 1 } };
const rankLot = (p: Player) => p.r + (p.rp ? Math.min(14, p.rp / 120) : 0);
const expect = (p: Player) => p.r >= 62 ? worth(p) : 0;
/** The speed used by "skip to" and "run the rest": several players a second. */
export const FAST = 600;
const dur = (s: GameState, ms: number) => Math.max(s.speed > 4 ? 1 : 60, Math.round(ms / s.speed));
/** Once every person has left a player, the rest of the bidding plays out in about three seconds. */
export const RUSH = { bids: 1150, call: 850, open: 650, result: 1700 };
const rushed = (s: GameState, ms: number) => s.speed > 4 ? Math.max(1, Math.round(ms / s.speed)) : ms;
const noOneLeft = (s: GameState) => s.codes.some(c => isHuman(s, c)) && humansOut(s);
function startRush(data: SeasonData, s: GameState) {
  const l = s.lot!; if (l.rush || s.phase !== "lot" || !noOneLeft(s)) return; l.rush = s.t; l.call = 0; if (l.leader) l.lastAt = s.t; else l.openedAt = s.t;
  l.deadline = s.until = s.t + rushed(s, l.leader ? RUSH.call : RUSH.open); planBot(data, s);
}
/** In a room of friends: when every other person has left and no bot wants in, the last bidder does not sit through the full count. */
const QUICK_CALL = 2600;
function quickCall(s: GameState) {
  const l = s.lot!; if (s.phase !== "lot" || l.rush || !l.leader || l.plan || !isHuman(s, l.leader)) return;
  const others = s.codes.filter(c => c !== l.leader && isHuman(s, c)); if (!others.length || others.some(c => !l.passed.includes(c))) return;
  const at = s.t + dur(s, QUICK_CALL); if (at < l.deadline) l.deadline = s.until = at;
}
/** True when no person can still act on this lot, so the room may move quickly. */
export function humansOut(s: GameState): boolean {
  if (!s.lot) return false;
  for (const c of s.codes) if (isHuman(s, c) && s.lot.leader !== c && !s.lot.passed.includes(c)) return false;
  for (const c of s.codes) if (isHuman(s, c) && s.lot.leader === c) return false;
  return true;
}
export function canBid(data: SeasonData, s: GameState, c: Code, amt?: number): string | null {
  const l = s.lot, t = s.teams[c]; if (!l || s.phase !== "lot" || !t) return "No player is up right now";
  if (s.paused) return "Auction is paused";
  if (l.leader === c) return "You hold the highest bid";
  if (t.squad.length >= data.maxSquad) return "Your squad is full (25)";
  if (data.players[l.id].os && t.os >= data.maxOverseas) return "You already have 8 overseas players";
  const a = amt ?? l.ask; if (a < l.ask) return "The price has moved up";
  if (a > maxBid(data, t)) return "That is over your spending limit";
  return null;
}

function openNext(data: SeasonData, s: GameState) {
  s.lot = null; s.rtm = null;
  const anyRoom = s.codes.some(c => maxBid(data, s.teams[c]!) >= data.minBase);
  if (!anyRoom) return finish(data, s);
  if (s.qi >= s.queue.length) {
    if (s.round >= s.maxRounds || !poolLeft(data, s).length) return finish(data, s);
    return startNominations(data, s);
  }
  const q = s.queue[s.qi];
  if (q.set !== s.setNow) { endSkip(s); s.setNow = q.set; s.setLabel = q.label; s.phase = "setcard"; s.until = s.t + dur(s, PACE[s.cfg.pace].setcard); emit(s, { k: "set", text: q.label }); return; }
  openLot(data, s);
}
function openLot(data: SeasonData, s: GameState) {
  const q = s.queue[s.qi++]; const p = data.players[q.id]; const pc = PACE[s.cfg.pace];
  const lot: Lot = { id: p.id, round: s.round, ask: p.b!, price: 0, leader: null, bids: [], openedAt: s.t, lastAt: s.t, deadline: 0, call: 0, passed: [], ceil: {}, plan: null };
  s.lot = lot; s.phase = "lot"; const two = brainOf(s) >= 2; const mk = two ? readRoom(data, s) : market(data, s);
  if (two) { s.mind!.n++; lot.why = {}; lot.aim = {}; }
  for (const c of s.codes) { if (!canTake(data, s.teams[c]!, p) || maxBid(data, s.teams[c]!) < p.b! || (isHuman(s, c) && s.skipSet?.[c] === q.set)) lot.passed.push(c); else if (!isHuman(s, c)) { if (two) setMind(data, s, c, mk as Room); else lot.ceil[c] = botCeiling(data, s, c, p, mk); } }
  s.vLeft = Math.max(0, s.vLeft - expect(p));
  lot.deadline = s.t + dur(s, pc.open); s.until = lot.deadline;
  emit(s, { k: "open", pid: p.id, amt: p.b });
  planBot(data, s); startRush(data, s);
}
/** Brain 2: a bot's limit and reason for the lot in play. */
function setMind(data: SeasonData, s: GameState, c: Code, rm?: Room) {
  const l = s.lot!; const th = think2(data, s, c, data.players[l.id], rm); l.ceil[c] = th.limit; l.why![c] = th.why; if (th.aim) l.aim![c] = th.aim; else delete l.aim![c];
}
function planBot(data: SeasonData, s: GameState) {
  const l = s.lot!; l.plan = null; const want: Code[] = []; const two = brainOf(s) >= 2; const ceil: Partial<Record<Code, number>> = two ? {} : l.ceil;
  for (const c of s.codes) { if (isHuman(s, c) || c === l.leader || l.passed.includes(c)) continue; const ce = two ? (ceil[c] = ceilNow(s, c)) : l.ceil[c] ?? 0; if (ce < l.ask || maxBid(data, s.teams[c]!) < l.ask) continue; if (l.leader && roll(s) < (two ? foldChance2(s, c) : foldChance(s, c))) { l.passed.push(c); continue; } want.push(c); }
  if (!want.length) return;
  const recent: Code[] = []; for (let i = l.bids.length - 1; i >= 0 && recent.length < 2; i--) if (!recent.includes(l.bids[i].team)) recent.push(l.bids[i].team);
  const pc = PACE[s.cfg.pace]; const duel = want.find(c => recent.includes(c));
  let who: Code, d: number;
  const x = roll(s), y = roll(s), w = roll(s);
  if (duel && (w < .9 || want.length === 1)) {
    who = duel; const heat = l.ask / Math.max(1, ceil[who]!);
    d = heat > .9 ? 1500 + x * 3900 : heat > .75 ? 900 + x * 2200 : heat > .5 ? 520 + x * 1150 : 320 + x * 620;
  } else {
    let tot = 0; const ws = want.map(c => { const e = Math.pow(ceil[c]! / l.ask, .6); tot += e; return e; });
    let pick = y * tot; let i = 0; while (i < ws.length - 1 && pick > ws[i]) { pick -= ws[i]; i++; } who = want[i];
    d = l.bids.length === 0 ? 1700 + x * 2600 : l.ask < ceil[who]! * .5 ? 700 + x * 1900 : 1500 + x * 4300;
  }
  d = Math.min(d * pc.bot, (l.leader ? pc.sold : pc.open) - 420);
  l.plan = { team: who, at: s.t + (l.rush ? Math.max(s.speed > 4 ? 1 : 9, Math.round((l.rush + rushed(s, RUSH.bids) - s.t) / 7)) : dur(s, d)) };
}
/** Usually the next step. Far below its limit a bot may jump ahead to shake off the others. */
function botRaise(data: SeasonData, s: GameState, team: Code): number {
  const l = s.lot!; const ce = brainOf(s) >= 2 ? ceilNow(s, team) : l.ceil[team] ?? 0; const x = roll(s), y = roll(s); if (!l.leader || l.ask > ce * .42 || x > (s.cfg.pace === "real" ? .12 : .3)) return l.ask;
  return Math.min(l.ask + stepAt(data, l.ask) * (2 + Math.floor(y * 3)), maxBid(data, s.teams[team]!));
}
function placeBid(data: SeasonData, s: GameState, team: Code, amt: number) {
  const l = s.lot!; const jump = !!l.leader && amt > l.ask || !l.leader && amt > l.ask;
  l.price = amt; l.leader = team; l.bids.push({ team, amt, t: s.t } as Bid); l.lastAt = s.t; l.call = 0;
  l.ask = nextAsk(data, l, data.players[l.id].b!);
  if (isHuman(s, team)) l.rush = 0; l.deadline = s.t + (l.rush ? rushed(s, RUSH.call) : dur(s, PACE[s.cfg.pace].sold)); s.until = l.deadline;
  const i = l.passed.indexOf(team); if (i >= 0 && isHuman(s, team)) l.passed.splice(i, 1);
  emit(s, { k: "bid", team, amt, pid: l.id, jump });
  planBot(data, s); quickCall(s);
}
function rtmAllowed(data: SeasonData, s: GameState, p: Player, buyer: Code, price: number): Code | null {
  const c = p.rtm; if (!c || c === buyer || !s.teams[c]) return null; const t = s.teams[c]!;
  if (t.rtm <= 0 || !canTake(data, t, p) || maxBid(data, t) < price) return null;
  if (p.cat === "U" ? t.keptU >= 2 : t.keptC >= 5) return null;
  return c;
}
/** Whose choice it is right now. */
export const rtmTurn = (s: GameState): Code | null => s.rtm ? s.rtm.stage === "raise" ? s.rtm.buyer : s.rtm.team : null;
/** How long they get. Bots and fast-forward use the short timer. */
export function rtmWait(s: GameState, c: Code): number { return s.cfg.rtmMs && isHuman(s, c) && s.speed <= 4 ? s.cfg.rtmMs : dur(s, PACE[s.cfg.pace].rtm); }
/** Decides what a bot will say at this stage, and when. */
function rtmBot(data: SeasonData, s: GameState, q: number) {
  const r = s.rtm!; const l = s.lot!; const p = data.players[l.id]; const two = brainOf(s) >= 2; const holder = () => two ? think2(data, s, r.team, p, undefined, true).limit : botCeiling(data, s, r.team, p);
  if (r.stage === "ask") { const ce = holder(); r.botAt = s.t + dur(s, (2200 + roll(s) * 2200) * q); r.botSays = ce * 1.05 >= l.price ? 1 : 0; }
  else if (r.stage === "raise") {
    const ce = Math.max((two ? ceilNow(s, r.buyer) : l.ceil[r.buyer]) ?? 0, 0) * (1.02 + roll(s) * .16); const mb = maxBid(data, s.teams[r.buyer]!);
    let a = Math.min(Math.round(ce), mb); a = Math.floor(a / 25) * 25; r.botSays = a > r.price ? a : r.price; r.botAt = s.t + dur(s, (2600 + roll(s) * 2600) * q);
  } else { const ce = holder(); r.botSays = ce * 1.08 >= r.finalPrice && maxBid(data, s.teams[r.team]!) >= r.finalPrice ? 1 : 0; r.botAt = s.t + dur(s, (2400 + roll(s) * 2400) * q); }
}
function hammer(data: SeasonData, s: GameState) {
  const l = s.lot!; const p = data.players[l.id];
  if (!l.leader) { const res: Result = { s: "unsold", round: s.round, bids: 0 }; s.results[p.id] = res; s.unsold.push(p.id); s.last = { id: p.id, res }; s.phase = "result"; s.until = s.t + (l.rush ? Math.round(RUSH.result * .7 / Math.max(1, s.speed)) : dur(s, PACE[s.cfg.pace].result * .6)); emit(s, { k: "unsold", pid: p.id }); return; }
  const rt = rtmAllowed(data, s, p, l.leader, l.price);
  if (rt) {
    if (l.rush && isHuman(s, rt)) l.rush = 0; const q = l.rush ? .12 : 1;
    s.phase = "rtm"; s.until = s.t + rtmWait(s, rt);
    s.rtm = { team: rt, buyer: l.leader, price: l.price, stage: "ask", until: s.until, finalPrice: l.price, botAt: null, botSays: null };
    emit(s, { k: "rtmAsk", team: rt, pid: p.id, amt: l.price });
    if (!isHuman(s, rt)) rtmBot(data, s, q);
    return;
  }
  sell(data, s, l.leader, l.price, "bid");
}
function sell(data: SeasonData, s: GameState, team: Code, price: number, how: "bid" | "rtm") {
  const l = s.lot!; const p = data.players[l.id]; const t = s.teams[team]!;
  t.purse -= price; t.squad.push({ id: p.id, price, how }); if (p.os) t.os++;
  if (how === "rtm") { t.rtm--; if (p.cat === "U") t.keptU++; else t.keptC++; }
  let under: Code | undefined; for (let i = l.bids.length - 1; i >= 0; i--) if (l.bids[i].team !== team) { under = l.bids[i].team; break; }
  const res: Result = { s: "sold", team, price, how, under, round: s.round, bids: l.bids.length };
  if (s.mind) { const why = saleWhy(data, s, team, how); if (why) res.why = why; remember(data, s, team, price); }
  const ui = s.unsold.indexOf(p.id); if (ui >= 0) s.unsold.splice(ui, 1);
  s.results[p.id] = res; s.last = { id: p.id, res }; s.rtm = null; s.phase = "result"; s.until = s.t + dur(s, l.rush ? RUSH.result : PACE[s.cfg.pace].result);
  emit(s, { k: "sold", team, amt: price, pid: p.id, text: how });
  if (t.squad.length >= data.maxSquad) emit(s, { k: "full", team });
}
function rtmSay(data: SeasonData, s: GameState, yes: boolean, amt?: number) {
  const r = s.rtm!; const l = s.lot!; const p = data.players[l.id]; const q = l.rush ? .1 : 1;
  if (r.stage === "ask") {
    if (!yes) { emit(s, { k: "rtmNo", team: r.team, pid: p.id }); return sell(data, s, r.buyer, r.price, "bid"); }
    r.stage = "raise"; r.until = s.until = s.t + rtmWait(s, r.buyer); r.botAt = null; emit(s, { k: "rtmYes", team: r.team, pid: p.id, amt: r.price });
    if (!isHuman(s, r.buyer)) rtmBot(data, s, q);
  } else if (r.stage === "raise") {
    const a = yes && amt ? Math.min(Math.max(Math.round(amt / 5) * 5, r.price), maxBid(data, s.teams[r.buyer]!)) : r.price;
    r.finalPrice = Math.max(a, r.price); r.stage = "match"; r.until = s.until = s.t + rtmWait(s, r.team); r.botAt = null;
    emit(s, { k: "rtmRaise", team: r.buyer, pid: p.id, amt: r.finalPrice });
    if (r.finalPrice === r.price) return rtmSay(data, s, true);
    if (!isHuman(s, r.team)) rtmBot(data, s, q);
  } else {
    if (yes && maxBid(data, s.teams[r.team]!) >= r.finalPrice) { emit(s, { k: "rtmMatch", team: r.team, pid: p.id, amt: r.finalPrice }); return sell(data, s, r.team, r.finalPrice, "rtm"); }
    emit(s, { k: "rtmNo", team: r.team, pid: p.id }); sell(data, s, r.buyer, r.finalPrice, "bid");
  }
}
/** Everyone still available: never called, or called and unsold. */
export function poolLeft(data: SeasonData, s: GameState): string[] {
  const queued = new Set<string>(); for (let i = s.qi; i < s.queue.length; i++) queued.add(s.queue[i].id);
  const out: string[] = []; const all = [...data.sets!.flatMap(x => x.ids), ...(data.extras || [])];
  for (const id of all) { const r = s.results[id]; if (r?.s === "sold" || queued.has(id) || s.lot?.id === id) continue; out.push(id); }
  return out;
}
function startNominations(data: SeasonData, s: GameState) {
  endSkip(s); s.round++; s.phase = "nominate"; s.noms = {}; s.nomDone = []; s.lot = null; s.last = null;
  const hum = s.codes.some(c => isHuman(s, c) && s.teams[c]!.squad.length < data.maxSquad);
  s.until = s.t + Math.round((hum ? PACE[s.cfg.pace].nom : 2500) / s.speed); emit(s, { k: "nominate", text: String(s.round) });
}
export const nomLimit = (s: GameState) => FORMAT[s.cfg.format].nom;
function closeNominations(data: SeasonData, s: GameState) {
  const pool = poolLeft(data, s); const inPool = new Set(pool); const f = FORMAT[s.cfg.format]; const votes = new Map<string, number>(); const humanPick = new Set<string>();
  for (const c of s.codes) {
    const t = s.teams[c]!; if (t.squad.length >= data.maxSquad) continue;
    let ids: string[]; if (isHuman(s, c)) { ids = (s.noms[c] || []).filter(i => inPool.has(i)).slice(0, f.nom); ids.forEach(i => humanPick.add(i)); }
    else ids = botNominations(data, s, c, pool, Math.max(2, Math.min(f.nom, Math.ceil((data.maxSquad - t.squad.length) * .9))));
    for (const i of ids) votes.set(i, (votes.get(i) || 0) + 1);
  }
  const order = new Map(pool.map((id, i) => [id, i])); const cap = f.accel[s.round - 1];
  let list = [...votes.keys()].sort((a, b) => Number(humanPick.has(b)) - Number(humanPick.has(a)) || (votes.get(b)! * 4 + data.players[b].r) - (votes.get(a)! * 4 + data.players[a].r) || order.get(a)! - order.get(b)!).slice(0, cap);
  list = list.sort((a, b) => order.get(a)! - order.get(b)!);
  const label = `R${s.round}`; s.queue = list.map(id => ({ id, set: 900 + s.round, label })); s.qi = 0; emit(s, { k: "round", text: String(list.length) });
  openNext(data, s);
}
/** Teams below the minimum are completed from the remaining pool at reserve price. */
function finish(data: SeasonData, s: GameState) {
  endSkip(s); s.lot = null; s.rtm = null; const pool = poolLeft(data, s).map(i => data.players[i]).sort((a, b) => b.r - a.r || (a.id < b.id ? -1 : 1)); const used = new Set<string>();
  let guard = 0;
  for (let again = true; again && guard++ < 30;) {
    again = false;
    for (const c of s.codes) {
      const t = s.teams[c]!; if (t.squad.length >= data.minSquad) continue;
      const pick = pool.filter(p => !used.has(p.id) && canTake(data, t, p) && p.b! <= maxBid(data, t)).map(p => ({ p, w: p.r * needFactor(data, t, p) })).sort((a, b) => b.w - a.w || (a.p.id < b.p.id ? -1 : 1))[0];
      if (!pick) continue; const p = pick.p; used.add(p.id); t.purse -= p.b!; t.squad.push({ id: p.id, price: p.b!, how: "desk" }); if (p.os) t.os++;
      s.results[p.id] = { s: "sold", team: c, price: p.b!, how: "desk", round: 9, bids: 0 }; again = true;
    }
  }
  s.phase = "done"; s.until = Infinity; emit(s, { k: "done" }); s.post = openPost(data, s);
}

/** Changes the auction speed at `ts`, stretching or squeezing every timer still running. */
function setSpeed(s: GameState, to: number, ts: number) {
  const v = [1, 2, 4, FAST].includes(to) ? to : 1; if (v === s.speed) return false; const ratio = s.speed / v; const was = s.speed; s.speed = v;
  const sq = (t: number) => t === Infinity ? t : Math.round(ts + Math.max(0, t - ts) * ratio);
  const turn = s.cfg.rtmMs ? rtmTurn(s) : null; // a person's two minutes do not shrink at 2x or 4x
  if (turn && isHuman(s, turn)) { if (was > 4 || v > 4) s.until = ts + rtmWait(s, turn); } else s.until = sq(s.until);
  const l = s.lot; if (l) { l.deadline = sq(l.deadline); if (l.plan) l.plan.at = sq(l.plan.at); } if (s.rtm) { s.rtm.until = s.until; if (s.rtm.botAt != null) s.rtm.botAt = sq(s.rtm.botAt); }
  return true;
}
/** True when every person at a table has skipped this set (or cannot buy any more), so it can run at full speed. */
function allSkipping(data: SeasonData, s: GameState) { const hum = s.codes.filter(c => isHuman(s, c)); return hum.length > 0 && hum.some(c => s.skipSet?.[c] === s.setNow) && hum.every(c => s.skipSet?.[c] === s.setNow || s.teams[c]!.squad.length >= data.maxSquad); }
/** A set has ended: everyone is back in, at the speed they had before. */
function endSkip(s: GameState) { if (!s.skipSet) return; s.skipSet = undefined; if (s.skipFrom != null) { const v = s.skipFrom; s.skipFrom = undefined; setSpeed(s, v, s.t); } }

/** Runs everything that should have happened by `now`. */
export function advance(data: SeasonData, s: GameState, now: number): void {
  let guard = 0;
  while (!s.paused && s.phase !== "done" && guard++ < 200000) {
    const l = s.lot; let at = s.until;
    if (s.phase === "lot" && l) {
      const len = l.leader ? l.deadline - l.lastAt : l.deadline - l.openedAt; const pc = PACE[s.cfg.pace]; const full = l.leader ? pc.sold : pc.open;
      const once = (l.leader ? l.lastAt : l.openedAt) + Math.round(len * (l.leader ? pc.once / pc.sold : .62)); const twice = (l.leader ? l.lastAt : l.openedAt) + Math.round(len * (l.leader ? pc.twice / pc.sold : .82)); void full;
      const cand: [number, () => void][] = [];
      if (l.plan) cand.push([l.plan.at, () => { const pl = l.plan!; l.plan = null; if (l.leader !== pl.team && l.ask <= maxBid(data, s.teams[pl.team]!)) placeBid(data, s, pl.team, botRaise(data, s, pl.team)); else planBot(data, s); }]);
      if (l.call < 1) cand.push([once, () => { l.call = 1; }]); else if (l.call < 2) cand.push([twice, () => { l.call = 2; }]);
      cand.push([l.deadline + (s.cfg.online ? GRACE : 0), () => hammer(data, s)]);
      let best = cand[0]; for (const c of cand) if (c[0] < best[0]) best = c;
      if (best[0] > now) break; s.t = Math.max(s.t, best[0]); best[1](); continue;
    }
    if (s.phase === "rtm" && s.rtm) {
      const r = s.rtm; if (r.botAt != null && r.botAt < at) at = r.botAt;
      if (at > now) break; s.t = Math.max(s.t, at);
      if (r.botAt != null && at === r.botAt) { const say = r.botSays!; r.botAt = null; if (r.stage === "raise") rtmSay(data, s, say > r.price, say); else rtmSay(data, s, say === 1); }
      else rtmSay(data, s, false);
      continue;
    }
    if (at > now) break; s.t = Math.max(s.t, at);
    if (s.phase === "intro" || s.phase === "result") openNext(data, s);
    else if (s.phase === "setcard") openLot(data, s);
    else if (s.phase === "nominate") closeNominations(data, s);
    else break;
  }
  if (s.phase === "done") advancePost(data, s, now);
  if (!s.paused && now > s.t) s.t = now;
}
function shift(s: GameState, d: number) {
  s.until += d; const l = s.lot; if (l) { l.openedAt += d; l.lastAt += d; l.deadline += d; if (l.rush) l.rush += d; if (l.plan) l.plan.at += d; }
  if (s.rtm) { s.rtm.until += d; if (s.rtm.botAt != null) s.rtm.botAt += d; }
}
/** Applies one person's action at time `ts`. Anything not allowed is ignored, so every copy of the game agrees. */
export function apply(data: SeasonData, s: GameState, a: Action, ts: number): boolean {
  advance(data, s, ts); if (ts > s.t) s.t = ts;
  switch (a.k) {
    case "bid": {
      const l = s.lot; if (!l || l.id !== a.lot || !Number.isInteger(a.amt) || a.amt % 5 !== 0) return false;
      if (l.deadline < ts && s.phase === "lot") return false;
      if (canBid(data, s, a.team, a.amt)) return false; placeBid(data, s, a.team, a.amt); return true;
    }
    case "pass": {
      const l = s.lot; if (!l || s.phase !== "lot" || l.id !== a.lot || l.leader === a.team || l.passed.includes(a.team)) return false;
      l.passed.push(a.team);
      startRush(data, s); quickCall(s);
      return true;
    }
    case "rtm": {
      const r = s.rtm; if (!r || s.phase !== "rtm" || s.lot?.id !== a.lot) return false;
      if (a.team !== (r.stage === "raise" ? r.buyer : r.team)) return false; rtmSay(data, s, a.yes, a.amt); return true;
    }
    case "nom": {
      if (s.phase !== "nominate" || !s.teams[a.team]) return false; s.noms[a.team] = [...new Set(a.ids)].slice(0, nomLimit(s));
      const i = s.nomDone.indexOf(a.team); if (a.done && i < 0) s.nomDone.push(a.team); if (!a.done && i >= 0) s.nomDone.splice(i, 1);
      if (s.codes.every(c => !isHuman(s, c) || s.nomDone.includes(c) || s.teams[c]!.squad.length >= data.maxSquad)) s.until = Math.min(s.until, ts + 900);
      return true;
    }
    case "pause": if (s.paused || s.phase === "done") return false; s.paused = true; s.pausedAt = ts; emit(s, { k: "pause" }); return true;
    case "resume": if (!s.paused) return false; shift(s, ts - s.pausedAt); s.paused = false; s.t = ts; emit(s, { k: "resume" }); return true;
    case "speed": { const ok = setSpeed(s, a.v, ts); if (ok && s.skipFrom != null) s.skipFrom = undefined; return ok; }
    case "passSet": { // skip the rest of this set: leave every player in it, and run it at full speed once every person has
      if (!s.teams[a.team] || !isHuman(s, a.team) || s.phase === "nominate" || s.phase === "done" || s.setNow < 0) return false;
      if (a.on) {
        if (s.skipSet?.[a.team] === s.setNow) return false; s.skipSet = { ...s.skipSet, [a.team]: s.setNow };
        const l = s.lot; if (l && s.phase === "lot" && l.leader !== a.team && !l.passed.includes(a.team)) { l.passed.push(a.team); startRush(data, s); quickCall(s); }
        if (s.skipFrom == null && allSkipping(data, s)) { s.skipFrom = s.speed; setSpeed(s, FAST, ts); }
      } else {
        if (s.skipSet?.[a.team] == null) return false; const next = { ...s.skipSet }; delete next[a.team]; s.skipSet = Object.keys(next).length ? next : undefined;
        if (s.skipFrom != null) { const v = s.skipFrom; s.skipFrom = undefined; setSpeed(s, v, ts); }
      }
      emit(s, { k: "skipSet", team: a.team, text: a.on ? "on" : "off" }); return true;
    }
    case "offer": case "answer": case "withdraw": case "traded": case "closeWindow": case "xi": case "season": return s.phase === "done" && applyPost(data, s, a);
    case "skipbreak": if (["intro", "setcard", "result"].includes(s.phase)) { s.until = ts; return true; } return false;
    case "seat": {
      if (!s.teams[a.team]) return false; s.cfg.seats = { ...s.cfg.seats, [a.team]: a.seat };
      const l = s.lot; if (l && s.phase === "lot") { if (a.seat.kind === "bot") { if (brainOf(s) >= 2) setMind(data, s, a.team); else l.ceil[a.team] = botCeiling(data, s, a.team, data.players[l.id]); const i = l.passed.indexOf(a.team); if (i >= 0 && canTake(data, s.teams[a.team]!, data.players[l.id])) l.passed.splice(i, 1); } else { delete l.ceil[a.team]; if (l.aim) delete l.aim[a.team]; } if (!l.plan || l.plan.team === a.team) planBot(data, s); startRush(data, s); }
      if (s.cfg.rtmMs && s.phase === "rtm" && s.rtm && l && rtmTurn(s) === a.team) { // the table changed hands while it had to choose
        s.rtm.botAt = null; s.rtm.until = s.until = s.t + rtmWait(s, a.team); if (a.seat.kind === "bot") { if (brainOf(s) >= 2) setMind(data, s, a.team); else l.ceil[a.team] = botCeiling(data, s, a.team, data.players[l.id]); rtmBot(data, s, 1); }
      }
      emit(s, { k: "seat", team: a.team, text: a.seat.kind === "bot" ? "bot" : a.seat.name }); return true;
    }
  }
}
export function spentOf(t: TeamState): number { let n = 0; for (const b of t.squad) n += b.price || 0; return n; }
