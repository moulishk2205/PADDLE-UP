import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { overMap, pickXI } from "../src/engine/xi.ts";
import type { Code, SeasonData } from "../src/engine/types.ts";
const load = (y: number): SeasonData => JSON.parse(fs.readFileSync(new URL(`../public/data/${y}.json`, import.meta.url), "utf8"));

test("every team sheet follows the IPL playing rules", () => {
  for (const y of [2022, 2023, 2024, 2025, 2026, 2027]) {
    const d = load(y);
    for (const c of Object.keys(d.teams) as Code[]) {
      const squad = [...d.teams[c]!.squad, ...Object.values(d.players).filter(p => p.rt === c).map(p => p.id)].map(i => d.players[i]);
      if (squad.length < 12) continue;
      const x = pickXI(squad), tag = `${y} ${c}`;
      assert.equal(x.xi.length, 11, `${tag} eleven`);
      assert.ok(x.overseas <= 4, `${tag} overseas ${x.overseas}`);
      assert.ok(x.impact, `${tag} impact player`);
      const { p: inn, out } = x.impact!;
      assert.ok(!x.xi.includes(inn) && x.xi.includes(out), `${tag} impact swap`);
      if (inn.os) assert.ok(x.overseas <= 3, `${tag} overseas impact player with four overseas starting`);
      assert.ok(x.overseas - out.os + inn.os <= 4, `${tag} overseas on the field`);
      const keeper = x.order.find(o => o.keeper); assert.ok(keeper && keeper.p.role === "WK" && keeper.p !== out, `${tag} keeper stays on`);
      assert.equal(x.bowling.length, 5, `${tag} five bowlers`);
      for (const b of x.bowling) { assert.ok(b.overs <= 4 && b.pp + b.mid + b.death === b.overs, `${tag} ${b.p.n} overs`); assert.ok(b.p !== out, `${tag} swapped-out player bowls`); }
      const sum = (k: "pp" | "mid" | "death") => x.bowling.reduce((a, b) => a + b[k], 0);
      assert.deepEqual([sum("pp"), sum("mid"), sum("death")], [6, 9, 5], `${tag} phases`);
      const m = overMap(x.bowling); assert.equal(m.length, 20); for (let i = 1; i < 20; i++) assert.notEqual(m[i], m[i - 1], `${tag} same bowler twice in a row at over ${i + 1}`);
      assert.equal(x.subs.length, Math.min(4, x.bench.length), `${tag} subs`);
      for (const s of x.subs) assert.ok(!x.xi.includes(s) && s !== inn, `${tag} sub ${s.n}`);
      assert.equal(new Set([...x.xi, inn, ...x.bench.map(b => b.p)]).size, squad.length, `${tag} everyone accounted for`);
      const specialists = x.xi.filter(p => p.role === "BAT" || p.role === "WK").length;
      if (specialists <= 7) for (const o of x.order.slice(7)) assert.ok(o.p.role !== "BAT" && o.p.role !== "WK", `${tag} ${o.p.n} bats at ${o.pos}`);
    }
  }
});

test("a short squad still gets a side", () => {
  const d = load(2026); const few = d.teams.MI!.squad.slice(0, 6).map(i => d.players[i]);
  const x = pickXI(few); assert.equal(x.xi.length, 6); assert.ok(x.notes.includes("Not enough players for a full side")); assert.ok(Number.isFinite(x.runs.total));
  assert.equal(pickXI([]).xi.length, 0);
});
