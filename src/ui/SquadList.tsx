"use client";
import type { SeasonData, TeamState } from "@/engine/types";
import { roster } from "@/engine/squad";
import { deal, money, roleName } from "@/lib/format";
import { Plane } from "./bits";

/** Every player in the squad, by role, with the price paid or how they joined. */
export default function SquadList({ d, t, mine }: { d: SeasonData; t: TeamState; mine: boolean }) {
  const groups = roster(d, t), all = groups.flatMap(g => g.list); const spent = all.reduce((a, x) => a + (x.via === "trade" ? 0 : x.price ?? 0), 0); const n = (v: string) => all.filter(x => x.via === v).length; const bought = all.filter(x => x.price != null && x.via !== "trade").length;
  const facts: [string, string][] = [["Bought", `${bought}`], ...(n("trade") ? [["Traded in", `${n("trade")}`] as [string, string]] : []), ...([["Retained", n("retained")], ["Traded before", n("traded")], ["Draft picks", n("draft")]] as [string, number][]).filter(x => x[1]).map(([k, v]) => [k, `${v}`] as [string, string]), ["Spent", money(spent)]];
  return <section className="full" aria-label="Full squad"><header><h2>{mine ? "Your full squad" : "Full squad"}</h2><dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></header>
    <div className="full-cols">{groups.map(g => <div key={g.role}><h3>{g.title}<span>{g.list.length}</span></h3><ul>{g.list.map(({ p, price, via, from }) => { const [a, b] = deal(price, via, from); return <li key={p.id}><div><b>{p.n}{p.os ? <Plane c={p.c} /> : null}</b>{(p.role === "AR" || p.role === "BOWL") && <small>{roleName(p)}</small>}</div><div className={price == null ? "kept" : ""}><strong>{a}</strong>{b && <small>{b}</small>}</div></li>; })}</ul></div>)}</div>
    <p className="full-key"><Plane /> Overseas player. Retained and traded players joined before the auction, so they have no auction price.</p></section>;
}
