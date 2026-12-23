import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { FAST, advance, apply, canBid, createGame, maxBid, nextAsk } from "../src/engine/engine.ts";
import { emptyRoom, reduce, advanceRoom, type Entry, type RoomAction } from "../src/engine/room.ts";
import { think } from "../src/engine/bots.ts";
import { bestXI, grades, strength } from "../src/engine/squad.ts";
import { entry, playSeason } from "../src/engine/season.ts";
import type { Code, GameConfig, SeasonData } from "../src/engine/types.ts";
const load = (y: number): SeasonData => JSON.parse(fs.readFileSync(new URL(`../public/data/${y}.json`, import.meta.url), "utf8"));
const cfg = (o: Partial<GameConfig> = {}): GameConfig => ({ season: 2025, seed: 7, format: "full", pace: "brisk", bots: "sharp", online: false, seats: {}, ...o });
function check(data: SeasonData, s: ReturnType<typeof createGame>) {
  const seen = new Set<string>();
  for (const c of s.codes) {
    const t = s.teams[c]!; assert.ok(t.purse >= 0, `${c} purse ${t.purse}`); assert.ok(t.squad.length >= 18 && t.squad.length <= 25, `${data.season} ${c} squad ${t.squad.length}`);
    assert.equal(t.os, t.squad.filter(b => data.players[b.id].os).length); assert.ok(t.os <= 8, `${c} overseas`);
    const spent = t.squad.reduce((a, b) => a + (b.price || 0), 0); assert.equal(t.purse + spent, data.teams[c]!.purse, `${c} books balance`);
    for (const b of t.squad) { assert.ok(!seen.has(b.id), "sold twice " + b.id); seen.add(b.id); }
  }
}
for (const y of [2021, 2022, 2023, 2024, 2025, 2026, 2027]) for (const format of ["full", "highlights", "blitz"] as const) for (const bots of ["easy", "sharp", "shark"] as const)
  test(`${y} ${format} ${bots}: bots-only auction obeys every rule`, () => {
    const data = load(y); for (let seed = 1; seed <= 3; seed++) { const s = createGame(data, cfg({ season: y, format, bots, seed }), 0); advance(data, s, 1e10); assert.equal(s.phase, "done"); check(data, s); const g = grades(data, s); assert.equal(g.length, s.codes.length); const sim = playSeason(entry(data, s), seed); for (const r of sim.table) assert.equal(r.p, 14); assert.equal(sim.playoffs.length, 4); }
  });
