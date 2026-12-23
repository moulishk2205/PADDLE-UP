"use client";
import type { Player } from "@/engine/types";
import { overMap, type XiPlan } from "@/engine/xi";
import { money } from "@/lib/format";
import { Fold, Plane } from "./bits";

const TONES = ["#0e4a35", "#c27c0e", "#5b4fa8", "#b23d3d", "#2f7f9a", "#6c7a2e"];
const initials = (n: string) => n.split(/\s+/).filter(Boolean).map(w => w[0]).join("").slice(0, 3).toUpperCase();
const signed = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`;

/** The team sheet: batting order, Impact Player, bowling plan by phase, and who sits out and why. */
export default function TeamSheet({ plan, price, title = "Playing eleven" }: { plan: XiPlan; price?: Map<string, { price?: number | null; how?: string; tag?: string }>; title?: string }) {
  const tag = (p: Player) => { const b = price?.get(p.id); return b ? (b.price == null ? b.tag ?? "Retained" : `${money(b.price)}${b.how === "rtm" ? " RTM" : ""}`) : null; };
  const tone = new Map(plan.bowling.map((r, i) => [r.p, TONES[i % TONES.length]]));
  const overs = overMap(plan.bowling); const full = plan.order.length >= 11;
  return <section className="sheet">
    <h2>{title}</h2>
    {full && <p className="sheet-sum">About <b>{signed(plan.runs.total)} runs</b> a match better than an average side: {signed(plan.runs.bat)} with the bat, {signed(plan.runs.bowl)} with the ball. {plan.overseas} overseas in the eleven.</p>}
    <ol className="bat-order">{plan.order.map(o => <li key={o.p.id} className={plan.impact?.out === o.p ? "out" : ""}>
      <b className="no">{o.pos}</b><span className="nm">{o.p.n}{o.keeper && <em className="wk">keeper</em>}{o.p.os ? <Plane c={o.p.c} /> : null}</span><i>{o.job}</i>{price && <b className="cost">{tag(o.p)}</b>}</li>)}</ol>
    {plan.impact && <div className="impact"><span className="impact-k">Impact Player</span><p><b>{plan.impact.p.n}</b>{plan.impact.p.os ? <em>{plan.impact.p.c}</em> : null} comes on for <b>{plan.impact.out.n}</b>. Batting first, {plan.impact.out.n.split(" ").slice(-1)[0]} bats and then makes way for an extra bowler. Bowling first, the swap goes the other way.</p></div>}
    {full && plan.bowling.length >= 5 && <Fold title="Who bowls when">
      <div className="over-map" role="img" aria-label="Bowler for each of the 20 overs">{overs.map((p, i) => <span key={i} className={i === 6 || i === 15 ? "gap" : ""} style={{ background: p ? tone.get(p) : "transparent" }} title={`Over ${i + 1}: ${p?.n ?? "?"}`}>{p ? initials(p.n) : ""}</span>)}</div>
      <div className="over-phase"><span>Powerplay, 1 to 6</span><span>Middle, 7 to 15</span><span>Death, 16 to 20</span></div>
      <table className="bowl-plan"><thead><tr><th>Bowler</th><th>Powerplay</th><th>Middle</th><th>Death</th></tr></thead><tbody>{plan.bowling.map(r => <tr key={r.p.id}><td><i style={{ background: tone.get(r.p) }} />{r.p.n}<small>{r.kind === "pace" ? "fast" : r.kind === "spin" ? "spin" : "part-time"}</small></td><td>{r.pp || ""}</td><td>{r.mid || ""}</td><td>{r.death || ""}</td></tr>)}</tbody></table>
      {plan.cover && <p className="sheet-note">Sixth bowler if one has an off day: {plan.cover.n}.</p>}
    </Fold>}
    {plan.subs.length > 0 && <Fold title="Substitutes"><p className="sheet-note">{[plan.impact?.p, ...plan.subs].filter(Boolean).map(p => p!.n).join(", ")}. Five are named at the toss and one of them can come on.</p></Fold>}
    {plan.bench.length > 0 && <Fold title="Left out"><ul className="benched">{plan.bench.map(b => <li key={b.p.id}><span>{b.p.n}{b.p.os ? <em>{b.p.c}</em> : null}</span><i>{b.why}</i><b>{b.cost < .05 ? "even" : `−${b.cost.toFixed(1)}`}</b></li>)}</ul><p className="sheet-note">The last column is the runs a match the side would lose by playing that player in the best swap.</p></Fold>}
    {plan.notes.length > 0 && <p className="sheet-warn">{plan.notes.join(". ")}.</p>}
  </section>;
}
