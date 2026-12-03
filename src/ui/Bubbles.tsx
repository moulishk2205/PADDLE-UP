"use client";
import { useEffect, useRef, useState } from "react";
import type { Code, GameState } from "@/engine/types";
import type { Table } from "@/net/game";
import { teamOf } from "@/engine/room";
import type { HallT } from "./HallView";
import { teamVars, useFrame } from "./bits";
import { buyLine, jumpLine, outLine, warOf } from "./moment";
interface B { id: string; team: Code; text: string; big?: boolean; until: number }
/** Speech over the tables in the hall: friends' chat and reactions, and the odd remark from a bot table. */
export default function Bubbles({ table, s, hall }: { table: Table; s: GameState; hall: HallT | null }) {
  const [list, set] = useState<B[]>([]); const seen = useRef(new Set<string>()); const first = useRef(true); const lately = useRef(new Map<string, number>()); const prevWar = useRef<{ lot: string; a: Code; b: Code } | null>(null);
  const r = table.room; const chatN = r?.chat.at(-1)?.seq ?? 0, reactN = r?.reacts.at(-1)?.seq ?? 0, evN = s.evId;
  useEffect(() => {
    const add: B[] = []; const now = performance.now(); const put = (id: string, team: Code | null, text: string, ms: number, big?: boolean) => { if (!team || team === table.me || seen.current.has(id)) return; seen.current.add(id); if (!first.current && !(now - (lately.current.get(text) ?? -1e9) < 25000 && !id.startsWith("c") && !id.startsWith("r"))) { lately.current.set(text, now); add.push({ id, team, text, big, until: now + ms }); } };
    if (r) { for (const c of r.chat.slice(-6)) put("c" + c.seq, teamOf(r, c.pid), c.text.length > 64 ? c.text.slice(0, 62) + "…" : c.text, 4200); for (const x of r.reacts.slice(-6)) put("r" + x.seq, teamOf(r, x.pid), x.e, 2400, true); }
    const bot = (c: Code) => s.cfg.seats[c]?.kind !== "human"; const l = s.lot;
    for (const e of s.ev.slice(-8)) { if (!e.team || s.t - e.t > 1500 || !bot(e.team)) continue; if (e.k === "bid" && e.jump && !l?.rush && (e.amt ?? 0) >= 150) put("j" + e.id, e.team, jumpLine(e.team, e.pid + String(e.amt)), 1900); if (e.k === "sold" && (e.amt ?? 0) >= 900) put("s" + e.id, e.team, buyLine(e.team, e.pid!), 2800); }
    const w = warOf(l); const pw = prevWar.current; if (pw && s.phase === "result" && s.last?.id === pw.lot && s.last.res.s === "sold") { const loser = s.last.res.team === pw.a ? pw.b : s.last.res.team === pw.b ? pw.a : null; if (loser && bot(loser)) put("o" + pw.lot, loser, outLine(loser, pw.lot), 2600); prevWar.current = null; } if (w && l) prevWar.current = { lot: l.id, a: w.a, b: w.b };
    first.current = false; if (add.length) set(o => [...o.filter(b => b.until > now && !add.some(a => a.team === b.team)), ...add].slice(-5));
  }, [chatN, reactN, evN]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!list.length) return; const t = Math.max(50, Math.min(...list.map(b => b.until)) - performance.now()); const h = setTimeout(() => set(o => o.filter(b => b.until > performance.now() + 20)), t); return () => clearTimeout(h); }, [list]);
  const ref = useFrame(el => { for (const n of Array.from(el.children) as HTMLElement[]) { const p = hall?.seatAt(n.dataset.team as Code); if (!p) { n.style.visibility = "hidden"; continue; } const half = n.offsetWidth / 2 + 8; const x = Math.min(p.maxX - half, Math.max(p.minX + half, p.x)); n.style.visibility = "visible"; n.style.transform = `translate(${x}px, ${Math.max(p.minY + n.offsetHeight + 10, p.y)}px) translate(-50%, -100%)`; } }, list.length > 0);
  return <div className="bubbles" aria-hidden ref={ref as React.RefObject<HTMLDivElement>}>{list.map(b => <div key={b.id} data-team={b.team} className={b.big ? "big" : ""} style={teamVars(b.team)}><span>{b.big ? b.text : <><b>{b.team}</b> {b.text}</>}</span></div>)}</div>;
}
