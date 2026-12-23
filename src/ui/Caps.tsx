"use client";
import { useMemo, useState, type ReactNode } from "react";
import type { Code } from "@/engine/types";
import type { SeasonSim } from "@/engine/season";
import { batAvg, bowlAvg, economy, overs, statsOf, strike, type BatStat, type BowlStat } from "@/engine/stats";
import { foe, stageName, type Usual } from "@/engine/story";
import { TEAMS } from "@/lib/teams";
import { Paddle, teamVars } from "./bits";
import { ord } from "./Notices";

const BAT: [string, string, (x: BatStat) => string | number][] = [["Runs", "Runs", x => x.r], ["Inns", "Innings", x => x.inn], ["Avg", "Average", batAvg], ["SR", "Strike rate", strike], ["Best", "Best", x => `${x.hi}${x.no ? "*" : ""}`], ["50s", "Fifties", x => x.h50], ["100s", "Hundreds", x => x.h100], ["4s", "Fours", x => x.f4], ["6s", "Sixes", x => x.f6]];
const BOWL: [string, string, (x: BowlStat) => string | number][] = [["Wkts", "Wickets", x => x.w], ["Inns", "Innings", x => x.inn], ["Overs", "Overs", x => overs(x.b)], ["Runs", "Runs given", x => x.r], ["Avg", "Average", bowlAvg], ["Econ", "Economy", economy], ["Best", "Best", x => `${x.bw}/${x.br}`], ["4w", "4+ wickets", x => x.w4], ["Dots", "Dot balls", x => x.d]];
/** The figures a phone shows first. The rest are one press away. */
const MAIN = new Set(["Avg", "SR", "Best", "6s", "Econ", "Dots"]);
export function Cap({ kind }: { kind: "orange" | "purple" }) { return <svg className={`cap cap-${kind}`} viewBox="0 0 34 22" aria-hidden><path d="M4 16.5C4 8 9 3 15 3s11 5 11 13.5z" /><path className="cap-brim" d="M15 15h13.5c2.4 0 4 1.2 4.3 2.5.1.7-.5 1.1-1.2 1-5.200-.9-11-.9-16.600 0z" /><circle cx="15" cy="2.600" r="1.500" /><path className="cap-seam" d="M15 3c-3 3.500-3.600 8-3.500 13.500" /></svg>; }

