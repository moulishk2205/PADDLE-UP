"use client";
import { useEffect, useState } from "react";
import type { Code, GameState, SeasonData } from "@/engine/types";
import { maxBid, stepAt } from "@/engine/engine";
import { gaps, type Kind } from "@/engine/bots";
import { TEAMS } from "@/lib/teams";
import { crore, money } from "@/lib/format";
import { Paddle, teamVars } from "./bits";

const ONE: Record<Kind, [string, string]> = { BAT: ["batter", "batters"], WK: ["keeper", "keepers"], AR: ["all-rounder", "all-rounders"], P: ["fast bowler", "fast bowlers"], S: ["spinner", "spinners"] };
type Sort = "left" | "spent" | "max";
/** The sums for one team, always worked out from the live game. */
export function sums(d: SeasonData, s: GameState, c: Code) {
  const t = s.teams[c]!; const start = d.teams[c]!.purse; const n = t.squad.length; const must = Math.max(0, d.minSquad - n); const open = d.maxSquad - n; const max = maxBid(d, t);
  return { start, left: t.purse, spent: start - t.purse, n, must, open, max, aside: Math.max(0, t.purse - max), each: open ? t.purse / open : 0, os: d.maxOverseas - t.os, rtm: t.rtm };
}
export default function Calc({ s, d, me, view, onPick }: { s: GameState; d: SeasonData; me: Code | null; view: Code; onPick: (c: Code) => void }) {
  const [sort, setSort] = useState<Sort>("left"); const [own, setOwn] = useState<number | null>(null); const l = s.phase === "lot" || s.phase === "rtm" ? s.lot : null; const live = l ? (l.leader === view ? l.price : l.ask) : null; useEffect(() => setOwn(null), [l?.id, view]);
  const a = sums(d, s, view); const t = s.teams[view]!; const price = own ?? live ?? 200; const p = l ? d.players[l.id] : null; const over = price > a.max; const after = a.left - price; const placesAfter = a.open - 1; const need = gaps(d, t); const st = stepAt(d, price || 100);
  const bump = (k: number) => setOwn(Math.max(0, Math.min(a.left, price + k * (price >= 500 ? 100 : price >= 100 ? 50 : st))));
  const rows = s.codes.map(c => ({ c, ...sums(d, s, c) })).sort((x, y) => y[sort] - x[sort]); const all = rows.reduce((n, r) => n + r.left, 0); const last = s.phase === "result" && s.last?.res.s === "sold" ? s.last.res : null;
  const missing = (c: Code) => { const g = gaps(d, s.teams[c]!); const x = (Object.keys(g) as Kind[]).filter(k => g[k] > 0).map(k => `${g[k] === 1 ? "a" : g[k]} ${ONE[k][g[k] === 1 ? 0 : 1]}`.replace("a all", "an all")); return x.length ? x.join(", ") : "nothing urgent"; };
  return <div className="calc" style={teamVars(view)}>
    <div className="sum" aria-label={`${TEAMS[view].name} purse`}><Paddle code={view} size="m" /><dl><div><dt>Started with</dt><dd>{crore(a.start)}</dd></div><div><dt>Spent</dt><dd>{a.spent ? "−" : ""}{crore(a.spent)}</dd></div><div className="eq"><dt>Left, cr</dt><dd key={a.left}>{crore(a.left)}</dd></div></dl></div>
    <ul className="facts2"><li><span>Places to fill</span><b>{a.open}{a.must > 0 ? <em>at least {a.must}</em> : null}</b></li><li><span>Overseas places</span><b>{a.os}</b></li><li><span>Set aside to reach {d.minSquad}</span><b>{crore(a.aside)}</b></li><li><span>Most you can bid now</span><b>{crore(a.max)}</b></li><li><span>Average for each place</span><b>{crore(Math.round(a.each))}</b></li>{a.rtm > 0 && <li><span>Right to Match cards</span><b>{a.rtm}</b></li>}</ul>
    <section className="whatif"><h3>{p ? <>If {view === me ? "you buy" : `${view} buys`} {p.n}</> : "If the next player costs"}</h3><div className="wi-row"><button onClick={() => bump(-1)} aria-label="Lower price">−</button><strong>{money(price)}</strong><button onClick={() => bump(1)} aria-label="Higher price">+</button></div>{own != null && live != null && <button className="mini" onClick={() => setOwn(null)}>Follow the live bid</button>}
      {price > 0 && (over ? <p className="steep">Too much. The most {view === me ? "you" : view} can pay is {money(a.max)}.</p> : <p><b>{money(after)}</b> left for {placesAfter} {placesAfter === 1 ? "place" : "places"}{placesAfter > 0 ? <>, about <b>{money(Math.round(after / placesAfter / 5) * 5)}</b> each</> : null}.</p>)}</section>
    <p className="hint">Still needs {missing(view)}.</p>
    <div className="ct-head"><h3>All teams</h3><span>{crore(all)} cr left in the room</span></div>
    <div className="ct" role="table" aria-label="All purses in crore"><div className="ct-r ct-h" role="row"><span role="columnheader">Team</span>{([["spent", "Spent"], ["left", "Left"], ["max", "Can bid"]] as [Sort, string][]).map(([k, n]) => <button key={k} role="columnheader" aria-sort={sort === k ? "descending" : "none"} className={sort === k ? "on" : ""} onClick={() => setSort(k)}>{n}</button>)}<span role="columnheader">Places</span></div>
      {rows.map(r => <button key={r.c} role="row" className={`ct-r${r.c === view ? " on" : ""}${last?.team === r.c ? " hit" : ""}`} style={teamVars(r.c)} onClick={() => onPick(r.c)} title={`${TEAMS[r.c].name} still needs ${missing(r.c)}`}><span role="cell" className="ct-t"><Paddle code={r.c} size="s" /><i>{r.c}</i></span><span role="cell">{crore(r.spent)}</span><b role="cell">{crore(r.left)}</b><span role="cell">{crore(r.max)}</span><span role="cell">{r.open}</span></button>)}</div>
    <p className="hint">Updates after every sale. All money in crore.</p></div>;
}
