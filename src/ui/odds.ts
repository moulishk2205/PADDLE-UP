"use client";
import { useEffect, useMemo, useState } from "react";
import type { Change, Code, GameState, SeasonData, XiPick } from "@/engine/types";
import { chanceFrom, entry, entryKey, oddsJob, playSeason, seedOf, type Entry, type Odds, type SeasonSim } from "@/engine/season";
import { reasons, tale, type Tale, type Usual } from "@/engine/story";
import { strength } from "@/engine/squad";

/** Seasons played to work out each side's chances. */
export const SEASONS_RUN = 400;
/** Keeps the newest few results. The one just used counts as new, so what is on the screen is never dropped. */
function keep<T>(m: Map<string, T>, k: string, v: T, max: number) { m.delete(k); m.set(k, v); for (const x of m.keys()) { if (m.size <= max) break; m.delete(x); } }
// The odds before a season and those for one season (their key starts with Y) are kept apart, so playing on and on never pushes out the first kind.
const before = new Map<string, Odds>(), during = new Map<string, Odds>(), held = (k: string) => k[0] === "Y" ? during : before; const jobs = new Map<string, ReturnType<typeof oddsJob>>(), waiting = new Set<() => void>(); let timer = 0;
/** Works through the jobs in slices of about ten milliseconds, newest first, so the page never freezes. The ones for a single season (their key starts with Y) wait for the rest. */
function work() {
  timer = 0; const l = [...jobs], last = l.filter(([k]) => k[0] !== "Y").at(-1) ?? l.at(-1); if (!last) return; const [k, j] = last, t = performance.now(); let over = false; while (!over && performance.now() - t < 10) over = j.step(4);
  if (over) { jobs.delete(k); keep(held(k), k, j.get(), k[0] === "Y" ? 12 : 60); for (const f of [...waiting]) f(); } if (jobs.size) timer = window.setTimeout(work, 12);
}
function ask(k: string, e: Entry, year: number) { if (!held(k).has(k) && !jobs.has(k)) jobs.set(k, oddsJob(e, SEASONS_RUN, year)); if (jobs.size && !timer) timer = window.setTimeout(work, 0); }
/** Each side's chances with these elevens, or null while they are being worked out. With `year`, form and injuries stay as they were in that season. */
export function useOdds(e: Entry | null, year = 0): Odds | null {
  const [, bump] = useState(0); const k = e ? (year ? `Y${year}|` : "") + entryKey(e) : ""; const got = e ? held(k).get(k) ?? null : null, has = !!got; useEffect(() => { if (!e) return; if (has) { const v = held(k).get(k); if (v) keep(held(k), k, v, 60); return; } const f = () => bump(n => n + 1); waiting.add(f); ask(k, e, year); return () => { waiting.delete(f); if (year) jobs.delete(k); }; }, [k, has]); // eslint-disable-line react-hooks/exhaustive-deps
  return got;
}
/** The chosen elevens as they stood just before and just after change number `i` in the list. */
export function around(s: GameState, i: number): [Partial<Record<Code, XiPick | null>>, Partial<Record<Code, XiPick | null>>] {
  const now: Partial<Record<Code, XiPick | null>> = { ...s.post!.picks }, f = s.post!.feed; for (let j = f.length - 1; j > i; j--) { const c = f[j]; if (c.k === "xi") now[c.team] = c.was; } const c = f[i]; return [c.k === "xi" ? { ...now, [c.team]: c.was } : now, now];
}
export function useAround(d: SeasonData, s: GameState, i: number): [Entry, Entry] | null {
  const v = s.post?.v ?? 0; return useMemo(() => { if (i < 0 || !s.post?.feed[i]) return null; const [a, b] = around(s, i); return [entry(d, s, a), entry(d, s, b)]; }, [d, s, i, v]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** What changed between two elevens, in plain words. */
export function describe(d: SeasonData, s: GameState, c: Extract<Change, { k: "xi" }>): string {
  if (c.left) return `${c.left.map(i => d.players[i].n).join(" and ")} left in a trade, so the strongest XI plays. You can choose again`;
  const full = (p: XiPick | null) => { if (p) return p; const pl = strength(d, s.teams[c.team]!.squad.map(b => b.id)).plan; return { xi: pl.order.map(o => o.p.id), sub: pl.impact?.p.id ?? null, cap: null }; };
  const a = full(c.was), b = full(c.now), n = (i: string) => d.players[i].n, list = (l: string[]) => l.length > 2 ? `${l.slice(0, 2).map(n).join(", ")} and ${l.length - 2} more` : l.map(n).join(" and "); const A = [...a.xi, ...(a.sub ? [a.sub] : [])], B = [...b.xi, ...(b.sub ? [b.sub] : [])]; const inn = B.filter(i => !A.includes(i)), out = A.filter(i => !B.includes(i)); const say: string[] = [];
  if (inn.length || out.length) say.push([inn.length ? `${list(inn)} in` : "", out.length ? `${list(out)} out` : ""].filter(Boolean).join(", ")); if (b.sub !== a.sub && b.sub && !inn.includes(b.sub)) say.push(`${n(b.sub)} is the Impact Player`);
  const same = b.xi.filter(i => a.xi.includes(i)), was = a.xi.filter(i => b.xi.includes(i)); if (same.join() !== was.join()) { const up = same.find((i, j) => was.indexOf(i) > j); say.push(up ? `${n(up)} moves up to number ${b.xi.indexOf(up) + 1}` : "new batting order"); } if (a.cap !== b.cap && b.cap) say.push(`${n(b.cap)} is captain`);
  if (!c.now) return `Back to the strongest XI${say.length ? `: ${say[0]}` : ""}`; return say.join(". ") || "The same players, named by hand";
}
/** What a season's playoffs looked like from the inside, worked out a match at a time so the page stays smooth. */
export interface Story { tales: Tale[]; /** The champions' chance after the league and before the final. */ league: number; final: number; why: string[]; /** What each player makes in an average season with these elevens. */ usual: Usual }
const told = new Map<string, Story>(), usuals = new Map<string, Usual>(); const USUAL = 60;
export function useStory(d: SeasonData, e: Entry | null, sim: SeasonSim | null): Story | null {
  const [, bump] = useState(0); const k = e && sim ? `${entryKey(e)}|${sim.run}` : "";
  useEffect(() => {
    if (!e || !sim || told.has(k)) return; const name = (i: string) => d.players[i].n, S = seedOf(e, "story", sim.run), c = sim.champion, ek = entryKey(e); const tales: Tale[] = [], sum: Usual = new Map(); let league = 0, part = 0, final = -1, seasons = 0, h = 0;
    // One small piece of work at a time: the four matches, the chances from two points of the season, then sixty ordinary seasons to know what is usual.
    const step = () => {
      let usual = usuals.get(ek); if (tales.length < 4) tales.push(tale(sim.playoffs[tales.length], name)); else if (part < 5) league += (chanceFrom(sim.after, S, 200, part++ * 200)[c] ?? 0) / 5; else if (final < 0) final = chanceFrom(sim.before, S, 1000)[c] ?? 0;
      else if (!usual) { for (let i = 0; i < 6; i++) { const x = playSeason(e, 1e6 + seasons++); for (const [id, q] of x.bat) { const u = sum.get(id) ?? { r: 0, w: 0 }; u.r += q.r / USUAL; sum.set(id, u); } for (const [id, q] of x.bowl) { const u = sum.get(id) ?? { r: 0, w: 0 }; u.w += q.w / USUAL; sum.set(id, u); } } if (seasons >= USUAL) keep(usuals, ek, usual = sum, 20); }
      if (usual && final >= 0) { keep(told, k, { tales, league, final, usual, why: reasons(sim, tales, name, usual) }, 20); bump(n => n + 1); return; } h = window.setTimeout(step, 14);
    };
    h = window.setTimeout(step, 60); return () => clearTimeout(h);
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  return told.get(k) ?? null;
}
