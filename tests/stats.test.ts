import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { advance, createGame } from "../src/engine/engine.ts";
import { entry, playSeason } from "../src/engine/season.ts";
import { batAvg, bowlAvg, economy, overs, statsOf, strike } from "../src/engine/stats.ts";
import type { GameConfig, SeasonData } from "../src/engine/types.ts";
const YEARS = [2021, 2022, 2023, 2024, 2025, 2026, 2027];
const E = YEARS.map(y => { const d: SeasonData = JSON.parse(fs.readFileSync(new URL(`../public/data/${y}.json`, import.meta.url), "utf8")); const s = createGame(d, { season: y, seed: 11, format: "highlights", pace: "quick", bots: "sharp", online: false, seats: {}, brain: 3 } as GameConfig, 0); advance(d, s, 1e10); return entry(d, s); });
const sum = (a: number[]) => a.reduce((x, z) => x + z, 0);

test("season figures add up to the scorecards, playoffs included", () => {
  for (const e of E) for (let i = 1; i <= 6; i++) { const o = playSeason(e, i), all = [...o.matches, ...o.playoffs], S = statsOf(all), inns = all.flatMap(m => m.inns); assert.equal(all.length, e.sides.length * 7 + 4);
    assert.equal(sum(S.bat.map(x => x.r)), sum(inns.flatMap(n => n.bat.map(x => x.r)))); assert.equal(sum(S.bat.map(x => x.b)), sum(inns.map(n => n.balls))); assert.equal(sum(S.bowl.map(x => x.b)), sum(inns.map(n => n.balls))); assert.equal(sum(S.bowl.map(x => x.r)), sum(inns.map(n => n.runs))); assert.equal(sum(S.bat.map(x => x.o)), sum(inns.map(n => n.wk)));
    for (const x of S.bat) { const l = inns.flatMap(n => n.bat.filter(q => q.id === x.id)); assert.equal(x.inn, l.length); assert.equal(x.hi, Math.max(...l.map(q => q.r))); assert.equal(x.no, l.some(q => q.r === x.hi && !q.out)); assert.equal(x.h50, l.filter(q => q.r >= 50 && q.r < 100).length); assert.equal(x.h100, l.filter(q => q.r >= 100).length); assert.equal(x.f4, sum(l.map(q => q.f4))); assert.equal(x.f6, sum(l.map(q => q.f6))); assert.ok(x.inn <= 17 && x.o <= x.inn && x.f4 * 4 + x.f6 * 6 <= x.r); assert.ok(e.sides.find(s => s.code === x.team)); }
    for (const x of S.bowl) { const l = inns.flatMap(n => n.bowl.filter(q => q.id === x.id)); assert.equal(x.w, sum(l.map(q => q.w))); assert.equal(x.bw, Math.max(...l.map(q => q.w))); assert.equal(x.br, Math.min(...l.filter(q => q.w === x.bw && (q.b || q.r)).map(q => q.r))); assert.ok(l.every(q => q.b <= 24)); assert.ok(x.d <= x.b); } }
});
test("the caps go to the most runs and the most wickets, with the right tie-breaks", () => {
  let ties = 0; for (const e of E) for (let i = 1; i <= 12; i++) { const o = playSeason(e, i), S = statsOf([...o.matches, ...o.playoffs]); assert.deepEqual(S.bat.slice(0, 5).map(x => x.r), o.orange.map(x => x.n)); assert.deepEqual(S.bowl.slice(0, 5).map(x => x.w), o.purple.map(x => x.n)); assert.equal(S.bat[0].id, o.orange[0].id); assert.equal(S.bowl[0].id, o.purple[0].id);
    for (let j = 1; j < 12; j++) { const [a, b] = [S.bat[j - 1], S.bat[j]], [c, d] = [S.bowl[j - 1], S.bowl[j]]; assert.ok(a.r > b.r || (a.r === b.r && a.b <= b.b)); assert.ok(c.w > d.w || (c.w === d.w && c.r / c.b <= d.r / d.b + 1e-12)); if (c.w === d.w) ties++; }
    for (const s of e.sides) { const mine = S.bat.filter(x => x.team === s.code), b = S.bowl.filter(x => x.team === s.code); assert.ok(mine.length >= 5 && b.length >= 5, s.code); } } assert.ok(ties > 20);
});
test("figures are written the way cricket writes them", () => {
  assert.equal(overs(24), "4"); assert.equal(overs(23), "3.5"); assert.equal(overs(0), "0"); const b = { id: "a", team: "CSK" as const, inn: 3, r: 90, b: 60, o: 2, hi: 50, no: true, f4: 1, f6: 1, h50: 1, h100: 0 }; assert.equal(strike(b), "150.0"); assert.equal(batAvg(b), "45.0"); assert.equal(batAvg({ ...b, o: 0 }), "–"); assert.equal(strike({ ...b, b: 0, r: 0 }), "0.0"); const w = { id: "a", team: "CSK" as const, inn: 2, b: 47, r: 61, w: 4, d: 20, bw: 3, br: 20, w4: 0 }; assert.equal(economy(w), "7.79"); assert.equal(bowlAvg(w), "15.3"); assert.equal(bowlAvg({ ...w, w: 0 }), "–");
});
