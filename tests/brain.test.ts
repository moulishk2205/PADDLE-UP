// Bot brain 2: tables that plan, remember lost fights, read what is left and sometimes push a rival's price.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { advance, createGame } from "../src/engine/engine.ts";
import { advanceRoom, emptyRoom, reduce, type Entry, type RoomAction } from "../src/engine/room.ts";
import { BRAIN, ceilNow, groupOf, moodOf, readRoom, think2 } from "../src/engine/brain.ts";
import type { Code, GameConfig, GameState, SeasonData } from "../src/engine/types.ts";
const load = (y: number): SeasonData => JSON.parse(fs.readFileSync(new URL(`../public/data/${y}.json`, import.meta.url), "utf8"));
const cfg = (o: Partial<GameConfig> = {}): GameConfig => ({ season: 2025, seed: 7, format: "full", pace: "brisk", bots: "sharp", online: false, seats: {}, brain: 2, ...o });
function check(data: SeasonData, s: GameState) {
  const seen = new Set<string>();
  for (const c of s.codes) {
    const t = s.teams[c]!; assert.ok(t.purse >= 0, `${c} purse ${t.purse}`); assert.ok(t.squad.length >= 18 && t.squad.length <= 25, `${data.season} ${c} squad ${t.squad.length}`);
    assert.equal(t.os, t.squad.filter(b => data.players[b.id].os).length); assert.ok(t.os <= 8, `${c} overseas`);
    const spent = t.squad.reduce((a, b) => a + (b.price || 0), 0); assert.equal(t.purse + spent, data.teams[c]!.purse, `${c} books balance`);
    for (const b of t.squad) { assert.ok(!seen.has(b.id), "sold twice " + b.id); seen.add(b.id); }
  }
}
const CUMMINS = "2024-009", STARC = "2024-028", HAZLEWOOD = "2024-023", JOSEPH = "2024-024", MADUSHANKA = "2024-025";
/** A 2024 game paused just as `id` is called, with Cummins already sold to GT. With `noStarc`, Starc has gone too, so no better fast bowler is still to come. */
function at(id: string, noStarc = false) {
  const d = load(2024); const s = createGame(d, cfg({ season: 2024 }), 0); if (noStarc) { s.queue = s.queue.filter(x => x.id !== STARC); s.results[STARC] = { s: "sold", team: "KKR", price: 2400, how: "bid", round: 0, bids: 40 }; }
  s.qi = s.queue.findIndex(x => x.id === id) + 1; s.results[CUMMINS] = { s: "sold", team: "GT", price: 1800, how: "bid", round: 0, bids: 40 }; return { d, s, p: d.players[id] };
}

for (const y of [2021, 2022, 2023, 2024, 2025, 2026, 2027]) for (const format of ["full", "blitz"] as const)
  test(`${y} ${format}: brain 2 auctions obey every rule`, () => { const d = load(y); for (let seed = 1; seed <= 3; seed++) { const s = createGame(d, cfg({ season: y, format, seed }), 0); advance(d, s, 1e10); assert.equal(s.phase, "done"); check(d, s); } });

