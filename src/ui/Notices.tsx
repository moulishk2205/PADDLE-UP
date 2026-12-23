"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Change, Code, GameState, Offer, SeasonData } from "@/engine/types";
import type { Table } from "@/net/game";
import { playSeason } from "@/engine/season";
import { sound } from "@/audio/sound";
import { Paddle, teamVars } from "./bits";
import { describe, useAround, useOdds } from "./odds";

export const ord = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th");
export const who = (table: Table, c: Code) => c === table.me ? "You" : table.game?.cfg.seats[c]?.kind === "human" ? table.game.cfg.seats[c]!.name || c : c;
export const wants = (table: Table, c: Code) => `${who(table, c)} ${who(table, c) === c ? "want" : "wants"} to trade`;
export const pct = (v: number) => v > 0 && v < .01 ? "under 1%" : v > .99 && v < 1 ? "over 99%" : `${Math.round(v * 100)}%`;
/** What an eleven did to the season: the place this time, and the chances over hundreds of seasons. */
export function Effect({ d, s, i }: { d: SeasonData; s: GameState; i: number }) {
  const pair = useAround(d, s, i), c = s.post!.feed[i]; const a = useOdds(pair && c?.run ? pair[0] : null), b = useOdds(pair && c?.run ? pair[1] : null); const v = s.post!.v;
  const moved = useMemo(() => { if (!pair || !c?.run) return null; const at = (e: (typeof pair)[0]) => { const o = playSeason(e, c.run), j = o.table.findIndex(r => r.code === c.team); return { pos: j + 1, pts: o.table[j].pts, champ: o.champion }; }; return [at(pair[0]), at(pair[1])]; }, [v, i]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c?.run) { const next = s.post!.feed.some((f, j) => j > i && f.k === "xi" && f.team === c?.team); return <p className="fx">{next ? "Changed again since." : s.post!.run ? "It has played since season 1." : "It plays when the season starts."}</p>; } if (!moved) return null; const [x, y] = moved, w0 = a?.wins[c.team], w1 = b?.wins[c.team], t0 = a?.title[c.team], t1 = b?.title[c.team]; const dw = w0 != null && w1 != null ? w1 - w0 : null;
  return <div className="fx"><p>Season {c.run}: <b>{x.pos === y.pos ? `still ${ord(y.pos)}` : `${ord(x.pos)} to ${ord(y.pos)}`}</b>, {x.pts === y.pts ? `${y.pts} points` : `${x.pts} to ${y.pts} points`}{x.champ !== y.champ ? `. ${y.champ} now win the title, not ${x.champ}` : ""}</p>
    <p className={dw == null ? "" : dw > .12 ? "up" : dw < -.12 ? "down" : ""}>{dw == null ? "Working out the chances" : Math.abs(dw) <= .12 ? `About as strong as before. Title chance ${pct(t1!)}` : `${dw > 0 ? "Stronger" : "Weaker"}: ${w0!.toFixed(1)} to ${w1!.toFixed(1)} wins on average, title chance ${pct(t0!)} to ${pct(t1!)}`}</p></div>;
}
type Card = { key: string; team: Code; at: number } & ({ k: "xi" | "run"; t: number } | { k: "offer" | "deal"; n: number });
/** Small cards in the corner: a new offer, a finished trade, a changed eleven and what it did. */
export default function Notices({ table, tab, go }: { table: Table; tab: string; go: (tab: "trade" | "season") => void }) {
  const s = table.game!, d = table.data!, q = s.post!; const seen = useRef<Set<string> | null>(null); const [cards, set] = useState<Card[]>([]);
  useEffect(() => {
    const now: Card[] = []; const add = (c: Omit<Card, "at" | "key">, key: string) => now.push({ ...c, key, at: performance.now() } as Card);
    for (const f of q.feed) if (f.k === "xi" || (f.k === "run" && f.team !== table.me)) add({ k: f.k, team: f.team, t: f.t } as never, `${f.k}${f.t}${f.team}`);
    for (const o of q.offers) { if (o.step === "ask" && o.to === table.me) add({ k: "offer", team: o.from, n: o.n } as never, `o${o.n}`); if (o.step === "done" || (o.from === table.me && ["no", "refused", "void", "late"].includes(o.step))) add({ k: "deal", team: o.from, n: o.n } as never, `d${o.n}`); }
    if (!seen.current) { seen.current = new Set(now.map(c => c.key)); return; } const fresh = now.filter(c => !seen.current!.has(c.key)); if (!fresh.length) return; fresh.forEach(c => seen.current!.add(c.key)); set(l => [...l, ...fresh.filter(c => c.k !== "deal" || tab !== "trade")].slice(-3)); if (fresh.some(c => c.k === "offer")) sound.nudge(); else if (fresh.some(c => c.team !== table.me)) sound.sample();
  }, [q.v, table.me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!cards.length) return; const h = setTimeout(() => set(l => l.slice(1)), Math.max(1200, 11000 - (performance.now() - cards[0].at))); return () => clearTimeout(h); }, [cards]);
  // The trading page already lists every offer and finished trade, so a card there would only cover the buttons.
  const list = cards.filter(c => c.k === "deal" ? tab !== "trade" && q.open : c.k === "offer" ? tab !== "trade" : true);
  if (!list.length) return null; const drop = (key: string) => set(l => l.filter(c => c.key !== key));
  return <div className="notes" role="status" aria-live="polite">{list.map(c => {
    const i = c.k === "xi" || c.k === "run" ? q.feed.findIndex(f => f.t === c.t && f.team === c.team && f.k === c.k) : -1, f = q.feed[i] as Change | undefined, o = c.k === "offer" || c.k === "deal" ? q.offers.find(x => x.n === c.n) : undefined; if (!f && !o) return null; if (c.k === "offer" && o!.step !== "ask") return null;
    return <div key={c.key} className="note" style={teamVars(c.team)}><Paddle code={c.team} size="s" /><div>{f ? <><b>{who(table, f.team)} {f.k === "xi" ? "changed the XI" : `simulated season ${f.run}`}</b>{f.k === "xi" ? <><p>{describe(d, s, f)}.</p><Effect d={d} s={s} i={i} /></> : <p>New season, new luck. Your screen has it too.</p>}{tab !== "season" && <button className="linkish small" onClick={() => { drop(c.key); go("season"); }}>See the season</button>}</>
      : <><b>{c.k === "offer" ? wants(table, o!.from) : o!.step === "done" ? "Trade done" : `${who(table, o!.to)}: no deal`}</b><p>{c.k === "offer" ? sayOffer(d, o!, table.me!) : o!.step === "done" ? sayDone(d, o!) : `${o!.why}.`}</p>{(c.k === "offer" || tab !== "trade") && <button className="linkish small" onClick={() => { drop(c.key); go("trade"); }}>{c.k === "offer" ? "See the offer" : "See the trades"}</button>}</>}</div><button className="note-x" aria-label="Dismiss" onClick={() => drop(c.key)}>×</button></div>;
  })}</div>;
}
const names = (d: SeasonData, l: string[]) => l.map(i => d.players[i].n).join(" and ");
const sayOffer = (d: SeasonData, o: Offer, me: Code) => { const mine = o.to === me; const get = mine ? o.give : o.get, send = mine ? o.get : o.give; return `${get.length ? `${names(d, get)} for ` : ""}${send.length ? names(d, send) : "money only"}.`; };
export const sayDone = (d: SeasonData, o: Offer) => `${[o.get.length ? `${names(d, o.get)} to ${o.from}` : "", o.give.length ? `${names(d, o.give)} to ${o.to}` : ""].filter(Boolean).join(", ")}.`;