/** One table of five, or of everybody. On a phone each player becomes a small block with named figures. */
function Board<T extends BatStat | BowlStat>({ title, note, cap, rows, cols, name, me, sub, all }: { title: string; note: string; cap?: "orange" | "purple"; rows: T[]; cols: [string, string, (x: T) => string | number][]; name: (id: string) => string; me: Code | null; sub?: (x: T) => ReactNode; all?: string }) {
  const [open, setOpen] = useState(false), [every, setEvery] = useState(false); const list = open ? rows : rows.slice(0, 5);
  return <div className={`capb${cap ? ` capb-${cap}` : ""}${every ? " every" : ""}`}><h4>{cap && <Cap kind={cap} />}<span>{title}<small>{note}</small></span></h4><table><thead><tr><th scope="col">Player</th>{cols.map(([s, l]) => <th key={s} scope="col"><abbr title={l}>{s}</abbr></th>)}</tr></thead><tbody>{list.map((x, i) => <tr key={x.id} className={`${i === 0 && cap ? "first" : ""}${me && x.team === me && cap ? " mine" : ""}`}><th scope="row"><div className="who"><i>{i + 1}</i>{cap && <Paddle code={x.team} size="s" />}<span>{name(x.id)}{sub ? <small>{sub(x)}</small> : cap && me === x.team ? <small>Your player</small> : null}</span></div></th>{cols.map(([s, l, f], j) => <td key={s} data-l={l} className={j ? MAIN.has(s) ? "" : "more" : "big"}>{f(x)}</td>)}</tr>)}</tbody></table><button className="ghost capb-more" aria-expanded={every} onClick={() => setEvery(!every)}>{every ? "Show fewer figures" : "Show every figure"}</button>{all && rows.length > 5 && <button className="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Show the top five" : `Show all ${rows.length} ${all}`}</button>}</div>;
}
const useStats = (sim: SeasonSim) => { const all = useMemo(() => [...sim.matches, ...sim.playoffs], [sim]); return { all, S: useMemo(() => statsOf(all), [all]) }; };
/** The two caps: the five best of the whole season in each. */
export default function Caps({ sim, name, me }: { sim: SeasonSim; name: (id: string) => string; me: Code | null }) {
  const { all, S } = useStats(sim); return <section className="caps"><h3>Orange Cap and Purple Cap</h3><p className="hint">The five best in each race over the full season of {all.length} matches, playoffs included.</p><div className="capbs"><Board title="Orange Cap" note="Most runs" cap="orange" rows={S.bat.slice(0, 5)} cols={BAT} name={name} me={me} /><Board title="Purple Cap" note="Most wickets" cap="purple" rows={S.bowl.slice(0, 5)} cols={BOWL} name={name} me={me} /></div></section>;
}
/** The same figures for one side. */
export function TeamStats({ sim, name, me, c, usual }: { sim: SeasonSim; name: (id: string) => string; me: Code | null; c: Code; usual: Usual | null }) {
  const { all, S } = useStats(sim), bat = S.bat.filter(x => x.team === c), bowl = S.bowl.filter(x => x.team === c);
  const rank = (l: { id: string }[], id: string) => `${ord(l.findIndex(x => x.id === id) + 1)} in the IPL`, norm = (v: number | undefined, w: string) => usual && v != null && v >= 1 ? `, usually about ${Math.round(v)} ${w}` : "";
  return <section className="caps caps-team" style={teamVars(c)}><h3>{c === me ? "Your players" : `${c} players`}</h3>
      <dl className="bests">{bests(sim, all, c, bat, name).map(([t, v, s]) => <div key={t}><dt>{t}</dt><dd><b>{v}</b>{s}</dd></div>)}</dl>
      <div className="capbs"><Board key={`${c}r`} title="Most runs" note={`${c} batting`} rows={bat} cols={BAT} name={name} me={me} sub={x => `${rank(S.bat, x.id)}${norm(usual?.get(x.id)?.r, "runs")}`} all="batters" /><Board key={`${c}w`} title="Most wickets" note={`${c} bowling`} rows={bowl} cols={BOWL} name={name} me={me} sub={x => `${rank(S.bowl, x.id)}${norm(usual?.get(x.id)?.w, "wickets")}`} all="bowlers" /></div></section>;
}
/** The best single days a side had. */
function bests(sim: SeasonSim, all: SeasonSim["matches"], c: Code, bat: BatStat[], name: (id: string) => string): [string, string, string][] {
  const at = (m: SeasonSim["matches"][number]) => `against ${foe(m, c)}${m.name === "League" ? "" : ` in ${stageName(m)}`}`, mine = all.filter(m => m.a === c || m.b === c), us = mine.map(m => ({ m, i: m.inns.find(i => i.team === c)!, o: m.inns.find(i => i.team !== c)! }));
  const top = [...us].sort((a, b) => b.i.runs - a.i.runs)[0], inn = us.flatMap(({ m, i }) => i.bat.map(x => ({ m, x }))).sort((a, b) => b.x.r - a.x.r || a.x.b - b.x.b)[0], ball = us.flatMap(({ m, o }) => o.bowl.map(x => ({ m, x }))).sort((a, b) => b.x.w - a.x.w || a.x.r - b.x.r)[0], six = [...bat].sort((a, b) => b.f6 - a.f6)[0], stars = new Map<string, number>(); for (const m of mine) if (sim.table.length && [...m.inns.find(i => i.team === c)!.bat, ...m.inns.find(i => i.team !== c)!.bowl].some(x => x.id === m.star)) stars.set(m.star, (stars.get(m.star) ?? 0) + 1); const star = [...stars].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  const out: [string, string, string][] = [["Highest total", `${top.i.runs}/${top.i.wk}`, at(top.m)], ["Best innings", `${inn.x.r}${inn.x.out ? "" : "*"} off ${inn.x.b}`, `${name(inn.x.id)}, ${at(inn.m)}`], ["Best bowling", `${ball.x.w}/${ball.x.r}`, `${name(ball.x.id)}, ${at(ball.m)}`], ["Most sixes", String(six.f6), name(six.id)]]; if (star) out.push(["Most match awards", String(star[1]), name(star[0])]); return out;
}