test("brain 2: same seed, same auction, whether run in tiny steps or one jump", () => {
  const d = load(2024); const a = createGame(d, cfg({ season: 2024 }), 0), b = createGame(d, cfg({ season: 2024 }), 0);
  for (let t = 0; t < 900000; t += 37) advance(d, a, t); advance(d, a, 900000); advance(d, b, 900000); assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test("games started without the new brain carry none of it", () => {
  const d = load(2025); const s = createGame(d, cfg({ brain: undefined }), 0); advance(d, s, 300000);
  assert.equal(s.mind, undefined); assert.equal(s.lot?.aim, undefined); assert.equal(s.lot?.why, undefined); assert.ok(Object.values(s.results).every(r => r.why === undefined));
});

test("a room's start can turn the new brain on, and nothing else can", () => {
  const d = load(2025); const run = (extra: object) => { const log: Entry[] = []; let n = 0; const add = (pid: string, a: RoomAction) => log.push({ seq: ++n, ts: 1000 + n, pid, a });
    add("h", { k: "create", name: "Host", setup: { season: 2025, format: "blitz", pace: "brisk", bots: "sharp" } }); add("h", { k: "pick", team: "CSK" }); add("h", { k: "start", seed: 5, ...extra } as RoomAction);
    const r = emptyRoom(); for (const e of log) reduce(r, e, () => d); return r.game!; };
  assert.equal(run({ brain: 2 }).cfg.brain, 2); assert.ok(run({ brain: 2 }).mind); assert.equal(run({}).cfg.brain, undefined); assert.equal(run({}).mind, undefined); assert.equal(run({ brain: "2" }).cfg.brain, undefined);
  assert.equal(BRAIN, 2);
});

test("thinking never moves the shared dice or changes the game", () => {
  const { d, s, p } = at(STARC); const before = JSON.stringify(s); const rm = readRoom(d, s);
  for (const c of s.codes) { think2(d, s, c, p, rm); think2(d, s, c, p, rm, true); moodOf(d, s, c); } assert.equal(JSON.stringify(s), before);
});

test("tables plan differently from one game to the next", () => {
  const d = load(2025); const plans = [1, 2, 3, 4, 5, 6].map(seed => createGame(d, cfg({ seed }), 0).mind!.plan); let differ = 0, all = 0;
  for (const c of Object.keys(plans[0]) as Code[]) for (let i = 1; i < plans.length; i++) { all++; if (JSON.stringify(plans[i][c]) !== JSON.stringify(plans[0][c])) differ++; }
  assert.ok(differ / all > .9, `${differ} of ${all}`); const styles = new Set(plans.flatMap(p => Object.values(p).map(x => x!.style))); assert.equal(styles.size, 4);
});

test("scarcity: with no other overseas fast bowler this good left, tables pay more", () => {
  const { d, s, p } = at(MADUSHANKA, true); const rm = readRoom(d, s); const many = { ...rm, g: { ...rm.g, opace: [80, 80, 79, 79, 78, 78] } }, none = { ...rm, g: { ...rm.g, opace: [] } };
  let more = 0, less = 0; for (const c of s.codes) { const a = think2(d, s, c, p, none).limit, b = think2(d, s, c, p, many).limit; if (a > b) more++; if (a < b) less++; }
  assert.ok(more >= 8 && less === 0, `more ${more} less ${less}`);
});

test("ripple: a table that just lost Cummins pays more for the next fast bowler it would pick, and only for one it would play", () => {
  const { d, s, p } = at(JOSEPH, true); const rm = readRoom(d, s); let more = 0, less = 0;
  for (const c of s.codes) { if (c === "GT") continue; const calm = think2(d, s, c, p, rm); const m = s.mind!; m.lost.push({ team: c, by: "GT", id: CUMMINS, g: groupOf(d.players[CUMMINS]), n: m.n, near: .95, hot: false }); const hurt = think2(d, s, c, p, rm); m.lost.pop();
    const starts = /^(wanted a better|still needed|had no first-choice)/.test(calm.why); if (starts) { assert.ok(hurt.limit > calm.limit, c); assert.equal(hurt.aim?.k, "panic"); assert.match(hurt.why, /missed out on Pat Cummins/); more++; } else assert.equal(hurt.limit, calm.limit, c); if (hurt.limit < calm.limit) less++; }
  assert.ok(more >= 3 && less === 0, `more ${more} less ${less}`);
});

test("after losing a fight, a table waits for the better player still to come instead of overpaying the next one", () => {
  const { d, s, p } = at(HAZLEWOOD); assert.ok(s.queue.slice(s.qi).some(x => x.id === STARC)); const rm = readRoom(d, s);
  for (const c of s.codes) { if (c === "GT") continue; const calm = think2(d, s, c, p, rm).limit; const m = s.mind!; m.lost.push({ team: c, by: "GT", id: CUMMINS, g: "opace", n: m.n, near: .95, hot: false }); const after = think2(d, s, c, p, rm); m.lost.pop(); assert.equal(after.limit, calm, c); assert.notEqual(after.aim?.k, "panic"); }
});

test("in 2024 Starc usually goes for more than Cummins, as he did in real life", () => {
  const d = load(2024); let dearer = 0, n = 0;
  for (let seed = 1; seed <= 10; seed++) { const s = createGame(d, cfg({ season: 2024, seed }), 0); advance(d, s, 1e10); const a = s.results[CUMMINS], b = s.results[STARC]; if (a?.price && b?.price) { n++; if (b.price > a.price) dearer++; } }
  assert.ok(n >= 8 && dearer >= 5, `${dearer} of ${n}`);
});

test("a table with a Right to Match card lets the others set the price, then decides properly", () => {
  const d = load(2025); const s = createGame(d, cfg(), 0); let checked = 0;
  for (const id of s.queue.map(x => x.id)) { const p = d.players[id]; const c = p.rtm; if (!c || !s.teams[c] || s.teams[c]!.rtm <= 0) continue; const rm = readRoom(d, s); const bid = think2(d, s, c, p, rm), keep = think2(d, s, c, p, rm, true); if (keep.limit === 0) continue; assert.ok(bid.limit <= keep.limit, p.n); checked++; }
  assert.ok(checked >= 10, String(checked));
});

test("pushing a rival's price: only past its own value while that rival leads, and rarely stuck with the player", () => {
  let pushes = 0, stuck = 0, active = 0;
  for (const y of [2022, 2024, 2025, 2026]) { const d = load(y); for (let seed = 1; seed <= 6; seed++) {
    const s = createGame(d, cfg({ season: y, seed }), 0); let now = 0, last = "";
    while (s.phase !== "done") { now += 300; advance(d, s, now); const l = s.lot; if (!l?.aim) continue;
      if (s.phase === "lot") for (const [c, a] of Object.entries(l.aim)) if (a!.k === "drain") { assert.ok(a!.own! < l.ceil[c as Code]!); assert.equal(ceilNow(s, c as Code), l.leader === a!.ref ? l.ceil[c as Code] : Math.min(l.ceil[c as Code]!, a!.own!)); }
      if (s.phase === "result" && s.last?.id === l.id && last !== l.id) { last = l.id; for (const [c, a] of Object.entries(l.aim)) { if (a!.k !== "drain") continue; pushes++;
        l.bids.forEach((b, i) => { if (b.team === c && b.amt > a!.own!) assert.equal(l.bids[i - 1]?.team, a!.ref, `${d.players[l.id].n}: pushed past its value while ${l.bids[i - 1]?.team} led`); });
        if (l.bids.some(b => b.team === c && b.amt > a!.own!)) { active++; if (s.last.res.team === c) { stuck++; assert.match(s.last.res.why ?? "", /only pushing/); } } } } }
  } }
  assert.ok(pushes >= 10, `pushes ${pushes}`); assert.ok(stuck <= Math.max(2, active * .4), `stuck ${stuck} of ${active}`);
});

test("every bot buy says why, and the reasons are about the auction", () => {
  const d = load(2025); const s = createGame(d, cfg({ seed: 3 }), 0); advance(d, s, 1e10); const bot = Object.values(s.results).filter(r => r.s === "sold" && r.how !== "desk");
  assert.ok(bot.every(r => typeof r.why === "string" && r.why.length > 5), "missing reason"); const kinds = new Set(bot.map(r => r.why!.split(" ")[0])); assert.ok(kinds.size >= 5, [...kinds].join(", "));
});

test("room with the new brain: every copy plays out the same, however the moves arrive", () => {
  const d = load(2024); const src = () => d; const log: Entry[] = []; let seq = 0; const add = (pid: string, a: RoomAction, ts: number) => log.push({ seq: ++seq, ts, pid, a });
  add("h", { k: "create", name: "Host", setup: { season: 2024, format: "highlights", pace: "quick", bots: "shark" } }, 1000); add("g", { k: "join", name: "Guest" }, 1100); add("h", { k: "pick", team: "KKR" }, 1200); add("g", { k: "pick", team: "GT" }, 1300); add("h", { k: "start", seed: 9, brain: 2 }, 2000);
  const r = emptyRoom(); for (const e of log) reduce(r, e, src); assert.equal(r.game!.cfg.brain, 2);
  let ts = 2000; for (let i = 0; i < 40; i++) { ts += 7000; advanceRoom(r, src, ts); const l = r.game!.lot; if (!l || r.game!.phase !== "lot") continue; const who = i % 3 ? "h" : "g"; const team = who === "h" ? "KKR" : "GT"; add(who, i % 4 ? { k: "bid", team, lot: l.id, amt: l.ask } : { k: "pass", team, lot: l.id }, ts + 10); reduce(r, log.at(-1)!, src); }
  const one = emptyRoom(); for (const e of log) reduce(one, e, src); advanceRoom(one, src, 4e6);
  const two = emptyRoom(); for (const e of log) { reduce(two, e, src); advanceRoom(two, src, e.ts + 1); } advanceRoom(two, src, 4e6);
  assert.equal(one.game!.phase, "done"); assert.equal(JSON.stringify(one.game), JSON.stringify(two.game));
});
