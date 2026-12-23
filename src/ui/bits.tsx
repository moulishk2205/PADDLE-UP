"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { Code, Player } from "@/engine/types";
import type { Table } from "@/net/game";
import { TEAMS, logo } from "@/lib/teams";
import { COLOURS, COUNTRY, PLANE } from "@/lib/format";

export const teamVars = (c: Code | null | undefined): CSSProperties => c ? ({ "--team": TEAMS[c].main, "--team-ink": TEAMS[c].ink, "--team-2": TEAMS[c].second, "--team-lift": TEAMS[c].lift } as CSSProperties) : {};
/** The auction paddle is the team badge everywhere in the game. */
export function Paddle({ code, size = "m", dim }: { code: Code; size?: "s" | "m" | "l" | "xl"; dim?: boolean }) { return <span className={`pad pad-${size}${dim ? " pad-dim" : ""}`} style={teamVars(code)} role="img" aria-label={TEAMS[code].name}><img src={logo(code)} alt="" draggable={false} /></span>; }
export function Flag({ c }: { c: string }) { const k = COLOURS[c]; return <span className="flag" style={k ? { background: `linear-gradient(180deg, ${k[0]} 0 33%, ${k[1]} 33% 67%, ${k[2]} 67%)` } : undefined} aria-hidden />; }
/** The aeroplane beside every overseas player. */
export function Plane({ c }: { c?: string }) { const t = `Overseas${c && COUNTRY[c] && c !== "INT" ? `, ${COUNTRY[c]}` : ""}`; return <svg className="plane" viewBox="0 0 24 24" role="img" aria-label={t}><title>{t}</title><path d={PLANE} /></svg>; }
export function useTable(t: Table | null) { useSyncExternalStore(t ? t.subscribe : () => () => {}, () => t ? t.version : 0, () => 0); }
/** Writes an animated value straight to the element so React does not re-render every frame. */
export function useFrame(fn: (el: HTMLElement) => void, live = true) { const ref = useRef<HTMLElement | null>(null); const f = useRef(fn); f.current = fn; useEffect(() => { if (!live) return; let id = 0; const go = () => { if (ref.current) f.current(ref.current); id = requestAnimationFrame(go); }; go(); return () => cancelAnimationFrame(id); }, [live]); return ref; }
export function Pick<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: { v: T; t: string; d?: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return <fieldset className="pick" disabled={disabled}><legend>{label}</legend><div className="pick-row" role="radiogroup" aria-label={label}>{options.map(o => <button key={o.v} type="button" role="radio" aria-checked={o.v === value} className={o.v === value ? "on" : ""} onClick={() => onChange(o.v)}><span>{o.t}</span>{o.d && <small>{o.d}</small>}</button>)}</div></fieldset>;
}
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [open, onClose]);
  if (!open) return null; return <div className="sheet-back" onClick={onClose}><div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}><header><h2>{title}</h2><button className="icon" onClick={onClose} aria-label="Close">Close</button></header><div className="sheet-body">{children}</div></div></div>;
}
export function useWide(min = 1080) { const [w, set] = useState(true); useEffect(() => { const m = matchMedia(`(min-width:${min}px)`); const f = () => set(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, [min]); return w; }
/** A part of a page that starts open on a computer and folded on a phone. */
export function Fold({ title, children }: { title: string; children: ReactNode }) { const wide = useWide(860); return <details className="fold" open={wide}><summary>{title}</summary>{children}</details>; }
export const byRating = (a: Player, b: Player) => b.r - a.r;
