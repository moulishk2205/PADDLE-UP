"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { BotLevel, Code, Format, Pace } from "@/engine/types";
import { SEASONS } from "@/generated/seasons";
import { TEAM_ORDER } from "@/engine/engine";
import { PERSONAS } from "@/engine/bots";
import { TEAMS } from "@/lib/teams";
import { money, seasonDate } from "@/lib/format";
import { lookVars } from "@/lib/looks";
import { createRoom, loadSolo, myName, store } from "@/net/game";
import { loadSeason } from "@/net/data";
import { sound } from "@/audio/sound";
import HallView, { type HallT } from "./HallView";
import { Paddle, Pick, Sheet, teamVars, useWide } from "./bits";
import HowTo from "./HowTo";

export const FORMATS: { v: Format; t: string; d: string }[] = [{ v: "blitz", t: "Blitz", d: "15 to 40 min" }, { v: "highlights", t: "Highlights", d: "20 to 60 min" }, { v: "full", t: "Full day", d: "an hour or more" }];
export const PACES: { v: Pace; t: string; d: string }[] = [{ v: "quick", t: "Quick", d: "5 sec a bid" }, { v: "brisk", t: "Brisk", d: "7 sec a bid" }, { v: "real", t: "Like TV", d: "11 sec a bid" }];
export const BOTS: { v: BotLevel; t: string; d: string }[] = [{ v: "easy", t: "Relaxed", d: "leaves bargains" }, { v: "sharp", t: "Sharp", d: "plans its purse" }, { v: "shark", t: "Ruthless", d: "fights for stars" }];
const YEARS = Object.keys(SEASONS).map(Number);
const EALL: Code[] = TEAM_ORDER;

