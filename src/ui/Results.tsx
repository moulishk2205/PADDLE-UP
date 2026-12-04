"use client";
import { useMemo, useState } from "react";
import type { Code } from "@/engine/types";
import { grades, simulateSeason } from "@/engine/squad";
import type { Table } from "@/net/game";
import { TEAMS } from "@/lib/teams";
import { money } from "@/lib/format";
import { Paddle, teamVars } from "./bits";
import { lookVars } from "@/lib/looks";
import { card } from "./card";
import { awards } from "./moment";
import TeamSheet from "./TeamSheet";
const ord = (n: number) => n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th");
export default function Results({ table, onAgain, onHome }: { table: Table; onAgain: () => void; onHome: () => void }) {
  const s = table.game!, d = table.data!; const me = table.me; const g = useMemo(() => grades(d, s), [d, s]); const sim = useMemo(() => simulateSeason(d, s), [d, s]); const [team, setTeam] = useState<Code>(me ?? g[0].code); const [played, setPlayed] = useState(false); const [busy, setBusy] = useState(false); const cur = g.find(x => x.code === team)!; const t = s.teams[team]!; const pos = sim.table.findIndex(r => r.code === team) + 1; const price = new Map(t.squad.map(b => [b.id, b]));
  const sold = Object.entries(s.results).filter(([, r]) => r.s === "sold" && r.how !== "desk"); const bought = sold.filter(([, r]) => r.team === team); const gap = ([id, r]: (typeof sold)[number]) => (d.players[id].rp ?? 0) - r.price!; const steal = [...bought].filter(x => d.players[x[0]].rp != null).sort((a, b) => gap(b) - gap(a))[0]; const dear = [...bought].filter(x => d.players[x[0]].rp != null).sort((a, b) => gap(a) - gap(b))[0]; const tops = [...sold].sort((a, b) => b[1].price! - a[1].price!).slice(0, 6); const war = [...sold].sort((a, b) => b[1].bids - a[1].bids)[0];
  const save = async () => { setBusy(true); try { const blob = await card(d, s, team, cur.rank, g.length); const f = new File([blob], `paddle-up-${d.season}-${team}.png`, { type: "image/png" }); if (navigator.canShare?.({ files: [f] }) && matchMedia("(pointer: coarse)").matches) await navigator.share({ files: [f] }); else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } } catch { /* closed */ } setBusy(false); };
  return <main className="res" style={{ ...lookVars(d.season), ...teamVars(team) }}><header className="res-hero"><Paddle code={team} size="xl" /><div><h1>{cur.rank === 1 ? "Strongest squad in the room" : `${ord(cur.rank)} strongest squad of ${g.length}`}</h1><p>{TEAMS[team].name}, IPL {d.season}. {t.squad.length} players, {t.os} overseas, {money(t.purse)} left over.{cur.st.notes.length ? ` Worry: ${cur.st.notes[0].toLowerCase()}.` : ""}</p></div><div className="res-cta"><button className="cta" onClick={save} disabled={busy}>{busy ? "Drawing card" : "Save squad card"}</button>{table.isHost && <button className="ghost" onClick={onAgain}>{table.mode === "room" ? "Back to lobby" : "Play again"}</button>}<button className="ghost" onClick={onHome}>Home</button></div></header>
    <nav className="res-teams" aria-label="Teams">{g.map(x => <button key={x.code} className={x.code === team ? "on" : ""} style={teamVars(x.code)} onClick={() => setTeam(x.code)}><Paddle code={x.code} size="m" /><span>{ord(x.rank)}</span></button>)}</nav>
    <Awards table={table} />
    <div className="res-grid"><TeamSheet plan={cur.st.plan} price={price} />
      <section className="r-parts"><h2>Where the strength is</h2>{([["Batting", cur.st.bat], ["Fast bowling", cur.st.pace], ["Spin", cur.st.spin], ["Bench", cur.st.depth]] as [string, number][]).map(([n, v]) => <div key={n} className="part"><span>{n}</span><i><u style={{ width: `${Math.max(4, (v - 48) / 47 * 100)}%` }} /></i><b>{Math.round(v)}</b></div>)}
        <h2>Your market day</h2><dl className="day">{steal && gap(steal) > 0 && <div><dt>Best bargain</dt><dd>{d.players[steal[0]].n} at {money(steal[1].price!)}. Real price {money(d.players[steal[0]].rp!)}.</dd></div>}{dear && gap(dear) < 0 && <div><dt>Paid over</dt><dd>{d.players[dear[0]].n} at {money(dear[1].price!)}. Real price {money(d.players[dear[0]].rp!)}.</dd></div>}{war && <div><dt>Longest fight</dt><dd>{d.players[war[0]].n}, {war[1].bids} bids{war[1].under ? `, ${war[1].team} over ${war[1].under}` : ""}.</dd></div>}</dl>
        <h2>Biggest buys</h2><ul className="tops">{tops.map(([id, r]) => <li key={id}><Paddle code={r.team!} size="s" /><span>{d.players[id].n}</span><b>{money(r.price!)}</b></li>)}</ul></section>
      <section className="r-sim"><h2>Play the season</h2>{!played ? <><p>Run a 14-match league and the playoffs from these squads. Better squads win more, but cricket still happens.</p><button className="cta" onClick={() => setPlayed(true)}>Play the {d.season} season</button></> : <><p className="champ" style={teamVars(sim.champion)}><Paddle code={sim.champion} size="l" /><b>{TEAMS[sim.champion].name} win the title</b><span>{team === sim.champion ? "Lift it." : `${team} finished ${ord(pos)}${pos <= 4 ? " and made the playoffs" : ""}.`}</span></p><table><thead><tr><th>Team</th><th>Won</th><th>Lost</th><th>Points</th><th>Run rate</th></tr></thead><tbody>{sim.table.map((r, i) => <tr key={r.code} className={`${i === 3 ? "cut" : ""}${r.code === team ? " me" : ""}`}><td><Paddle code={r.code} size="s" /> {r.code}</td><td>{r.w}</td><td>{r.l}</td><td>{r.pts}</td><td>{r.nrr >= 0 ? "+" : "−"}{Math.abs(r.nrr).toFixed(2)}</td></tr>)}</tbody></table><ul className="ko">{sim.playoffs.map(k => <li key={k.name}><span>{k.name}</span><b>{k.win} beat {k.win === k.a ? k.b : k.a} {k.text}</b></li>)}</ul></>}</section></div>
    <footer className="foot">A fan-made game. Not connected to the IPL, the BCCI or any franchise.</footer></main>;
}
/** Prizes for the whole room, so everyone has something to talk about. */
function Awards({ table }: { table: Table }) {
  const s = table.game!, d = table.data!; const list = useMemo(() => awards(s, d), [s, d]); if (!list.length) return null;
  return <section className="awards" aria-label="Awards">{list.map(a => { const seat = s.cfg.seats[a.team]; return <div key={a.title} style={teamVars(a.team)}><Paddle code={a.team} size="m" /><div><h2>{a.title}</h2><b>{a.team}{a.team === table.me ? ", you" : seat?.kind === "human" && seat.name ? `, ${seat.name}` : ""}</b><p>{a.text}.</p></div></div>; })}</section>;
}
