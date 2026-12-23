"use client";
import { useEffect, useMemo, useState } from "react";
import type { Code, Player, SeasonData, TeamState } from "@/engine/types";
import { createGame, maxBid, TEAM_ORDER } from "@/engine/engine";
import { kindCounts, kindOf, TARGET, type Kind } from "@/engine/bots";
import { strength } from "@/engine/squad";
import { stillReviewing } from "@/engine/room";
import type { Table } from "@/net/game";
import { TEAMS } from "@/lib/teams";
import { COUNTRY, crore, money, roleName, seasonDate, setName } from "@/lib/format";
import { lookVars } from "@/lib/looks";
import { sound } from "@/audio/sound";
import { Flag, Paddle, teamVars, useTable, useWide } from "./bits";
import { useStars } from "./stars";
import Chat, { NudgeToast } from "./Chat";
import TeamSheet from "./TeamSheet";
import { preloadHall } from "./HallView";

const KINDS: [Kind, string][] = [["BAT", "Batters"], ["WK", "Keepers"], ["AR", "All-rounders"], ["P", "Fast bowlers"], ["S", "Spinners"]];
/** A team as it walks into the auction: the players it kept and the money it has. */
function startOf(d: SeasonData, c: Code): TeamState { const t = d.teams[c]!; return { code: c, purse: t.purse, squad: t.squad.map(id => ({ id, price: null, how: "kept" })), os: t.squad.filter(i => d.players[i].os).length, rtm: t.rtm ?? 0, keptC: 0, keptU: 0 }; }
const ago = (ms: number) => { const m = Math.floor(ms / 60000); return m < 1 ? "under a minute" : m === 1 ? "1 minute" : `${m} minutes`; };