test("same seed gives the same auction; different seed differs", () => { const d = load(2025); const run = (seed: number) => { const s = createGame(d, cfg({ seed }), 1000); advance(d, s, 1e10); return JSON.stringify(s.results); }; assert.equal(run(3), run(3)); assert.notEqual(run(3), run(4)); });
test("advancing in tiny steps equals one jump", () => { const d = load(2026); const a = createGame(d, cfg({ season: 2026 }), 0), b = createGame(d, cfg({ season: 2026 }), 0); for (let t = 0; t < 900000; t += 37) advance(d, a, t); advance(d, a, 900000); advance(d, b, 900000); assert.equal(JSON.stringify(a.results), JSON.stringify(b.results)); assert.equal(a.rng, b.rng); });
test("bid steps follow the season table", () => { const d = load(2025), d6 = load(2026); const L = (price: number) => ({ price, leader: "CSK" as Code }); assert.equal(nextAsk(d, L(95), 30), 100); assert.equal(nextAsk(d, L(100), 30), 110); assert.equal(nextAsk(d, L(200), 30), 220); assert.equal(nextAsk(d, L(500), 30), 525); assert.equal(nextAsk(d6, L(2500), 200), 2520); assert.equal(nextAsk(d, { price: 0, leader: null }, 30), 30); });
test("a person can bid, cannot outbid themselves, and cannot overspend", () => {
  const d = load(2025); const s = createGame(d, cfg({ seats: { CSK: { kind: "human" } } }), 0); while (s.phase !== "lot") advance(d, s, s.t + 100); const l = s.lot!;
  assert.ok(apply(d, s, { k: "bid", team: "CSK", lot: l.id, amt: l.ask }, s.t + 50)); assert.equal(s.lot!.leader, "CSK");
  assert.equal(apply(d, s, { k: "bid", team: "CSK", lot: l.id, amt: s.lot!.ask }, s.t + 1), false); assert.match(canBid(d, s, "CSK")!, /highest/);
  assert.equal(apply(d, s, { k: "bid", team: "MI", lot: l.id, amt: 99999 }, s.t + 1), false); assert.ok(maxBid(d, s.teams.CSK!) < s.teams.CSK!.purse);
});
test("Right to Match: ask, final raise, match", () => {
  const d = load(2025); let seen = 0; for (let seed = 1; seed < 12 && !seen; seed++) {
    const s = createGame(d, cfg({ seed, seats: { DC: { kind: "human" } } }), 0); let g = 0;
    while (s.phase !== "done" && g++ < 60000) { advance(d, s, s.t + 250); if (s.phase === "rtm" && s.rtm!.team === "DC") { const r = s.rtm!; const before = s.teams.DC!.rtm, purse = s.teams.DC!.purse; if (r.stage === "ask") apply(d, s, { k: "rtm", team: "DC", lot: s.lot!.id, yes: true }, s.t + 10); else if (r.stage === "match") { const fp = r.finalPrice; apply(d, s, { k: "rtm", team: "DC", lot: s.lot!.id, yes: true }, s.t + 10); if (s.last?.res.how === "rtm") { assert.equal(s.teams.DC!.rtm, before - 1); assert.equal(s.teams.DC!.purse, purse - fp); seen++; } } if (s.last?.res.how === "rtm" && s.last.res.team === "DC") seen++; } }
    check(d, s);
  } assert.ok(seen > 0);
});
test("pause freezes the clock and speed change keeps the game valid", () => { const d = load(2025); const s = createGame(d, cfg(), 0); while (s.phase !== "lot") advance(d, s, s.t + 100); const lot = s.lot!.id; apply(d, s, { k: "pause" }, s.t + 5); const frozen = JSON.stringify(s.lot); advance(d, s, s.t + 600000); assert.equal(JSON.stringify(s.lot), frozen); apply(d, s, { k: "resume" }, s.t + 600000); assert.equal(s.lot!.id, lot); apply(d, s, { k: "speed", v: FAST }, s.t + 10); advance(d, s, s.t + 1e9); assert.equal(s.phase, "done"); check(d, s); });
test("best eleven is legal", () => { const d = load(2026); for (const c of Object.keys(d.teams) as Code[]) { const xi = bestXI(d.teams[c]!.squad.map(i => d.players[i])); assert.ok(xi.filter(p => p.os).length <= 4); assert.ok(xi.length <= 11 && xi.length >= Math.min(11, d.teams[c]!.squad.length - 1)); assert.ok(strength(d, d.teams[c]!.squad).total > 40); } });
test("room: log replay is identical, late entries roll in, strangers cannot bid for others", () => {
  const d = load(2025); const src = () => d; const log: Entry[] = []; let seq = 0; const add = (pid: string, a: RoomAction, ts: number) => log.push({ seq: ++seq, ts, pid, a });
  add("h", { k: "create", name: "Host", setup: { season: 2025, format: "blitz", pace: "brisk", bots: "sharp" } }, 1000); add("g", { k: "join", name: "Guest" }, 1100); add("h", { k: "pick", team: "CSK" }, 1200); add("g", { k: "pick", team: "CSK" }, 1300); add("g", { k: "pick", team: "MI" }, 1400); add("g", { k: "start", seed: 5 }, 1500); add("h", { k: "start", seed: 5 }, 2000);
  const r = emptyRoom(); for (const e of log) reduce(r, e, src); assert.equal(r.game!.cfg.seats.CSK!.pid, "h"); assert.equal(r.game!.cfg.seats.MI!.pid, "g");
  advanceRoom(r, src, 12000); const l = r.game!.lot!; assert.ok(l);
  add("g", { k: "bid", team: "CSK", lot: l.id, amt: l.ask }, 12100); add("h", { k: "bid", team: "CSK", lot: l.id, amt: l.ask }, 12150);
  const one = emptyRoom(); for (const e of log) reduce(one, e, src); advanceRoom(one, src, 400000);
  const two = emptyRoom(); for (const e of log) { reduce(two, e, src); advanceRoom(two, src, e.ts + 1); } advanceRoom(two, src, 400000); assert.equal(JSON.stringify(one.game), JSON.stringify(two.game));
  add("g", { k: "leave" }, 500000); reduce(one, log.at(-1)!, src); assert.equal(one.game!.cfg.seats.MI!.kind, "bot");
});
test("2027 uses the official list of 3 December 2026", () => {
  const d = load(2027); const pool = Object.values(d.players).filter(p => p.b != null);
  assert.equal(d.open, true); assert.equal(d.upcoming, true); assert.equal(d.sets!.length, 39); assert.equal(pool.length, 282);
  assert.equal(d.sets![0].code, "BA1"); assert.equal(d.players[d.sets![0].ids[0]].n, "Bevon Jacobs"); assert.equal(d.minBase, 30); assert.equal(d.accelAfter, 10);
  assert.ok(pool.every(p => p.rp == null), "no real prices before the real auction");
  assert.equal(pool.filter(p => p.os).length, 74); assert.ok(pool.every(p => p.role !== "BOWL" || p.st), "every bowler has a pace or spin style");
  const s = createGame(d, cfg({ season: 2027 }), 0); assert.ok(s.queue.length >= 60);
});

