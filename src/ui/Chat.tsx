"use client";
import { useEffect, useRef, useState } from "react";
import type { Table } from "@/net/game";
import type { ChatLine } from "@/engine/room";
import { sound } from "@/audio/sound";
import { teamVars } from "./bits";

const QUICK = ["👏", "😱", "🔥", "😂", "🫡"];
const nameOf = (table: Table, pid: string) => table.room?.members.find(m => m.pid === pid)?.name ?? "a friend";
/** The room chat. A nudge shows as a line of its own. */
export default function Chat({ table, compact }: { table: Table; compact?: boolean }) {
  const [x, set] = useState(""); const r = table.room!; const list = useRef<HTMLUListElement>(null);
  const send = (e: React.FormEvent) => { e.preventDefault(); const text = x.trim(); if (!text) return; table.act({ k: "chat", text }); set(""); };
  useEffect(() => { const el = list.current; if (el) el.scrollTop = el.scrollHeight; }, [r.chat.length]);
  const line = (c: ChatLine) => c.to ? <li key={c.seq} className="nudge-line" style={teamVars(c.team)}><span>{c.pid === table.pid ? "You" : c.name} asked {c.to === table.pid ? "you" : nameOf(table, c.to)} to come into the hall.</span></li>
    : <li key={c.seq} style={teamVars(c.team)}><b>{c.team ?? c.name}</b><span>{c.text}</span><em>{c.team ? c.name : ""}</em></li>;
  return <div className={`chat${compact ? " compact" : ""}`}><ul ref={list}>{r.chat.map(line)}{!r.chat.length && <li className="hint">Say hello to the room.</li>}</ul>{!compact && <div className="quick">{QUICK.map(e => <button key={e} onClick={() => table.act({ k: "react", e })} aria-label={`React ${e}`}>{e}</button>)}</div>}<form onSubmit={send}><input value={x} maxLength={160} onChange={e => set(e.target.value)} placeholder="Message the room" aria-label="Message the room" /><button className="ghost">Send</button></form></div>;
}
/** Chat lines that arrived after `since`, not counting your own. */
export const unread = (table: Table, since: number) => (table.room?.chat ?? []).filter(c => c.seq > since && c.pid !== table.pid).length;
/** A friend asking you to hurry up: a toast and a knock. */
export function NudgeToast({ table }: { table: Table }) {
  const r = table.room; const last = r?.chat.filter(c => c.to === table.pid).at(-1); const [shown, setShown] = useState(0); const [open, setOpen] = useState<ChatLine | null>(null); const first = useRef(true);
  useEffect(() => { if (!last) { first.current = false; return; } if (first.current) { first.current = false; setShown(last.seq); return; } if (last.seq <= shown) return; setShown(last.seq); setOpen(last); sound.unlock(); sound.paddle(false); sound.tick(2); try { navigator.vibrate?.([60, 40, 60]); } catch { /* no buzz */ } const h = setTimeout(() => setOpen(null), 6000); return () => clearTimeout(h); }, [last?.seq]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null; return <div className="nudge-toast" role="alert" style={teamVars(open.team)} onClick={() => setOpen(null)}><b>{open.name}</b> is waiting in the auction hall. Come on in.</div>;
}
