import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { advance, createGame } from "../src/engine/engine.ts";
import { BRAIN } from "../src/engine/brain.ts";
import { roster, strength } from "../src/engine/squad.ts";
import { ownXI, sortXI } from "../src/engine/xi.ts";
import type { GameState, SeasonData } from "../src/engine/types.ts";
const load = (y: number): SeasonData => JSON.parse(fs.readFileSync(new URL(`../public/data/${y}.json`, import.meta.url), "utf8"));
const played = (y: number): [SeasonData, GameState] => { const d = load(y), s = createGame(d, { season: y, seed: 7, format: "full", pace: "quick", bots: "sharp", online: false, seats: {}, brain: BRAIN }, 0); advance(d, s, 1e9); assert.equal(s.phase, "done"); return [d, s]; };

test("the full squad shows every player once, with a price or how they joined", () => {
  const seen = new Set<string>();
  for (const y of [2021, 2022, 2025, 2026]) { const [d, s] = played(y); for (const c of s.codes) { const t = s.teams[c]!, g = roster(d, t), all = g.flatMap(x => x.list);
    assert.deepEqual(all.map(x => x.p.id).sort(), t.squad.map(b => b.id).sort(), `${y} ${c}`); assert.deepEqual(g.map(x => x.role), ["BAT", "WK", "BOWL", "AR"].filter(r => g.some(x => x.role === r)));
    for (const x of g) for (const r of x.list) { assert.equal(r.p.role, x.role); seen.add(r.via); const kept = ["retained", "traded", "draft"].includes(r.via); assert.equal(r.price == null, kept, r.p.n); if (r.p.entry === "trade" && kept) assert.equal(r.via, "traded"); } } }
  for (const v of ["bid", "retained", "traded", "draft"]) assert.ok(seen.has(v), v);
});
test("your own eleven is held to the rules", () => {
  const [d, s] = played(2025), all = s.teams.CSK!.squad.map(b => d.players[b.id]), home = all.filter(p => !p.os), away = all.filter(p => p.os), noKeep = home.filter(p => p.role !== "WK");
  assert.deepEqual(ownXI([]).problems, ["Pick 11 more", "You need a wicketkeeper"]); assert.ok(ownXI(noKeep.slice(0, 11)).problems.includes("You need a wicketkeeper"));
  if (away.length >= 5) assert.ok(ownXI([...away.slice(0, 5), ...home.slice(0, 6)]).problems.includes("Only four overseas players can start"));
  const four = [...away.slice(0, 4), ...home].slice(0, 11); assert.ok(ownXI(four, away[4] ?? away[0]).problems.some(x => /Impact Player/.test(x)));
});
test("the strongest eleven passes as your own, and a worse one scores lower", () => {
  for (const y of [2022, 2025, 2026]) { const [d, s] = played(y); for (const c of s.codes) { const all = s.teams[c]!.squad.map(b => d.players[b.id]), best = strength(d, all.map(p => p.id)).plan; const xi = best.order.map(o => o.p), x = ownXI(xi, best.impact!.p, best.impact!.out); assert.equal(x.impact?.out.n, best.impact!.out.n, `${y} ${c} swap`);
    assert.deepEqual(x.problems, [], `${y} ${c}`); assert.ok(x.impact); assert.ok(x.order.filter(o => o.keeper).length === 1); assert.ok(x.impact.out !== x.order.find(o => o.keeper)!.p); assert.equal(x.bowling.reduce((a, b) => a + b.overs, 0), 20);
    assert.ok(x.runs.total > best.runs.total - .5 && x.runs.total < best.runs.total + 5, `${y} ${c} ${x.runs.total} against ${best.runs.total}`); assert.ok(ownXI([...xi].reverse(), best.impact!.p).runs.bat < x.runs.bat);
    assert.deepEqual(sortXI([...xi].reverse()).map(p => p.id).sort(), xi.map(p => p.id).sort()); } }
});
