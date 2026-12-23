import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { advance, createGame } from "../src/engine/engine.ts";
import { captainOf, entry, fixtures, HOMES, leaderOf, odds, oddsJob, pickOk, playSeason, sideOf, standings } from "../src/engine/season.ts";
import { sortXI } from "../src/engine/xi.ts";
import { strength } from "../src/engine/squad.ts";
import type { Code, GameConfig, SeasonData, XiPick } from "../src/engine/types.ts";
const load = (y: number): SeasonData => JSON.parse(fs.readFileSync(new URL(`../public/data/${y}.json`, import.meta.url), "utf8"));
const YEARS = [2021, 2022, 2023, 2024, 2025, 2026, 2027];
const played = (y: number, seed = 7) => { const d = load(y); const s = createGame(d, { season: y, seed, format: "highlights", pace: "quick", bots: "sharp", online: false, seats: {}, brain: 3 } as GameConfig, 0); advance(d, s, 1e10); return { d, s }; };
const G = new Map(YEARS.map(y => [y, played(y)]));
const best = (y: number, c: Code): XiPick => { const { d, s } = G.get(y)!; const pl = strength(d, s.teams[c]!.squad.map(b => b.id)).plan; return { xi: sortXI(pl.xi).map(p => p.id), sub: pl.impact?.p.id ?? null, cap: null }; };

