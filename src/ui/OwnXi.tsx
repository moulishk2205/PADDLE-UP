"use client";
import { useEffect, useMemo, useState } from "react";
import type { Player, SeasonData, TeamState, XiPick } from "@/engine/types";
import { captainOf, leaderOf } from "@/engine/season";
import { roster } from "@/engine/squad";
import { ownXI, sortXI, type OwnXi as Own, type XiPlan } from "@/engine/xi";
import { deal, shortRole } from "@/lib/format";
import { store } from "@/net/game";
import { Plane } from "./bits";

const signed = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`;
/** Pick your own eleven from the squad, set the batting order, and choose an Impact Player and a captain. The draft stays in this browser until you put it to use. */
export default function OwnXi({ d, t, best, saveKey, onSave, busy, using, live, onUse }: { d: SeasonData; t: TeamState; best: XiPlan; saveKey: string; onSave: (x: Own) => void; busy: boolean; /** The eleven playing the season now, or null for the strongest. */ using: XiPick | null; live: boolean; onUse: (x: XiPick | null) => void }) {
  const groups = roster(d, t); const list = t.squad.map(b => b.id).join(); const here = useMemo(() => new Set(list.split(",")), [list]);
  const [ids, setIds] = useState<string[]>([]); const [sub, setSub] = useState<string | null>(null); const [cap, setCap] = useState<string | null>(null); const [say, setSay] = useState(""); const [read, setRead] = useState(false);
  useEffect(() => { try { const x = JSON.parse(store.get(saveKey) || "null"); if (x?.xi?.length) { const l = (x.xi as string[]).filter(i => here.has(i)).slice(0, 11); setIds(l); setSub(here.has(x.sub) && !l.includes(x.sub) ? x.sub : null); setCap(l.includes(x.cap) ? x.cap : null); } else { const now = using?.xi ?? best.order.map(o => o.p.id); setIds(now.filter(i => here.has(i))); setSub(using ? using.sub : best.impact?.p.id ?? null); setCap(using?.cap ?? null); } } catch { /* nothing saved */ } setRead(true); }, [saveKey, here]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (read) store.set(saveKey, JSON.stringify({ xi: ids, sub, cap })); }, [read, ids, sub, cap, saveKey]);
  const pl = (i: string) => d.players[i]; const xi = ids.map(pl); const mine = useMemo(() => ownXI(ids.map(i => d.players[i]), sub ? d.players[sub] : null, best.impact?.out, cap ? d.players[cap] : null), [d, ids, sub, best, cap]);
  const top = useMemo(() => ownXI(best.order.map(o => o.p), best.impact?.p ?? null), [best]); /* the strongest side, judged by the very same sum. The team sheet rounds its batting differently, so the number shown is the sheet's plus the gap. */
  const ready = !mine.problems.length; const stay = xi.filter(p => p !== mine.impact?.out); const lead = cap && stay.some(p => p.id === cap) ? cap : null; const auto = stay.length ? captainOf(d.season, stay) : null; const same = !!using && using.xi.join() === ids.join() && using.sub === sub && using.cap === lead; const gap = mine.runs.total - top.runs.total; const starters = mine.overseas;
  const tap = (p: Player) => {
    if (ids.includes(p.id)) { setIds(ids.filter(i => i !== p.id)); setSay(`${p.n} is out.`); return; }
    if (ids.length >= 11) { setSay("You already have eleven. Take somebody out first."); return; }
    if (p.os && starters >= 4) { setSay("Four overseas players is the limit. Take one out first."); return; }
    setIds([...ids, p.id]); if (sub === p.id) setSub(null); else if (sub && pl(sub).os && starters + p.os >= 4) { setSub(null); setSay(`${p.n} is in. Your Impact Player was overseas, and that is only allowed with three overseas starters.`); return; } setSay(`${p.n} is in, number ${ids.length + 1}.`);
  };
  const move = (i: number, by: number) => { const l = [...ids]; [l[i], l[i + by]] = [l[i + by], l[i]]; setIds(l); setSay(`${pl(ids[i]).n} bats at ${i + by + 1}.`); };
  const fill = () => { setIds(best.order.map(o => o.p.id)); setSub(best.impact?.p.id ?? null); setSay("Started from the strongest XI. Change whoever you like."); };
  const spare = t.squad.map(b => pl(b.id)).filter(p => !ids.includes(p.id)).sort((a, b) => b.r - a.r);
  return <div className="own">
    <div className="own-pick"><p className="own-help">Tap a player to take them out, then tap somebody else to bring them in. At most four overseas, and at least one wicketkeeper.</p><div className="own-tools"><button className="ghost" onClick={fill}>Start from the strongest XI</button><button className="ghost" onClick={() => { setIds([]); setSub(null); setCap(null); setSay("Cleared."); }} disabled={!ids.length}>Clear</button></div>
      <p className="own-bar" aria-hidden><b>{ids.length} of 11, {starters} of 4 overseas</b>{say && <span>{say}</span>}</p>
      {groups.map(g => <div key={g.role}><h3>{g.title}</h3><div className="own-chips">{g.list.map(({ p, price, via }) => { const at = ids.indexOf(p.id); return <button key={p.id} aria-pressed={at >= 0} onClick={() => tap(p)}><b>{p.n}{p.os ? <Plane c={p.c} /> : null}</b><small>{deal(price, via)[0]}</small></button>; })}</div></div>)}</div>
    <div className="own-side"><header><h3>Your XI</h3><span>{ids.length} of 11, {starters} of 4 overseas</span></header><p className="own-say" role="status">{say}</p>
      <ol>{Array.from({ length: 11 }, (_, i) => { const p = xi[i]; return p ? <li key={p.id}><i>{i + 1}</i><span><b>{p.n}{p.os ? <Plane c={p.c} /> : null}</b><small>{mine.order[i].keeper ? "Keeper" : shortRole(p) === "Bat" ? "Batter" : shortRole(p) === "Keep" ? "Batter (can keep)" : shortRole(p) === "All-r" ? "All-rounder" : shortRole(p)}{mine.impact?.out === p ? ", swapped out" : ""}</small></span><button onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${p.n} up the order`}>↑</button><button onClick={() => move(i, 1)} disabled={i === ids.length - 1} aria-label={`Move ${p.n} down the order`}>↓</button><button onClick={() => tap(p)} aria-label={`Take ${p.n} out`}>×</button></li> : <li key={`e${i}`} className="empty"><i>{i + 1}</i><span>Empty</span></li>; })}</ol>
      <div className="own-tools"><button className="ghost" disabled={ids.length < 2} onClick={() => { setIds(sortXI(xi).map(p => p.id)); setSay("Batting order sorted by what suits each player."); }}>Sort the batting order</button></div>
      <label className="own-sub">Impact Player<select value={sub ?? ""} onChange={e => setSub(e.target.value || null)} disabled={ids.length < 11}><option value="">{ids.length < 11 ? "Pick eleven first" : "None"}</option>{ids.length === 11 && spare.map(p => <option key={p.id} value={p.id} disabled={!!p.os && starters >= 4}>{p.n}, {shortRole(p).toLowerCase()}{p.os ? ", overseas" : ""}</option>)}</select></label>
      {mine.impact && <p className="own-note">{mine.impact.p.n} comes on for {mine.impact.out.n} {mine.impact.first === "bat" ? "after you bat" : "after you bowl"}.</p>}
      <label className="own-sub">Captain<select value={lead ?? ""} onChange={e => setCap(e.target.value || null)} disabled={ids.length < 11}><option value="">{auto && ids.length === 11 ? `Best leader: ${auto.n}` : "Pick eleven first"}</option>{ids.length === 11 && [...xi].sort((a, b) => leaderOf(b) - leaderOf(a)).map(p => <option key={p.id} value={p.id}>{p.n}, reads the game {leaderOf(p)} out of 5</option>)}</select></label>
      {ready ? <div className="own-mark"><p><b>{signed(best.runs.total + gap)} runs</b> a match against an average side. The strongest XI makes {signed(best.runs.total)}.</p><p>{!!mine.impact !== !!top.impact ? "Choose an Impact Player too, and the two can be compared fairly." : Math.abs(gap) < .05 ? "Yours is every bit as strong." : gap > 0 ? `Yours is ${gap.toFixed(1)} better. You out-picked the computer.` : `Yours is ${(-gap).toFixed(1)} short of it.`}</p>{mine.notes.length > 0 && <p className="sheet-warn">{mine.notes.join(". ")}.</p>}</div> : <p className="own-need">{mine.problems.join(". ")}.</p>}
      <button className="cta" disabled={!ready || same} onClick={() => { onUse({ xi: ids, sub, cap: lead }); setSay(live ? "In. The season has been simulated again with your XI." : "In. Your XI will play the season."); }}>{same ? "This XI is playing" : live ? "Use this XI and simulate again" : "Use this XI in the season"}</button>
      <div className="own-tools own-more">{using && <button className="ghost" onClick={() => { onUse(null); setSay("The strongest XI is playing again."); }}>Go back to the strongest XI</button>}<button className="ghost" disabled={!ready || busy} onClick={() => onSave(mine)}>{busy ? "Drawing picture" : "Save as a picture"}</button></div></div></div>;
}
