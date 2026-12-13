/**
 * How a bot table feels about a player it has history with, from 0 (will not go near them) to 100 (will not let them go).
 * These are game settings, not measurements of anyone's real relationships. Only the pairs listed here have a score, and only
 * from the season given; every other player is judged on cricket and money alone. Used by bot brain 3 and up.
 */
import type { Code, Player } from "./types.ts";
/** Player, table, first season it counts, score. A later line for the same pair replaces the earlier one from its season on. */
const PAST: [string, Code, number, number][] = [
  ["KL Rahul", "LSG", 2025, 3], ["KL Rahul", "PBKS", 2022, 35],
  ["David Warner", "SRH", 2022, 10], ["Shikhar Dhawan", "SRH", 2019, 40],
  ["Shreyas Iyer", "KKR", 2025, 30],
  ["Rishabh Pant", "DC", 2025, 45], ["Rishabh Pant", "DC", 2027, 85], ["Rishabh Pant", "LSG", 2027, 65],
  ["Sanju Samson", "RR", 2026, 30], ["Hardik Pandya", "MI", 2027, 25], ["Arshdeep Singh", "PBKS", 2027, 40],
  ["Yashasvi Jaiswal", "RR", 2027, 50], ["Abhishek Sharma", "SRH", 2027, 60],
  ["MS Dhoni", "CSK", 2008, 100],
];
/** The score for this table and player this season, or null when there is no history between them. */
export function sentiment(season: number, team: Code, p: Pick<Player, "n">): number | null {
  let best: number | null = null, from = 0; for (const [n, c, y, v] of PAST) if (n === p.n && c === team && y <= season && y >= from) { best = v; from = y; } return best;
}
/**
 * What the score does to the most a table would pay. `dice` is one seeded number from 0 to 1.
 *   0-5 never bids     6-15 stays out nine times in ten, and then only near the base price     16-30 very reluctant
 *   31-50 only at an attractive price     51-70 slight doubt     71-90 as normal, a touch keener     91-100 goes all in
 */
export function feel(score: number, limit: number, base: number, most: number, dice: number): number {
  if (score <= 5) return 0;
  if (score <= 15) return dice < .9 ? 0 : Math.min(limit, Math.round(base * 1.25));
  if (score <= 30) return Math.round(limit * .45);
  if (score <= 50) return Math.round(limit * .7);
  if (score <= 70) return Math.round(limit * .92);
  if (score <= 90) return Math.min(most, Math.round(limit * 1.06));
  return Math.min(most, Math.max(limit * 2, Math.round(most * .75)));
}
