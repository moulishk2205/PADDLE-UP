import type { Code } from "@/engine/types";

/** How each year's hall was set out: rows of tables on steps, facing the stage, as in photos taken from the stage. */
export type TableStyle = "drape" | "ring" | "round" | "goa";
export interface Place { x: number; y: number; z: number; ry: number }
export interface Plan { style: TableStyle; rows: { n: number; r: number; spread: number; y: number }[]; top: string | null; front: "team" | "room"; rail: boolean; patch: boolean; seats?: Code[] }
/** The middle of the stage, which every table faces. */
export const HUB = { x: 0, z: -17.5 };
const ROW3 = (h: number) => [{ n: 3, r: 9.2, spread: 34, y: 0 }, { n: 4, r: 14.4, spread: 41, y: h }, { n: 3, r: 19.6, spread: 24, y: h * 2 }];
const ROW2 = (h: number) => [{ n: 5, r: 10.4, spread: 57, y: 0 }, { n: 5, r: 17.2, spread: 40, y: h }];
export const PLANS: Record<number, Plan> = {
  2021: { style: "drape", rows: [{ n: 5, r: 10.6, spread: 57, y: 0 }, { n: 3, r: 17.4, spread: 29, y: 0 }], top: null, front: "team", rail: false, patch: false },
  2022: { style: "drape", rows: ROW3(0), top: null, front: "team", rail: false, patch: false },
  2023: { style: "ring", rows: ROW2(.3), top: "#eef1f4", front: "team", rail: false, patch: false },
  2024: { style: "ring", rows: ROW2(.4), top: "#f4f4f4", front: "room", rail: true, patch: false },
  2025: { style: "round", rows: ROW2(.45), top: "#c6c9ce", front: "team", rail: true, patch: true },
  2026: { style: "ring", rows: ROW2(.5), top: "#1b1a26", front: "team", rail: true, patch: false },
  // Seen from the stage, left to right, front to back. The two red tables and the back row are a best reading of the photos.
  2027: { style: "goa", rows: ROW3(.36), top: null, front: "team", rail: true, patch: false, seats: ["SRH", "GT", "RCB", "RR", "CSK", "MI", "KKR", "PBKS", "LSG", "DC"] },
};
/** What the auctioneer wore, and the look of the podium. */
export const HOST: Record<number, { cloth: string; front: string; top?: string; body?: string }> = { 2021: { cloth: "#1b2230", front: "#eef1f5" }, 2022: { cloth: "#22262e", front: "#eef1f5" }, 2023: { cloth: "#1c2a44", front: "#eef1f5" }, 2024: { cloth: "#17181d", front: "#c9c4bc", top: "#6b1020", body: "#3a0a16" }, 2025: { cloth: "#9c1f38", front: "#17181d", body: "#0c2f2b" }, 2026: { cloth: "#16171c", front: "#c9c4bc", body: "#17143c" }, 2027: { cloth: "#191a21", front: "#cdc6bd", top: "#b3204a", body: "#0f6a70" } };
export const planOf = (season: number): Plan => PLANS[season] ?? PLANS[2027];
/** Where each team sits. Your own chair is always the middle of the back row; whoever was really there takes your place. */
export function placing(season: number, codes: Code[], me: Code | null): { at: Map<Code, Place>; mine: Place; rows: Plan["rows"] } {
  const p = planOf(season); const spots: Place[] = []; for (const row of p.rows) for (let i = 0; i < row.n; i++) { const a = row.n < 2 ? 0 : (1 - 2 * i / (row.n - 1)) * row.spread * Math.PI / 180; spots.push({ x: HUB.x + Math.sin(a) * row.r, y: row.y, z: HUB.z + Math.cos(a) * row.r, ry: a + Math.PI }); }
  const last = p.rows[p.rows.length - 1], first = spots.length - last.n; let home = first; for (let i = first; i < spots.length; i++) if (Math.abs(spots[i].x) < Math.abs(spots[home].x) - .01) home = i;
  const order = (p.seats && p.seats.length === codes.length && codes.every(c => p.seats!.includes(c)) ? [...p.seats] : [...codes]); if (me) { const i = order.indexOf(me), j = Math.min(home, order.length - 1); if (i >= 0) [order[i], order[j]] = [order[j], order[i]]; }
  const at = new Map<Code, Place>(); order.forEach((c, i) => { const s = spots[i % spots.length]; if (c !== me) at.set(c, s); }); return { at, mine: spots[home], rows: p.rows };
}
