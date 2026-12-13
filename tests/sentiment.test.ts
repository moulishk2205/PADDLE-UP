// Bot brain 3: a few tables have a past with a few players.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { advance, createGame } from "../src/engine/engine.ts"; import { BRAIN, think2 } from "../src/engine/brain.ts"; import { feel, sentiment } from "../src/engine/sentiment.ts";
import type { Code, GameConfig, GameState, SeasonData } from "../src/engine/types.ts";
const load = (y: number): SeasonData => JSON.parse(fs.readFileSync(new URL(`../public/data/${y}.json`, import.meta.url), "utf8"));
const cfg = (o: Partial<GameConfig> = {}): GameConfig => ({ season: 2025, seed: 7, format: "full", pace: "brisk", bots: "sharp", online: false, seats: {}, brain: BRAIN, ...o });
const idOf = (d: SeasonData, n: string) => Object.values(d.players).find(p => p.n === n)!.id;
/** Plays until the player is sold and returns every team that bid. */
function bidders(d: SeasonData, s: GameState, id: string) { const out = new Set<Code>(); for (let t = 0; t < 4e7 && s.phase !== "done" && !s.results[id]; t += 400) { advance(d, s, t); if (s.lot?.id === id) for (const b of s.lot.bids) out.add(b.team); } return out; }

test("KL Rahul: Lucknow never bid for him again and never match", () => { const d = load(2025), id = idOf(d, "KL Rahul"); for (const bots of ["easy", "sharp", "shark"] as const) for (let seed = 1; seed <= 8; seed++) { const s = createGame(d, cfg({ seed, bots }), 0); assert.equal(think2(d, s, "LSG", d.players[id]).limit, 0); assert.equal(think2(d, s, "LSG", d.players[id], undefined, true).limit, 0); assert.ok(!s.mind!.plan.LSG!.targets.includes(id)); assert.ok(!bidders(d, s, id).has("LSG")); assert.notEqual(s.results[id].team, "LSG"); } });
test("if MS Dhoni ever came to auction, Chennai would go all in", () => {
  let won = 0; for (let seed = 1; seed <= 12; seed++) { const d = load(2025); const id = idOf(d, "MS Dhoni"); const p = d.players[id]; d.teams.CSK!.squad = d.teams.CSK!.squad.filter(x => x !== id); p.b = 200; p.pt = "CSK"; p.cat = "C"; d.sets[0].ids.unshift(id);
    const s = createGame(d, cfg({ seed }), 0); assert.equal(s.mind!.plan.CSK!.targets[0], id); const all = s.codes.map(c => [c, think2(d, s, c, p).limit] as const).sort((a, b) => b[1] - a[1]); assert.equal(all[0][0], "CSK"); bidders(d, s, id); if (s.results[id]?.team === "CSK") won++; }
  assert.equal(won, 12);
});
test("scores follow the season, and only the listed pairs have one", () => {
  assert.equal(sentiment(2024, "LSG", { n: "KL Rahul" }), null); assert.ok(sentiment(2025, "LSG", { n: "KL Rahul" })! < 5); assert.equal(sentiment(2025, "DC", { n: "Rishabh Pant" }), 45); assert.equal(sentiment(2027, "DC", { n: "Rishabh Pant" }), 85); assert.equal(sentiment(2025, "CSK", { n: "MS Dhoni" }), 100);
  let pairs = 0; for (const y of [2021, 2022, 2023, 2024, 2025, 2026, 2027]) { const d = load(y); for (const p of Object.values(d.players)) if (p.b) for (const c of Object.keys(d.teams) as Code[]) if (sentiment(y, c, p) !== null) pairs++; } assert.equal(pairs, 7, "2022: Warner and Dhawan. 2025: Rahul twice, Pant, Iyer, Warner");
});
test("a lower score never means a higher limit", () => { for (const dice of [.2, .95]) { let was = 0; for (let x = 0; x <= 100; x++) { const v = feel(x, 1000, 200, 3000, dice); assert.ok(v >= was, `${x}`); was = v; } } });
test("players without a past are judged exactly as before", () => { const d = load(2025); const a = createGame(d, cfg(), 0), b = createGame(d, cfg({ brain: 2 }), 0); b.mind = structuredClone(a.mind); for (const p of Object.values(d.players).filter(p => p.b).slice(0, 80)) for (const c of a.codes) if (sentiment(2025, c, p) === null) assert.deepEqual(think2(d, a, c, p), think2(d, b, c, p)); });
test("auctions with feelings still obey the squad and money rules", () => { for (const y of [2022, 2025, 2027]) { const d = load(y); for (let seed = 1; seed <= 3; seed++) { const s = createGame(d, cfg({ season: y, seed }), 0); advance(d, s, 1e10); assert.equal(s.phase, "done"); for (const c of s.codes) { const t = s.teams[c]!; assert.ok(t.purse >= 0 && t.squad.length >= 18 && t.squad.length <= 25 && t.os <= 8, `${y} ${c}`); } } } });