/** The squad review before the auction: every team's kept players and money, the list of players up for sale, and (in a room) the chat. No clock. */
export default function Review({ table, onEnter }: { table: Table; onEnter?: () => void }) {
  useTable(table); const d = table.data; const me = table.me; const room = table.mode === "room" ? table.room : null; const wide = useWide(1180);
  const codes = useMemo(() => d ? TEAM_ORDER.filter(c => d.teams[c]) : [], [d]); const [view, setView] = useState<Code | null>(null); const [pane, setPane] = useState<"squads" | "list" | "chat">("squads");
  const [stars, flip] = useStars(d?.season ?? 0); const [, tick] = useState(0); useEffect(() => { const h = setInterval(() => tick(n => n + 1), 15000); return () => clearInterval(h); }, []);
  const season = d?.season; useEffect(() => { if (season) void preloadHall(season); }, [season]); // the hall is ready by the time you walk in
  if (!d) return <main className="msg"><p className="wait">Opening the squads</p></main>;
  const team = view ?? me ?? codes[0]; const waiting = room ? stillReviewing(room) : []; const ready = !!room?.review?.ready.includes(table.pid); const seated = !!me;
  const name = (pid: string) => room?.members.find(m => m.pid === pid)?.name ?? "A friend";
  const enter = () => { sound.unlock(); if (room) table.act({ k: "ready", yes: !ready }); else onEnter?.(); };
  const left = room?.review ? table.now() - room.review.at : 0;
  const others = waiting.filter(p => p !== table.pid).map(name);
  const cta = room ? (!seated ? <p className="rv-wait">You are watching this auction.</p> : ready ? <div className="rv-wait"><p>You are in the hall.{others.length ? ` Waiting for ${others.length > 2 ? `${others.length} friends` : others.join(" and ")}.` : ""}</p><button className="linkish" onClick={enter}>Keep reviewing</button></div> : <button className="cta" style={teamVars(me)} onClick={enter}>I am ready. Enter the hall</button>) : <button className="cta" style={teamVars(me)} onClick={enter}>Enter the auction hall</button>;
  const roomBox = room && <section className="rv-room" aria-label="Room">
    <h2>Who is ready</h2>
    <ul className="rv-ready">{room.members.filter(m => Object.values(room.seats).includes(m.pid)).map(m => { const c = (Object.keys(room.seats) as Code[]).find(x => room.seats[x] === m.pid)!; const ok = room.review!.ready.includes(m.pid); return <li key={m.pid} className={ok ? "ok" : ""} style={teamVars(c)}><Paddle code={c} size="s" /><span>{m.pid === table.pid ? "You" : m.name}<small>{ok ? "In the hall" : `Reviewing for ${ago(left)}`}</small></span>{!ok && m.pid !== table.pid && <button className="mini" onClick={() => table.act({ k: "nudge", pid: m.pid })}>Nudge</button>}</li>; })}</ul>
    {table.isHost && (waiting.length > 0 || !Object.keys(room.seats).length) && <button className="ghost full" onClick={() => table.act({ k: "go" })}>{others.length ? `Start without ${others.length === 1 ? others[0] : `${others.length} friends`}` : "Start the auction"}</button>}
    {!table.isHost && <p className="hint">The auction starts when every friend at a table is ready, or when the host starts it.</p>}
    <h2>Chat</h2><Chat table={table} compact={!wide} />
  </section>;
  return <main className="review" style={{ ...lookVars(d.season), ...teamVars(team) }}>
    <header className="rv-top"><div className="rv-title"><p>IPL {d.season} player auction. {d.venue}, {seasonDate(d.dates)}.</p><h1>{me ? <>Your table: {TEAMS[me].name}</> : "Squads before the auction"}</h1><p className="rv-sub">Look through every squad and the players up for sale. There is no clock here. {room ? "The auction starts once everyone is in the hall." : "The auction starts when you walk in."}</p></div>{me && <Paddle code={me} size="xl" />}<div className="rv-go">{cta}</div></header>
    <nav className="rv-teams" aria-label="Teams">{codes.map(c => { const t = d.teams[c]!; return <button key={c} className={c === team ? "on" : ""} style={teamVars(c)} onClick={() => { setView(c); setPane("squads"); }} aria-pressed={c === team}><Paddle code={c} size="m" /><b>{crore(t.purse)}</b><span>{c === me ? "You" : c}</span></button>; })}</nav>
    {!wide && <nav className="rv-panes" role="tablist">{([["squads", "Squads"], ["list", "Up for sale"], ...(room ? [["chat", others.length ? `Room (${others.length} reviewing)` : "Room"]] : [])] as [typeof pane, string][]).map(([k, n]) => <button key={k} role="tab" aria-selected={pane === k} onClick={() => setPane(k)}>{n}</button>)}</nav>}
    <div className={`rv-grid${room ? " with-room" : ""}`}>
      {(wide || pane === "squads") && <TeamCard d={d} c={team} me={me} />}
      {(wide || pane === "list") && <ForSale table={table} d={d} stars={stars} flip={flip} me={me} />}
      {room && (wide || pane === "chat") && roomBox}
    </div>
    {!wide && <footer className="rv-foot">{cta}</footer>}
    {room && <NudgeToast table={table} />}
  </main>;
}

function TeamCard({ d, c, me }: { d: SeasonData; c: Code; me: Code | null }) {
  const t = useMemo(() => startOf(d, c), [d, c]); const k = kindCounts(d, t); const st = useMemo(() => strength(d, t.squad.map(b => b.id)), [d, t]); const ps = t.squad.map(b => d.players[b.id]);
  const places = d.maxSquad - t.squad.length, osLeft = d.maxOverseas - t.os; const short = KINDS.filter(([x]) => k[x] < TARGET[x]).map(([x, n]) => { const m = TARGET[x] - k[x]; return `${m} ${m === 1 ? n.toLowerCase().replace(/s$/, "") : n.toLowerCase()}`; });
  return <section className={`rv-team${c === me ? " mine" : ""}`} style={teamVars(c)} aria-label={TEAMS[c].name}>
    <div className="rv-head"><Paddle code={c} size="l" /><div><h2>{TEAMS[c].name}{c === me ? ", your table" : ""}</h2><p>{money(t.purse)} to spend, up to {money(maxBid(d, t))} on one player.</p></div></div>
    <dl className="rv-facts"><div><dt>Kept</dt><dd>{t.squad.length}</dd></div><div><dt>Places left</dt><dd>{places}</dd></div><div><dt>Overseas places</dt><dd>{osLeft}</dd></div>{t.rtm > 0 && <div><dt>Right to Match</dt><dd>{t.rtm}</dd></div>}</dl>
    <div className="needs">{KINDS.map(([x, n]) => <div key={x}><span>{n}</span><i><u style={{ width: `${Math.min(100, k[x] / TARGET[x] * 100)}%` }} /></i><b>{k[x]}</b></div>)}</div>
    {short.length > 0 && <p className="hint">A full squad usually wants {short.join(", ")} more.</p>}
    {ps.length >= 12 ? <TeamSheet plan={st.plan} title="Best eleven from the kept players" /> : <><h3>Kept players</h3><ul className="rv-kept">{[...ps].sort((a, b) => b.r - a.r).map(p => <li key={p.id}><span>{p.n}{p.os ? <em>{p.c}</em> : null}</span><i>{roleName(p)}</i></li>)}{!ps.length && <li className="hint">Nobody was kept. Every place is open.</li>}</ul></>}
  </section>;
}

