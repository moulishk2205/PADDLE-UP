// Balance report for the season after the auction: node scripts/season-report.ts [seasons per room]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { advance, createGame } from "../src/engine/engine.ts";
import { BRAIN } from "../src/engine/brain.ts";
import { entry, odds, playSeason } from "../src/engine/season.ts";
import type { GameConfig, SeasonData } from "../src/engine/types.ts";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), N = Number(process.argv[2]) || 40; const load = (y: number): SeasonData => JSON.parse(fs.readFileSync(path.join(root, `public/data/${y}.json`), "utf8"));
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const all = { c16: [0, 0], c18: [0, 0], top2: [0, 0], homeCh: [] as number[], ph: [0, 0], rank: [0, 0, 0, 0, 0] };
for (const y of [2021, 2022, 2023, 2024, 2025, 2026, 2027]) {
  const d = load(y); const first: number[] = [], win: number[] = [], pts: number[] = [], nrr: number[] = [], ppw: number[] = [], de: number[] = [], ds: number[] = [], pb: number[] = [], pr: number[] = [], or: number[] = [], pu: number[] = [], wk: number[] = [], four: number[] = [], topP: number[] = [], lowP: number[] = [], sd: number[] = []; let home = 0, chase = 0, dewC = 0, dewN = 0, toss = 0, g = 0, over200 = 0, ms = 0, k = 0; const champs: Record<string, number> = {}; const fav: number[] = [];
  for (const seed of [1, 2, 3]) {
    const s = createGame(d, { season: y, seed, format: "highlights", pace: "quick", bots: "sharp", online: false, seats: {}, brain: BRAIN } as GameConfig, 0); advance(d, s, 1e10); const e = entry(d, s); fav.push(Math.max(...Object.values(odds(e, 200).title) as number[]));
    for (let i = 0; i < N; i++) {
      const t0 = performance.now(), o = playSeason(e, i); ms += performance.now() - t0; k++; champs[o.champion] = (champs[o.champion] ?? 0) + 1;
      for (const m of o.matches) { const [a, b] = m.inns; g++; first.push(a.runs); wk.push(a.wk); if (a.runs >= 200) over200++; if (b.runs >= 200) over200++; win.push(Math.max(a.runs, b.runs)); if (m.win === m.home) home++; if (m.win === b.team) chase++; if (m.dew) { dewN++; if (m.win === b.team) dewC++; } if (m.toss === m.win) toss++; pr.push(a.pp[0], b.pp[0]); }
      o.table.forEach((r, j) => { pts.push(r.pts); nrr.push(Math.abs(r.nrr)); if (r.pts === 16) { all.c16[1]++; if (j < 4) all.c16[0]++; } if (r.pts >= 18 && r.nrr > .4) { all.c18[1]++; if (j < 2) all.c18[0]++; } if (r.code === o.champion) { all.rank[j]++; all.homeCh.push(r.home); } }); four.push(o.table[3].pts); topP.push(o.table[0].pts); lowP.push(o.table[o.table.length - 1].pts); sd.push(Math.sqrt(avg(o.table.map(r => (r.pts - 14) ** 2))));
      for (const x of Object.values(o.phases)) { ppw.push(x.ppW); de.push(x.deathEco); ds.push(x.deathSr); pb.push(x.ppBoundary); } if (o.phases[o.champion].top3 >= 2) all.ph[0]++; all.ph[1]++; or.push(o.orange[0].n); pu.push(o.purple[0].n);
    }
  }
  console.log(`${y} 1st inns ${avg(first).toFixed(0)}/${avg(wk).toFixed(1)} PP ${avg(pr).toFixed(0)} | 200s/season ${(over200 / k).toFixed(0)} | home ${(home / g * 100).toFixed(0)}% chase ${(chase / g * 100).toFixed(0)}% dewchase ${(dewC / dewN * 100).toFixed(0)}% toss ${(toss / g * 100).toFixed(0)}% | pts ${Math.min(...pts)}-${Math.max(...pts)} 1st ${avg(topP).toFixed(1)} 4th ${avg(four).toFixed(1)} last ${avg(lowP).toFixed(1)} spread ${avg(sd).toFixed(1)} |nrr| ${avg(nrr).toFixed(2)} max ${Math.max(...nrr).toFixed(2)} | ppW ${avg(ppw).toFixed(2)} deathEco ${avg(de).toFixed(1)} deathSR ${avg(ds).toFixed(0)} b/pp4 ${avg(pb).toFixed(1)} | orange ${avg(or).toFixed(0)} purple ${avg(pu).toFixed(0)} | fav ${(avg(fav) * 100).toFixed(0)}% | ${(ms / k).toFixed(1)}ms ${Object.entries(champs).sort((a, b) => b[1] - a[1]).map(([c, n]) => c + n).join(" ")}`);
}
const p = ([a, b]: number[]) => `${(a / Math.max(1, b) * 100).toFixed(0)}% of ${b}`;
console.log("16 points reach the playoffs", p(all.c16), "| 18+ and NRR over +0.4 finish top two", p(all.c18), "| champions by finish", all.rank.slice(0, 4).map(x => (x / all.ph[1] * 100).toFixed(0) + "%").join(" "), "| champions' home wins", avg(all.homeCh).toFixed(1), ">=5:", (all.homeCh.filter(x => x >= 5).length / all.homeCh.length * 100).toFixed(0) + "%", "| champions top 3 in two phases", p(all.ph));