export default function Home() {
  const go = useRouter(); const [year, setYear] = useState(2027); const [team, setTeam] = useState<Code>("CSK"); const [format, setFormat] = useState<Format>("highlights"); const [pace, setPace] = useState<Pace>("brisk"); const [bots, setBots] = useState<BotLevel>("sharp"); const [join, setJoin] = useState(""); const [name, setName] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [saved, setSaved] = useState<string | null>(null); const [how, setHow] = useState(false); const hall = useRef<HallT | null>(null); const wide = useWide(1000); const s = SEASONS[year]; const codes = useMemo(() => EALL.filter(c => s.teams[c]), [s]); const t = s.teams[team];
  useEffect(() => { let y0 = 2027; try { const p = JSON.parse(store.get("paddle-up:prefs") || "{}"); if (p.year && SEASONS[p.year]) { setYear(p.year); y0 = p.year; } if (p.team) setTeam(p.team); if (p.format) setFormat(p.format); if (p.pace) setPace(p.pace); if (p.bots) setBots(p.bots); } catch { /* first visit */ } setRoom3d(y0); setName(myName.get()); const sv = loadSolo(); if (sv) setSaved(`${sv.cfg.season} with ${sv.me}`); }, []);
  useEffect(() => { if (!s.teams[team]) setTeam("CSK"); if (s.open) loadSeason(year).catch(() => {}); }, [year, s, team]);
  const paint = (h: HallT | null) => { if (!h) return; h.setWall({ kind: "title", top: s.open ? `${s.venue}, ${seasonDate(s.dates)}` : "Squads are in. The player list is not.", big: `IPL ${year}`, sub: s.open ? `${s.pool} players for ${codes.length} teams` : "Preview only until the shortlist is published" }); h.setBoard({ season: year, rows: codes.map(c => ({ c, purse: s.teams[c]!.purse, start: s.teams[c]!.purse, n: s.teams[c]!.squad })), top: [], bids: [], call: 0, base: "", cap: "", last: "", matches: "", desk: null }); h.leader(team); };
  const [room3d, setRoom3d] = useState(0); useEffect(() => { const h = setTimeout(() => setRoom3d(year), 350); return () => clearTimeout(h); }, [year]); // a new room is heavy to build, so wait until the choice settles
  useEffect(() => paint(hall.current)); // keep the hall in step with the choices
  const prefs = () => store.set("paddle-up:prefs", JSON.stringify({ year, team, format, pace, bots }));
  const solo = () => { prefs(); sound.unlock(); go.push(`/play?y=${year}&t=${team}&f=${format}&p=${pace}&b=${bots}`); };
  const room = async () => { const n = name.trim() || "Host"; myName.set(n); prefs(); sound.unlock(); setBusy(true); setErr(""); try { const code = await createRoom(n, { season: year, format, pace, bots }); go.push(`/room/${code}?t=${team}`); } catch (e) { setBusy(false); setErr((e as Error).message === "rooms-off" ? "Rooms are not switched on for this site yet. You can still play against bots." : "The room could not be created. Check your connection and try again."); } };
  const enter = () => { const c = join.trim().toUpperCase(); if (!/^[A-HJ-KM-NP-Z2-9]{5}$/.test(c)) { setErr("A room code has five letters or numbers."); return; } if (name.trim()) myName.set(name.trim()); sound.unlock(); go.push(`/room/${c}${name.trim() ? "?in=1" : ""}`); };
  return <main className="home" style={lookVars(year)}>
    {room3d > 0 && <HallView codes={EALL} me={null} orbit season={room3d} className="home-hall" onReady={h => { hall.current = h; paint(h); }} insets={wide ? { l: 620, r: 0, t: 0, b: 0 } : { l: 0, r: 0, t: 0, b: 0 }} />}
    <div className="home-panel">
      <header className="brand"><h1>Paddle Up</h1><p>Take a seat at an IPL table, raise your paddle, and build the squad you always said you could.</p><button className="linkish" onClick={() => setHow(true)}>How to play</button></header>
      {saved && <button className="resume" onClick={() => { sound.unlock(); go.push("/play?resume=1"); }}><b>Carry on your {saved} auction</b><span>Saved on this device</span></button>}
      <section aria-labelledby="h-season"><h2 id="h-season">Which auction?</h2><div className="years" role="radiogroup" aria-label="Season">{YEARS.map(y => <button key={y} role="radio" aria-checked={y === year} className={`${y === year ? "on" : ""}${SEASONS[y].open ? "" : " locked"}`} onClick={() => setYear(y)}>{y}</button>)}</div>
        <p className="hint">{s.open ? <>{seasonDate(s.dates)} in {s.venue}. A {s.type} auction with {s.pool} players. {s.top ? <>In real life the top buy was {s.top.n}, {money(s.top.p)} to {s.top.t}.</> : <>This is the official list. The real prices are not in the game yet, so you set your own.</>}</> : <>Set for {seasonDate(s.dates)} in {s.venue}. The IPL has not published the player list yet, so you can look at the squads but not bid.</>}</p></section>
      <section aria-labelledby="h-team"><h2 id="h-team">Whose table?</h2><div className="teams" role="radiogroup" aria-label="Team">{codes.map(c => <button key={c} role="radio" aria-checked={c === team} className={c === team ? "on" : ""} onClick={() => setTeam(c)} style={teamVars(c)}><Paddle code={c} size="m" /><span>{money(s.teams[c]!.purse).replace("₹", "₹ ")}</span></button>)}</div>
        {t && <div className="teamcard" style={teamVars(team)}><h3>{TEAMS[team].name}</h3><dl><div><dt>Kept</dt><dd>{t.squad}</dd></div><div><dt>Places open</dt><dd>{25 - t.squad}</dd></div><div><dt>Overseas open</dt><dd>{8 - t.overseas}</dd></div>{t.rtm != null && <div><dt>Right to Match</dt><dd>{t.rtm}</dd></div>}</dl><p>{t.stars.length ? `${t.stars.join(", ")}${t.squad > t.stars.length ? ` and ${t.squad - t.stars.length} more` : ""} already on the books.` : "Starting from scratch."} As a bot: {PERSONAS[team].line.charAt(0).toLowerCase() + PERSONAS[team].line.slice(1)}.</p></div>}</section>
      {s.open && <details className="opts"><summary><span>{`${FORMATS.find(x => x.v === format)!.t}, ${pace === "real" ? "TV" : pace} pace, ${BOTS.find(x => x.v === bots)!.t.toLowerCase()} bots`}</span><b>Change</b></summary><Pick label="Length" value={format} options={FORMATS} onChange={setFormat} /><Pick label="Pace" value={pace} options={PACES} onChange={setPace} /><Pick label="Bots" value={bots} options={BOTS} onChange={setBots} /></details>}
      {s.open && <div className="start-go"><button className="cta" style={teamVars(team)} onClick={solo}>Play against bots as {team}</button></div>}
      <section className="start">{s.open ? <div className="rooms"><label>Your name<input value={name} maxLength={18} onChange={e => setName(e.target.value)} placeholder="What friends call you" autoComplete="nickname" /></label><button className="ghost" disabled={busy} onClick={room}>{busy ? "Creating room" : "Create a room for friends"}</button></div> : <p className="notice">Bidding opens when the official player list is added. Pick another season to play now.</p>}
        <form className="join" onSubmit={e => { e.preventDefault(); enter(); }}><label>Have a room code?<input value={join} onChange={e => setJoin(e.target.value.toUpperCase().slice(0, 5))} placeholder="ABCDE" autoCapitalize="characters" autoComplete="off" spellCheck={false} /></label><button className="ghost">Join room</button></form>
        {err && <p className="err" role="alert">{err}</p>}</section>
      <Sheet open={how} onClose={() => setHow(false)} title="How to play"><HowTo /></Sheet>
      <footer className="foot">A fan-made game. Not connected to the IPL, the BCCI or any franchise. Team names and logos belong to their owners. Pools, purses and reserve prices come from published IPL lists. Final prices come from Wikipedia. Player ratings are our own opinion. Version 1.2.</footer>
    </div>
  </main>;
}