/* ---------- leaving a player, and how bots decide ---------- */
const seat = (c: Code) => ({ [c]: { kind: "human" as const, pid: c, name: c } });
test("leaving a player fast-forwards the rest of the bidding to about three seconds", () => {
  const d = load(2025); let n = 0; for (let seed = 1; seed <= 6; seed++) { const s = createGame(d, cfg({ seed, format: "highlights", pace: "real", seats: seat("CSK") }), 0); let now = 0, g = 0;
    while (s.phase !== "done" && g++ < 60000 && n < 200) { now += 100; advance(d, s, now); const l = s.lot; if (s.phase === "nominate") { apply(d, s, { k: "nom", team: "CSK", ids: [], done: true }, now); continue; } if (s.phase === "rtm" && s.rtm) { const turn = s.rtm.stage === "raise" ? s.rtm.buyer : s.rtm.team; if (turn === "CSK") apply(d, s, { k: "rtm", team: "CSK", lot: s.lot!.id, yes: false }, now); continue; }
      if (s.phase === "lot" && l && !l.passed.includes("CSK")) { const t0 = now; const id = l.id; assert.ok(apply(d, s, { k: "pass", team: "CSK", lot: id }, now)); while (s.phase === "lot" && s.lot?.id === id) { now += 20; advance(d, s, now); } assert.ok(now - t0 <= 3000, `${d.players[id].n} took ${now - t0} ms`); n++; } } }
  assert.ok(n > 150);
});
test("in a room nothing is fast-forwarded while a friend is still deciding", () => {
  const d = load(2025); const s = createGame(d, cfg({ seats: { ...seat("CSK"), ...seat("MI") } }), 0); let now = 0; while (s.phase !== "lot") { now += 100; advance(d, s, now); } const id = s.lot!.id;
  apply(d, s, { k: "pass", team: "CSK", lot: id }, now); assert.ok(!s.lot!.rush); apply(d, s, { k: "pass", team: "MI", lot: id }, now + 10); assert.ok(s.lot!.rush);
});
test("bots never look at real-life prices", () => {
  const d = load(2025); const blind = structuredClone(d); for (const p of Object.values(blind.players)) { delete p.rp; delete p.rt; delete p.rr; }
  const run = (x: SeasonData) => { const s = createGame(x, cfg({ seed: 11 }), 0); advance(x, s, 1e10); return s.results; }; assert.deepEqual(run(d), run(blind));
});
test("a bot pays more for a gap than for a role it has already filled", () => {
  const d = load(2025); const s = createGame(d, cfg(), 0); const keeper = Object.values(d.players).filter(p => p.b && p.role === "WK").sort((a, b) => b.r - a.r)[0]; let more = 0, all = 0;
  for (const c of s.codes) { const t = s.teams[c]!; const empty = { ...t, squad: t.squad.filter(b => d.players[b.id].role !== "WK") }; const full = { ...empty, squad: [...empty.squad, ...Object.values(d.players).filter(p => p.role === "WK" && p.id !== keeper.id && !p.os).sort((a, b) => b.r - a.r).slice(0, 3).map(p => ({ id: p.id, price: 20, how: "bid" as const }))] }; const a = think(d, { ...s, teams: { ...s.teams, [c]: empty } }, c, keeper).limit, b = think(d, { ...s, teams: { ...s.teams, [c]: full } }, c, keeper).limit; all++; if (a > b) more++; }
  assert.equal(more, all);
});

