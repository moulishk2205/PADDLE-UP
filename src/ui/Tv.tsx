"use client";
import type { CSSProperties } from "react";
import { SHOW } from "@/audio/synth";
import { useEffect, useMemo, useState } from "react";
import type { Bid, Code, GameState, Player, SeasonData } from "@/engine/types";
import { gaps, kindOf, maxBid, type Kind } from "@/engine/bots";
import { moodOf, styleName } from "@/engine/brain";
import { TEAMS } from "@/lib/teams";
import { crore, money, setName, shortRole } from "@/lib/format";
import { Flag, Paddle, teamVars } from "./bits";
/** The graphics a TV broadcast puts over the auction. They only read the game and never change it. */

const ROLES: [Kind, string][] = [["BAT", "Batters"], ["WK", "Keepers"], ["AR", "All-rounders"], ["P", "Fast bowlers"], ["S", "Spinners"]];
type Sale = { id: string; p: Player; c: Code; price: number; bids: number };
/** Every player sold in the room, oldest first. Players handed out after the last round are left out because nobody bid for them. */
export const sales = (s: GameState, d: SeasonData): Sale[] => Object.entries(s.results).filter(([, r]) => r.s === "sold" && r.how !== "desk" && r.team && r.price).map(([id, r]) => ({ id, p: d.players[id], c: r.team!, price: r.price!, bids: r.bids }));
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/* ---------- strip along the bottom ---------- */
interface Page { label: string; items: { key: string; c?: Code; t: string; v?: string }[] }
function pages(s: GameState, d: SeasonData): Page[] {
  const sold = sales(s, d), out: Page[] = []; if (sold.length) out.push({ label: "Latest sales", items: sold.slice(-6).reverse().map(x => ({ key: x.id, c: x.c, t: x.p.n, v: crore(x.price) })) });
  if (sold.length > 5) out.push({ label: "Top buys", items: [...sold].sort((a, b) => b.price - a.price).slice(0, 5).map(x => ({ key: x.id, c: x.c, t: x.p.n, v: crore(x.price) })) });
  const up = s.queue.slice(s.qi, s.qi + 6); if (up.length) out.push({ label: "Coming up", items: up.map(x => ({ key: x.id, t: d.players[x.id].n, v: shortRole(d.players[x.id]) })) });
  if (!out.length) out.push({ label: "Most money left", items: [...s.codes].sort((a, b) => s.teams[b]!.purse - s.teams[a]!.purse).slice(0, 6).map(c => ({ key: c, c, t: c, v: crore(s.teams[c]!.purse) })) });
  return out;
}
export function Ticker({ s, d }: { s: GameState; d: SeasonData }) {
  const n = Object.keys(s.results).length; const list = useMemo(() => pages(s, d), [s, d, n, s.qi]); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, set] = useState(0); useEffect(() => { set(0); const h = setInterval(() => set(x => x + 1), 6000); return () => clearInterval(h); }, [n]); const p = list[i % list.length];
  return <aside className="ticker" aria-label={p.label}><b>{p.label}</b><ul key={p.label + n}>{p.items.map(x => <li key={x.key}>{x.c && <Paddle code={x.c} size="s" />}<span>{x.t}</span>{x.v && <em>{x.v}</em>}</li>)}</ul></aside>;
}

/* ---------- big sale: a wipe that hides the camera cut, then a name strap ---------- */
export function Wipe({ s, d, me, on }: { s: GameState; d: SeasonData; me: Code | null; on: boolean }) {
  const l = s.phase === "result" ? s.last : null; const r = l?.res; if (!l || !r || r.s !== "sold" || !r.team || !r.price || s.speed > 4 || s.lot?.rush || !(r.price >= 1000 || (r.team === me && r.price >= 500))) return null;
  return <div className={`wipe${on ? "" : " still"}`} style={{ ...teamVars(r.team), "--strap": `${on ? SHOW.strap : SHOW.still}ms`, "--logo": `${SHOW.logo}ms` } as CSSProperties} key={l.id} aria-hidden>{on && <div className="wipe-bars"><i /><i /><i /><Paddle code={r.team} size="xl" /></div>}<div className="strap"><Paddle code={r.team} size="m" /><p><b>{d.players[l.id].n}</b><span>{r.team === me ? "joins your squad" : `joins ${TEAMS[r.team].name}`}</span></p><strong>{money(r.price)}</strong></div></div>;
}

