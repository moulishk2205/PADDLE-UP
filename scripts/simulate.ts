import fs from "node:fs";
import { advance, createGame, spentOf } from "../src/engine/engine.ts";
import type { GameConfig, SeasonData } from "../src/engine/types.ts";
const load = (y: number): SeasonData => JSON.parse(fs.readFileSync(new URL(`../public/data/${y}.json`, import.meta.url), "utf8"));
const years = process.argv[2] ? [Number(process.argv[2])] : [2021, 2022, 2023, 2024, 2025, 2026];
for (const y of years) for (const format of ["full", "highlights", "blitz"] as const) {
  const data = load(y); let R: number[] = [], big: number[] = [], lots = 0, dur = 0, left = 0, sold = 0, desk = 0, tops: string[] = [], uns = 0, corr: [number, number][] = []; const N = 6; let squads: number[] = [];
  for (let seed = 1; seed <= N; seed++) {
    const cfg: GameConfig = { season: y, seed, format, pace: "brisk", bots: "sharp", online: false, seats: {}, ...(process.env.BRAIN ? { brain: Number(process.env.BRAIN) } : {}) };
    const s = createGame(data, cfg, 0); advance(data, s, 1e9); dur += s.ev.at(-1)!.t / 60000;
    const res = Object.entries(s.results); for (const [id, r] of res) { if (r.how === "desk") { desk++; continue; } lots++; if (r.s === "sold") { sold++; const p = data.players[id]; if (p.rp) { R.push(r.price! / p.rp); corr.push([r.price!, p.rp]); if (p.rp >= 800) big.push(r.price! / p.rp); } } else uns++; }
    for (const c of s.codes) { left += s.teams[c]!.purse; squads.push(s.teams[c]!.squad.length); }
    const top = res.filter(([, r]) => r.price).sort((a, b) => b[1].price! - a[1].price!)[0]; tops.push(data.players[top[0]].n.split(" ").at(-1) + " " + top[1].price! / 100);
  }
  const med = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1];
  console.log(y, format.padEnd(10), "lots", (lots / N) | 0, "sold", (sold / N) | 0, "unsold", (uns / N) | 0, "desk", (desk / N).toFixed(1), "mins", (dur / N).toFixed(0), "median ratio", med(R)?.toFixed(2), "stars", med(big)?.toFixed(2), "left cr", (left / N / 100).toFixed(0), "of", Object.values(data.teams).reduce((a, t) => a + t!.purse, 0) / 100, "squad", Math.min(...squads), "-", Math.max(...squads), "| top:", tops.join(", "));
}