for (const y of [2022, 2023, 2024, 2025, 2026, 2027]) test(`${y}: ten friends run all ten teams with no bots, start to finish`, () => {
  const data = load(y); const src = () => data; const r = emptyRoom(); const log: Entry[] = []; let now = 1000, seed = y;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const send = (pid: string, a: RoomAction) => { const e: Entry = { seq: log.length + 1, ts: now, pid, a }; log.push(e); reduce(r, e, src); now++; };
  send("host", { k: "create", name: "Host", setup: { season: y, format: "blitz", pace: "quick", bots: "sharp" } });
  const codes = Object.keys(data.teams) as Code[]; assert.equal(codes.length, 10);
  codes.forEach((c, i) => { send("p" + i, { k: "join", name: "Friend " + i }); send("p" + i, { k: "pick", team: c }); });
  send("p0", { k: "pick", team: codes[5] }); assert.equal(r.seats[codes[5]], "p5", "a taken table stays taken");
  assert.equal(Object.keys(r.seats).length, 10); assert.equal(r.members.length, 11);
  send("host", { k: "start", seed: 42 }); const g = () => r.game!; assert.ok(codes.every(c => g().cfg.seats[c]?.kind === "human"));
  // Each friend values players a little differently and needs a legal squad.
  let rushes = 0, guard = 0; const acted = new Set<string>();
  while (g().phase !== "done" && guard++ < 200000) {
    now += 120; advanceRoom(r, src, now); const s = g();
    if (s.phase === "lot" && s.lot) { const l = s.lot; if (l.rush) rushes++; const p = data.players[l.id];
      for (const i of [...codes.keys()].sort(() => rnd() - .5)) { const c = codes[i]; if (g().lot?.id !== l.id || g().phase !== "lot" || g().lot!.passed.includes(c) || g().lot!.leader === c) continue; const t = g().teams[c]!; const left = data.players ? t.squad.length : 0; const want = left < 18 ? Math.max(p.b!, (p.r - 45) * 14 * (.6 + ((i * 37 + p.r) % 10) / 10)) : (p.r - 60) * 12;
        const ask = g().lot!.ask; if (ask <= want && !canBid(data, g(), c)) { if (rnd() < .6) send("p" + i, { k: "bid", team: c, lot: l.id, amt: ask }); } else if (rnd() < .5) send("p" + i, { k: "pass", team: c, lot: l.id }); } }
    else if (s.phase === "rtm" && s.rtm) { const rr = s.rtm; const turn = rr.stage === "raise" ? rr.buyer : rr.team; const i = codes.indexOf(turn); const key = s.lot!.id + rr.stage; if (!acted.has(key)) { acted.add(key); send("p" + i, { k: "rtm", team: turn, lot: s.lot!.id, yes: rr.stage !== "raise" && rnd() < .6, amt: rr.price }); } }
    else if (s.phase === "nominate") { const pool = Object.values(data.players).filter(p => p.b && s.results[p.id]?.s !== "sold"); codes.forEach((c, i) => { if (!g().nomDone.includes(c)) send("p" + i, { k: "nom", team: c, ids: [...Array(4)].map(() => pool[Math.floor(rnd() * pool.length)].id), done: true }); }); }
  }
  assert.equal(g().phase, "done"); const sold = Object.values(g().results).filter(x => x.s === "sold"); assert.ok(sold.length > 8, `${sold.length} sold`); check(data, g());
  assert.ok(codes.every(c => g().cfg.seats[c]?.kind === "human"), "no table slipped to a bot");
  const again = emptyRoom(); for (const e of log) reduce(again, e, src); advanceRoom(again, src, now); assert.equal(JSON.stringify(again.game!.results), JSON.stringify(g().results), "every device sees the same auction");
});
test("room: when every other friend has left, the last bidder is sold the player in about 2.6 seconds", () => {
  const d = load(2025); const seats: GameConfig["seats"] = {}; for (const c of Object.keys(d.teams) as Code[]) seats[c] = { kind: "human", pid: c, name: c };
  const s = createGame(d, cfg({ online: true, pace: "real", seats }), 0); while (s.phase !== "lot") advance(d, s, s.t + 100); const l = s.lot!;
  assert.ok(apply(d, s, { k: "bid", team: "MI", lot: l.id, amt: l.ask }, s.t + 50)); for (const c of s.codes) if (c !== "MI" && c !== "RR") apply(d, s, { k: "pass", team: c, lot: l.id }, s.t + 10);
  const full = s.lot!.deadline - s.t; assert.ok(full > 9000, "one friend is still deciding, so the full count runs"); const t0 = s.t + 10; apply(d, s, { k: "pass", team: "RR", lot: l.id }, t0); assert.ok(s.lot!.deadline - t0 <= 2600);
  const d1 = s.lot!.deadline; assert.ok(apply(d, s, { k: "bid", team: "RR", lot: l.id, amt: s.lot!.ask }, t0 + 900), "a friend who left can still change their mind"); assert.ok(s.lot!.deadline > d1);
});
test("run the rest is quick: a whole full-length auction in under a minute", () => { for (const y of [2022, 2025, 2026]) { const d = load(y); const s = createGame(d, cfg({ season: y, pace: "quick", seats: { CSK: { kind: "human" } } }), 0); apply(d, s, { k: "speed", v: FAST }, 10); let t = 10; while (s.phase !== "done" && t < 200000) { t += 33; advance(d, s, t); } assert.equal(s.phase, "done"); assert.ok(t < 60000, `${y} took ${t}`); check(d, s); } });