/* ---------- how the price climbed ---------- */
const path = (v: number[], w: number, h: number, hi: number, x0 = 0, y0 = 0) => v.map((a, i) => `${i ? "H" : "M"}${(x0 + (v.length > 1 ? i / (v.length - 1) : 1) * w).toFixed(1)}${i ? "V" : " "}${(y0 + h - a / hi * h).toFixed(1)}`).join("");
/** A quiet stair behind the price while the bidding runs. */
export function Spark({ bids }: { bids: Bid[] }) { if (bids.length < 4) return null; const v = bids.map(b => b.amt), hi = v[v.length - 1] * 1.04; return <svg className="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden><path d={path(v, 100, 40, hi) + "V40H0Z"} /></svg>; }
/** Bids so far as pips: once, twice, gone. */
export function Pips({ n }: { n: number }) { return <i className="pips" aria-hidden>{[1, 2, 3].map(k => <u key={k} className={k <= n ? "on" : ""} />)}</i>; }
export function BidChart({ bids, end, team, real }: { bids: Bid[]; end: number; team: Code; real: number | null }) {
  const W = 300, H = 92, L = 4, R = 8, T = 14, B = 6; const pts = bids.map(b => ({ c: b.team, a: b.amt })); const last = pts[pts.length - 1]; if (!last || last.a !== end || last.c !== team) pts.push({ c: team, a: end }); if (pts.length < 2) return null;
  const hi = Math.max(end, real ?? 0) * 1.05, w = W - L - R, h = H - T - B; const X = (i: number) => L + i / (pts.length - 1) * w, Y = (a: number) => T + h - a / hi * h; const ry = real ? Y(real) : 0; const few = pts.length <= 34; const left = !!real && Math.abs(Y(pts[Math.floor(pts.length * .2)].a) - ry) > 16;
  return <svg className="bidchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${pts.length} bids, from ${money(pts[0].a)} to ${money(end)}${real ? `. The real price was ${money(real)}` : ""}`}>
    <path className="bc-fill" d={path(pts.map(p => p.a), w, h, hi, L, T) + `V${T + h}H${L}Z`} /><path className="bc-line" d={path(pts.map(p => p.a), w, h, hi, L, T)} />
    {real ? <><line className="bc-real" x1={L} x2={W - R} y1={ry} y2={ry} /><text className="bc-t" x={left ? L : W - R} y={ry - 5 < 10 ? ry + 12 : ry - 5} textAnchor={left ? "start" : "end"}>Real price {crore(real)}</text></> : null}
    {pts.map((p, i) => few || i === pts.length - 1 ? <circle key={i} cx={X(i)} cy={Y(p.a)} r={i === pts.length - 1 ? 5.5 : 3.6} fill={TEAMS[p.c].main}><title>{`${p.c} ${money(p.a)}`}</title></circle> : null)}</svg>;
}

/* ---------- card shown before each set ---------- */
export function Slate({ s, d }: { s: GameState; d: SeasonData }) {
  const q = s.queue.filter((x, i) => i >= s.qi && x.set === s.queue[s.qi]?.set); const show = q.slice(0, 10); const prev = s.queue[s.qi - 1]; const done = prev ? s.queue.slice(0, s.qi).filter(x => x.set === prev.set) : []; const sold = done.map(x => ({ id: x.id, r: s.results[x.id] })).filter(x => x.r?.s === "sold" && x.r.price); const top = [...sold].sort((a, b) => b.r.price! - a.r.price!)[0];
  return <div className="slate"><header><h2>{setName(s.setLabel)}</h2><p>{q.length} {q.length === 1 ? "player" : "players"}{q.length > 10 ? `, starting with these` : ""}</p></header><ul>{show.map(x => { const p = d.players[x.id]; return <li key={x.id}><Flag c={p.c} /><span>{p.n}</span><em>{crore(p.b!)}</em></li>; })}</ul>{top && <p className="slate-last">Last set: {sold.length} of {done.length} sold for {money(sum(sold.map(x => x.r.price!)))}. Top buy {d.players[top.id].n}, {top.r.team} at {money(top.r.price!)}.</p>}</div>;
}

/* ---------- what the bot tables are planning ---------- */
/** Each bot table's plan for the day and what it seems to be after now. Everyone sees the same thing, like the gossip in a real auction room. */
function Plans({ s, d, me }: { s: GameState; d: SeasonData; me: Code | null }) {
  const n = Object.keys(s.results).length; const rows = useMemo(() => s.codes.filter(c => c !== me && s.cfg.seats[c]?.kind !== "human").map(c => ({ c, plan: styleName(s.mind!.plan[c]!.style), now: moodOf(d, s, c) })), [s, d, me, n, s.qi]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows.length) return null;
  return <section><h3>What the bots are planning</h3><ul className="mk-plans">{rows.map(x => <li key={x.c}><Paddle code={x.c} size="s" /><span>{x.now}<small>{x.plan}</small></span></li>)}</ul></section>;
}

/* ---------- market page ---------- */
export function Market({ s, d, me }: { s: GameState; d: SeasonData; me: Code | null }) {
  const n = Object.keys(s.results).length; const m = useMemo(() => {
    const sold = sales(s, d); const up = s.queue.slice(s.qi); const spent = sum(sold.map(x => x.price)); const both = sold.filter(x => x.p.rp != null); const real = sum(both.map(x => x.p.rp!));
    const need = ROLES.map(([k, name]) => { const left = up.filter(x => kindOf(d.players[x.id]) === k).length; const short = s.codes.filter(c => { const t = s.teams[c]!; return t.squad.length < d.maxSquad && maxBid(d, t) >= 30 && gaps(d, t)[k] > 0; }); return { k, name, left, short }; });
    const avg = ROLES.map(([k, name]) => { const l = sold.filter(x => kindOf(x.p) === k); return { k, name, n: l.length, a: l.length ? sum(l.map(x => x.price)) / l.length : 0 }; });
    const teams = s.codes.map(c => ({ c, v: sum(sold.filter(x => x.c === c).map(x => x.price)), n: sold.filter(x => x.c === c).length })).sort((a, b) => b.v - a.v);
    return { sold, spent, need, avg, teams, left: sum(s.codes.map(c => s.teams[c]!.purse)), diff: both.length >= 4 && real ? sum(both.map(x => x.price)) / real - 1 : null, top: [...sold].sort((a, b) => b.price - a.price).slice(0, 5) };
  }, [s, d, n, s.qi]); // eslint-disable-line react-hooks/exhaustive-deps
  const most = Math.max(1, ...m.need.flatMap(x => [x.left, x.short.length])), hiA = Math.max(1, ...m.avg.map(x => x.a)), hiT = Math.max(1, ...m.teams.map(x => x.v));
  return <div className="market"><p className="mk-top">{m.sold.length ? <><b>{money(m.spent)}</b> spent on {m.sold.length} {m.sold.length === 1 ? "player" : "players"}. {money(m.left)} still in the room.</> : <><b>{money(m.left)}</b> in the room and nobody sold yet.</>}{m.diff != null && <> Prices are <b>{Math.abs(m.diff) < .02 ? "about the same as" : `${Math.round(Math.abs(m.diff) * 100)}% ${m.diff > 0 ? "above" : "below"}`}</b> the real auction.</>}</p>
    {s.mind && <Plans s={s} d={d} me={me} />}
    <section><h3>Who is needed, who is left</h3><p className="mk-key"><i className="k1" />Players to come<i className="k2" />Teams short</p>{m.need.map(x => <div className="mk-need" key={x.k} title={x.short.length ? `Short: ${x.short.join(", ")}` : "No team is short"}><span>{x.name}{me && x.short.includes(me) ? <em>you too</em> : null}</span><div><i><u className="k1" style={{ width: `${x.left / most * 100}%` }} /></i><b>{x.left}</b><i><u className="k2" style={{ width: `${x.short.length / most * 100}%` }} /></i><b>{x.short.length}</b></div>{x.short.length > x.left && x.left < 6 ? <strong>Scarce</strong> : <strong />}</div>)}</section>
    {m.sold.length > 0 && <><section><h3>Average price, cr</h3>{m.avg.filter(x => x.n).map(x => <div className="mk-bar" key={x.k} title={`${x.n} sold`}><span>{x.name}</span><i><u style={{ width: `${x.a / hiA * 100}%` }} /></i><b>{crore(x.a)}</b></div>)}</section>
      <section><h3>Biggest buys</h3><ol className="mk-top5">{m.top.map(x => <li key={x.id}><Paddle code={x.c} size="s" /><span>{x.p.n}{x.p.rp != null ? <small>Real {crore(x.p.rp)}</small> : !d.upcoming && <small>Unsold in real life</small>}</span><b>{crore(x.price)}</b></li>)}</ol></section>
      <section><h3>Spent today, cr</h3>{m.teams.map(x => <div className="mk-bar team" key={x.c} style={teamVars(x.c)} title={`${x.n} bought`}><Paddle code={x.c} size="s" /><i><u style={{ width: `${x.v / hiT * 100}%` }} /></i><b>{crore(x.v)}</b></div>)}</section></>}</div>;
}
