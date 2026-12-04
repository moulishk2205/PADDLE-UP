import type { SeasonData } from "@/engine/types";
import { DATA_HASH } from "@/generated/seasons";
const cache = new Map<number, SeasonData>(); const going = new Map<number, Promise<SeasonData>>();
export const peekSeason = (y: number) => cache.get(y) ?? null;
export function loadSeason(y: number): Promise<SeasonData> {
  const c = cache.get(y); if (c) return Promise.resolve(c); let p = going.get(y);
  if (!p) { p = fetch(`/data/${y}.json${DATA_HASH[y] ? `?v=${DATA_HASH[y]}` : ""}`).then(r => { if (!r.ok) throw new Error("season " + y); return r.json(); }).then((d: SeasonData) => { cache.set(y, d); going.delete(y); return d; }, e => { going.delete(y); throw e; }); going.set(y, p); } return p;
}