/* ---------- two minutes for Right to Match ---------- */
/** Plays a 2025 auction until a person holding `stage` has to choose. */
function toRtm(stage: "ask" | "raise", extra: Partial<GameConfig> = {}) {
  const d = load(2025); const codes = Object.keys(d.teams) as Code[]; const seats: GameConfig["seats"] = {}; for (const c of codes) seats[c] = { kind: "human", pid: c, name: c };
  for (let seed = 1; seed < 30; seed++) { const s = createGame(d, cfg({ seed, seats: stage === "ask" ? seats : seats, rtmMs: 120000, ...extra }), 0); let g = 0;
    while (s.phase !== "done" && g++ < 40000) { advance(d, s, s.t + 200); const l = s.lot; if (s.phase === "lot" && l) { const p = d.players[l.id]; if (!p.rtm) { for (const c of codes) if (!l.passed.includes(c)) apply(d, s, { k: "pass", team: c, lot: l.id }, s.t); } else if (!l.leader) { const c = codes.find(x => x !== p.rtm && !canBid(d, s, x)); if (c) apply(d, s, { k: "bid", team: c, lot: l.id, amt: l.ask }, s.t); } }
      if (s.phase === "rtm" && s.rtm) { if (stage === "ask") return { d, s }; apply(d, s, { k: "rtm", team: s.rtm.team, lot: s.lot!.id, yes: true }, s.t + 5); if (s.rtm?.stage === "raise") return { d, s }; } } }
  throw new Error("no Right to Match came up");
}
test("a person gets two minutes for each Right to Match choice, at every pace and speed", () => {
  for (const pace of ["real", "brisk", "quick"] as const) { const { d, s } = toRtm("ask", { pace }); const id = s.lot!.id; const t0 = s.until - 120000; advance(d, s, t0 + 119900); assert.equal(s.phase, "rtm"); assert.ok(apply(d, s, { k: "rtm", team: s.rtm!.team, lot: id, yes: true }, t0 + 119950), "a late yes still counts"); assert.equal(s.rtm!.stage, "raise"); const t1 = s.t; advance(d, s, t1 + 119900); assert.equal(s.rtm?.stage, "raise"); const buyer = s.rtm!.buyer, price = s.rtm!.price; const amt = price + 50; assert.ok(apply(d, s, { k: "rtm", team: buyer, lot: id, yes: true, amt }, t1 + 119950)); assert.equal(s.rtm!.stage, "match"); assert.equal(s.rtm!.finalPrice, amt); assert.equal(s.until - s.t, 120000); const team = s.rtm!.team; advance(d, s, s.t + 121000); assert.equal(s.results[id].team, buyer, "no answer in two minutes means no match"); assert.notEqual(team, buyer); }
  const { d, s } = toRtm("raise"); const left = s.until; apply(d, s, { k: "speed", v: 4 }, s.t + 1000); assert.equal(s.until, left, "4x does not shorten it");
});
test("Right to Match ends the moment a person decides", () => { const { d, s } = toRtm("ask"); const id = s.lot!.id; assert.ok(apply(d, s, { k: "rtm", team: s.rtm!.team, lot: id, yes: false }, s.t + 300)); assert.equal(s.phase, "result"); assert.equal(s.results[id].s, "sold"); });
test("pause stops the two minutes, fast-forward skips them", () => {
  const { d, s } = toRtm("ask"); const left = s.until - s.t; apply(d, s, { k: "pause" }, s.t); const at = s.t; advance(d, s, at + 900000); assert.equal(s.phase, "rtm"); apply(d, s, { k: "resume" }, at + 900000); assert.equal(s.until - s.t, left);
  apply(d, s, { k: "speed", v: FAST }, s.t + 1); assert.ok(s.until - s.t < 100); apply(d, s, { k: "speed", v: 1 }, s.t + 1); assert.equal(s.until - s.t, 120000); apply(d, s, { k: "speed", v: FAST }, s.t + 1); advance(d, s, s.t + 1e9); assert.equal(s.phase, "done"); check(d, s);
});
test("handing a table to a bot during Right to Match settles it in seconds, and a friend taking over gets two minutes", () => {
  for (const stage of ["ask", "raise"] as const) { const { d, s } = toRtm(stage); const turn = stage === "ask" ? s.rtm!.team : s.rtm!.buyer; const id = s.lot!.id; apply(d, s, { k: "seat", team: turn, seat: { kind: "bot" } }, s.t + 10); const t = s.t; advance(d, s, t + 7000); assert.ok(s.phase !== "rtm" || s.rtm!.stage !== stage || s.lot!.id !== id, stage + " answered by the bot"); }
  const { d, s } = toRtm("ask"); const c = s.rtm!.team; apply(d, s, { k: "seat", team: c, seat: { kind: "bot" } }, s.t + 10); apply(d, s, { k: "seat", team: c, seat: { kind: "human", pid: "x", name: "X" } }, s.t + 10); assert.equal(s.until - s.t, 120000); assert.equal(s.rtm!.botAt, null); advance(d, s, s.t + 60000); assert.equal(s.phase, "rtm");
});
test("rooms started before the change keep the old timer", () => { const { s } = toRtm("ask", { rtmMs: undefined }); assert.ok(s.until - s.t <= 14000); });