function ForSale({ table, d, stars, flip, me }: { table: Table; d: SeasonData; stars: Set<string>; flip: (id: string) => void; me: Code | null }) {
  const [q, setQ] = useState(""); const [kind, setKind] = useState<"all" | Kind>("all"); const [only, setOnly] = useState(false);
  const r = table.mode === "room" ? table.room : null; const fmt = r?.setup.format ?? table.game?.cfg.format ?? "highlights";
  const queue = useMemo(() => table.game?.queue ?? createGame(d, { season: d.season, seed: 1, format: fmt, pace: "brisk", bots: "sharp", online: false, seats: {} }, 0).queue, [table.game, d, fmt]);
  const inMain = useMemo(() => new Set(queue.map(x => x.id)), [queue]);
  const rest = useMemo(() => [...(d.sets ?? []).flatMap(x => x.ids), ...(d.extras ?? [])].filter(id => !inMain.has(id)).map(id => d.players[id]).sort((a, b) => b.r - a.r), [d, inMain]);
  const keep = (p: Player) => (kind === "all" || kindOf(p) === kind) && (!only || stars.has(p.id)) && (!q || p.n.toLowerCase().includes(q.toLowerCase()));
  const groups: { label: string; ps: Player[] }[] = []; for (const x of queue) { const p = d.players[x.id]; if (!keep(p)) continue; const g = groups.at(-1); if (g && g.label === x.label) g.ps.push(p); else groups.push({ label: x.label, ps: [p] }); }
  const extra = rest.filter(keep).slice(0, q || only ? 80 : 40);
  const row = (p: Player) => <li key={p.id} className={stars.has(p.id) ? "starred" : ""}><button className={`star${stars.has(p.id) ? " on" : ""}`} aria-pressed={stars.has(p.id)} aria-label={`${stars.has(p.id) ? "Remove" : "Add"} ${p.n}`} onClick={() => flip(p.id)}><svg viewBox="0 0 20 20" aria-hidden><path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z" /></svg></button><span className="nm"><Flag c={p.c} />{p.n}<small>{roleName(p)}{p.os ? `, ${COUNTRY[p.c] ?? p.c}` : ""}{p.pt ? `. Last with ${p.pt}` : ""}{p.rtm && me && p.rtm === me ? ". You can match" : ""}</small></span><b>{crore(p.b!)}</b></li>;
  return <section className="rv-sale" aria-label="Players up for sale">
    <h2>Up for sale</h2><p className="hint">{queue.length} players in the order they will be called{rest.length ? `, and ${rest.length} more who can come back in the accelerated rounds` : ""}. Star the ones you want: you will hear a chime when they come up.</p>
    <div className="rv-tools"><input className="find" value={q} onChange={e => setQ(e.target.value)} placeholder="Find a player" aria-label="Find a player" /><div className="chips">{([["all", "All"], ...KINDS] as ["all" | Kind, string][]).map(([k, n]) => <button key={k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}>{n}</button>)}<button className={only ? "on" : ""} aria-pressed={only} onClick={() => setOnly(v => !v)}>Starred ({stars.size})</button></div></div>
    <div className="rv-list">{groups.map((g, i) => <div key={g.label + i}><h3>{setName(g.label)}<span>{g.ps.length}</span></h3><ul className="plist">{g.ps.map(row)}</ul></div>)}{extra.length > 0 && <div><h3>Only in the accelerated rounds<span>{rest.filter(keep).length}</span></h3><ul className="plist">{extra.map(row)}</ul></div>}{!groups.length && !extra.length && <p className="hint">No player matches.</p>}</div>
  </section>;
}