test("the strongest side named by hand is the very same side, and a chosen captain is never swapped out", () => {
  for (const y of YEARS) { const { d, s } = G.get(y)!; for (const c of s.codes) { const pl = strength(d, s.teams[c]!.squad.map(b => b.id)).plan, pick: XiPick = { xi: pl.order.map(o => o.p.id), sub: pl.impact?.p.id ?? null, cap: null }; const a = sideOf(d, c, s.teams[c]!.squad), b = sideOf(d, c, s.teams[c]!.squad, pick); const f = (x: typeof a) => ({ bat: x.bat.map(p => p.id), field: x.field.map(p => p.id).sort(), cap: x.cap.id, stage: x.stage, overs: x.overs.map(p => p.id) }); assert.ok(b.own); assert.deepEqual(f(a), f(b), `${y} ${c}`);
    if (pl.impact) { const cap = pl.impact.out.id, z = sideOf(d, c, s.teams[c]!.squad, { ...pick, cap }); const twelve = z.bat.filter(p => z.field.includes(p)); assert.ok(twelve.includes(z.cap)); if (z.cap.id !== cap) assert.ok(!twelve.some(p => p.id === cap)); } } }
});
test("everyone plays fourteen league games, seven at home", () => {
  for (const y of YEARS) { const { s } = G.get(y)!; for (const seed of [1, 2, 3]) { const f = fixtures(s.codes, seed); assert.equal(f.length, s.codes.length * 7); for (const c of s.codes) { assert.equal(f.filter(g => g[0] === c).length, 7); assert.equal(f.filter(g => g[1] === c).length, 7); } } }
});
test("scorecards add up: runs, wickets, balls, results and points", () => {
  for (const y of YEARS) {
    const { d, s } = G.get(y)!; const o = playSeason(entry(d, s), 1); assert.equal(o.playoffs.length, 4); assert.equal(o.table.reduce((a, r) => a + r.pts, 0), o.matches.length * 2); assert.ok(Math.abs(o.table.reduce((a, r) => a + r.nrr, 0)) < 2.5);
    for (const m of [...o.matches, ...o.playoffs]) {
      const [a, b] = m.inns; for (const i of m.inns) {
        assert.ok(i.balls <= 120 && i.wk <= 10); assert.equal(i.bat.reduce((n, x) => n + x.b, 0), i.balls); assert.equal(i.bowl.reduce((n, x) => n + x.b, 0), i.balls); assert.equal(i.bat.filter(x => x.out).length, i.wk);
        assert.ok(i.bowl.every(x => x.b <= 24), `${m.name} a bowler went past four overs`); const off = i.bat.reduce((n, x) => n + x.r, 0); assert.ok(off <= i.runs && i.runs - off < 30); assert.equal(i.bowl.reduce((n, x) => n + x.r, 0), i.runs); for (const x of i.bat) assert.ok(x.r >= x.f4 * 4 + x.f6 * 6);
        if (i.balls < 120) assert.ok(i.wk === 10 || (i === b && b.runs > a.runs));
      }
      if (!m.tie) assert.equal(m.win, a.runs > b.runs ? a.team : b.team); assert.ok(b.runs <= a.runs + 6); if (m.home) assert.ok(HOMES[m.home]);
      const team = s.teams; for (const i of m.inns) for (const x of i.bat) assert.ok(team[i.team]!.squad.some(q => q.id === x.id));
      for (const i of m.inns) { const names = new Set([...i.bat.map(x => x.id), ...m.inns.filter(q => q !== i)[0].bowl.map(x => x.id)]); assert.ok([...names].filter(n => d.players[n].os).length <= 4, "more than four overseas players"); }
    }
    const [q1, el, q2, f] = o.playoffs; assert.deepEqual([q1.a, q1.b, el.a, el.b], o.table.slice(0, 4).map(r => r.code)); assert.equal(q2.a, q1.win === q1.a ? q1.b : q1.a); assert.equal(q2.b, el.win); assert.equal(f.a, q1.win); assert.equal(f.b, q2.win); assert.equal(o.champion, f.win);
  }
});
test("the same sides and run number always give the same season, and another run gives another", () => {
  const { d, s } = G.get(2027)!; const a = JSON.stringify(playSeason(entry(d, s), 3).matches), again = played(2027); assert.equal(JSON.stringify(playSeason(entry(again.d, again.s), 3).matches), a); assert.notEqual(JSON.stringify(playSeason(entry(d, s), 4).matches), a);
  assert.ok(new Set(Array.from({ length: 30 }, (_, i) => playSeason(entry(d, s), i).champion)).size >= 4, "one side wins almost every time");
});
test("results look like a real IPL season", () => {
  let c16 = 0, n16 = 0, c18 = 0, n18 = 0, low = 0, n = 0, homeW = 0, games = 0, dew = 0, dewN = 0, champHome = 0, ph = 0;
  for (const y of YEARS) { const { d, s } = G.get(y)!, e = entry(d, s); const first: number[] = [], top: number[] = [], runs: number[] = []; for (let i = 0; i < 40; i++) { const o = playSeason(e, i); n++; top.push(o.table[0].pts); runs.push(o.orange[0].n); o.table.forEach((r, j) => { if (r.pts === 16) { n16++; if (j < 4) c16++; } if (r.pts >= 18 && r.nrr > .4) { n18++; if (j < 2) c18++; } if (r.code === o.champion) { if (j > 1) low++; champHome += r.home; } }); if (o.phases[o.champion].top3 >= 2) ph++; for (const m of o.matches) { games++; first.push(m.inns[0].runs); if (m.win === m.home) homeW++; if (m.dew) { dewN++; if (m.win === m.inns[1].team) dew++; } } }
    const avg = (a: number[]) => a.reduce((x, z) => x + z, 0) / a.length; const want = ({ 2021: 160, 2022: 170, 2023: 180, 2024: 188, 2025: 188, 2026: 192, 2027: 192 } as Record<number, number>)[y]; assert.ok(Math.abs(avg(first) - want) < 12, `${y} first innings ${avg(first)}`); assert.ok(avg(top) > 17 && avg(top) < 23, `${y} top ${avg(top)}`); assert.ok(avg(runs) > 520 && avg(runs) < 880, `${y} orange cap ${avg(runs)}`); }
  assert.ok(c16 / n16 > .6 && c16 / n16 < .92, `16 points reach the playoffs ${c16 / n16}`); assert.ok(c18 / n18 > .75, `18 points and +0.4 ${c18 / n18}`); assert.ok(low / n < .28 && low / n > .04, `champions from third or fourth ${low / n}`); assert.ok(homeW / games > .53 && homeW / games < .62); assert.ok(dew / dewN > .6 && dew / dewN < .74); assert.ok(champHome / n > 4.7); assert.ok(ph / n > .5);
});
test("choosing the strongest eleven by hand changes nothing, and a poor eleven costs wins", () => {
  for (const y of [2022, 2025, 2027]) for (const c of ["CSK", "RCB"] as Code[]) { const { d, s } = G.get(y)!, own = best(y, c); assert.ok(pickOk(d, s.teams[c]!.squad.map(b => b.id), own)); const base = odds(entry(d, s), 150), same = odds(entry(d, s, { [c]: own }), 150), upside = odds(entry(d, s, { [c]: { ...own, xi: [...own.xi].reverse() } }), 150); assert.ok(Math.abs(base.wins[c]! - same.wins[c]!) < .75, `${y} ${c} ${base.wins[c]} ${same.wins[c]}`); assert.ok(upside.wins[c]! < base.wins[c]! - 1, `${y} ${c} batting upside down`); assert.ok(Math.abs(s.codes.reduce((a, k) => a + base.title[k]!, 0) - 1) < 1e-9); }
});
test("an eleven that is not legal is ignored", () => {
  const { d, s } = G.get(2027)!; const ids = s.teams.MI!.squad.map(b => b.id), own = best(2027, "MI"); assert.ok(!pickOk(d, ids, { ...own, xi: own.xi.slice(1) })); assert.ok(!pickOk(d, ids, { ...own, xi: [own.xi[1], ...own.xi.slice(1)] })); assert.ok(!pickOk(d, ids, { ...own, sub: own.xi[0] })); assert.ok(!pickOk(d, ids, { ...own, xi: [s.teams.CSK!.squad[0].id, ...own.xi.slice(1)] })); assert.ok(!sideOf(d, "MI", s.teams.MI!.squad, { ...own, xi: own.xi.slice(1) }).own);
});
test("the captain is the best leader in the side, and a chosen captain is kept", () => {
  const { d, s } = G.get(2027)!; for (const c of s.codes) { const x = sideOf(d, c, s.teams[c]!.squad); assert.ok(x.bat.includes(x.cap) && x.field.includes(x.cap)); for (const p of x.bat) if (x.field.includes(p)) assert.ok(leaderOf(p) <= leaderOf(x.cap)); assert.equal(captainOf(2027, x.bat.filter(p => x.field.includes(p))), x.cap); }
  const own = best(2027, "GT"), side = sideOf(d, "GT", s.teams.GT!.squad, own); const other = side.bat.find(p => p !== side.cap && side.field.includes(p))!; assert.equal(sideOf(d, "GT", s.teams.GT!.squad, { ...own, cap: other.id }).cap, other);
});
test("the table shown while the season unfolds ends as the final table", () => { for (const y of YEARS) { const { d, s } = G.get(y)!, o = playSeason(entry(d, s), 2); assert.deepEqual(standings(s.codes, o.matches), o.table); } });
test("odds worked out in small steps match odds worked out at once", () => { const { d, s } = G.get(2024)!; const j = oddsJob(entry(d, s), 60); while (!j.step(7)); assert.deepEqual(j.get(), odds(entry(d, s), 60)); });
test("a player who arrives with a niggle always misses those games, even in a year with a second injury", () => {
  for (const y of [2023, 2027]) { const { d, s } = G.get(y)!; for (const c of s.codes.slice(0, 4)) { const xi = sideOf(d, c, s.teams[c]!.squad).bat.slice(0, 4), hurt = Object.fromEntries(xi.map(p => [p.id, 3])); const e = entry(d, s, {}, hurt); let back = 0; for (let n = 1; n <= 25; n++) { const o = playSeason(e, n); const mine = o.matches.filter(m => m.a === c || m.b === c).sort((a, b) => a.n - b.n); mine.forEach((m, g) => { const i = m.inns.find(x => x.team === c)!, z = m.inns.find(x => x.team !== c)!; for (const p of xi) { const on = i.bat.some(x => x.id === p.id) || z.bowl.some(x => x.id === p.id); if (g < 3) assert.ok(!on, `${y} ${c} ${p.n} played game ${g + 1} of season ${n}`); else if (on) back++; } }); } assert.ok(back > 300, `${back} games after coming back`); } }
});
