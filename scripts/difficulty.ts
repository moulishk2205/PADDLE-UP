// How hard are the bots? A sensible person bids on players who fill a gap, up to a fair price, and leaves the rest.
import fs from "node:fs";
import { advance, apply, canBid, createGame, maxBid } from "../src/engine/engine.ts";
import { gaps, kindOf, market, worth, freeMoney, TARGET } from "../src/engine/bots.ts";
import { grades } from "../src/engine/squad.ts";
import type { Code, GameConfig, SeasonData } from "../src/engine/types.ts";
const load = (y: number): SeasonData => JSON.parse(fs.readFileSync(new URL(`../public/data/${y}.json`, import.meta.url), "utf8"));
for (const y of [2025, 2026]) for (const bots of ["easy", "sharp", "shark"] as const) {
  const data = load(y); let ranks: number[] = [], tried = 0, won = 0, lotMs: number[] = [], rushMs: number[] = [], bidsFaced = 0; const teams = Object.keys(data.teams) as Code[]; const N = 20;
  for (let seed = 1; seed <= N; seed++) {
    const me = teams[seed % teams.length]; const cfg: GameConfig = { season: y, seed, format: "highlights", pace: "quick", bots, online: false, seats: { [me]: { kind: "human", pid: "x", name: "x" } }, ...(process.env.BRAIN ? { brain: Number(process.env.BRAIN) } : {}) };
    const s = createGame(data, cfg, 0); let now = 0, cur = "", lim = 0, left = 0, guard = 0;
    while (s.phase !== "done" && guard++ < 400000) {
      now += 250; advance(data, s, now); const l = s.lot;
      if (s.phase === "lot" && l) {
        const p = data.players[l.id]; const t = s.teams[me]!;
        if (cur !== l.id + s.round) { if (left && cur) rushMs.push(now - left); left = 0; cur = l.id + s.round; const g = gaps(data, t); const mk = market(data, s); const gap = g[kindOf(p)] > 0 && p.r >= 71; const cover = t.squad.filter(b => kindOf(data.players[b.id]) === kindOf(p)).length < TARGET[kindOf(p)]; const fair = worth(p) * Math.min(1.6, Math.max(.7, mk.infl)); lim = gap ? Math.min(fair * 1.12, Math.max(200, freeMoney(data, t) * .42)) : cover && t.squad.length < 22 ? Math.min(fair * .7, 250) : 0; if (gap) tried++; }
        if (!left && !l.passed.includes(me) && l.leader !== me) { if (l.ask <= lim && l.ask <= maxBid(data, t)) { if (!canBid(data, s, me)) { apply(data, s, { k: "bid", team: me, lot: l.id, amt: l.ask }, now); bidsFaced++; } } else { if (apply(data, s, { k: "pass", team: me, lot: l.id }, now)) left = now; } }
      }
      if (s.phase === "result" && s.last?.res.team === me && cur) { const p = data.players[s.last.id]; if (p.r >= 71) won++; cur = ""; left = 0; }
      if (s.phase === "rtm" && s.rtm && (s.rtm.stage === "raise" ? s.rtm.buyer : s.rtm.team) === me) apply(data, s, { k: "rtm", team: me, lot: s.lot!.id, yes: false }, now);
      if (s.phase === "nominate") apply(data, s, { k: "nom", team: me, ids: [], done: true }, now);
    }
    ranks.push(grades(data, s).find(x => x.code === me)!.rank); lotMs.push(now / 60000);
  }
  const avg = (a: number[]) => (a.reduce((x, z) => x + z, 0) / Math.max(1, a.length)); rushMs.sort((a, b) => a - b);
  console.log(y, bots.padEnd(6), "average finish", avg(ranks).toFixed(1), "of", teams.length, "| top 3 in", ranks.filter(r => r <= 3).length, "of", N, "| first-choice targets won", (won / tried * 100).toFixed(0) + "%", "| minutes", avg(lotMs).toFixed(0), "| leave to next player: median", (rushMs[rushMs.length >> 1] / 1000).toFixed(1) + "s", "longest", (rushMs.at(-1)! / 1000).toFixed(1) + "s");
}
