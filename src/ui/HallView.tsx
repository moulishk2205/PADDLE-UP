"use client";
import { useEffect, useRef, useState } from "react";
import type { Code } from "@/engine/types";
import type { Hall as HallT, Insets } from "@/three/hall";
export type { HallT };
/** Phones and small computers get lighter pictures and fewer effects. */
const lowPower = () => matchMedia("(max-width: 820px)").matches || (navigator.hardwareConcurrency || 8) <= 4;
/** Fetches the models for one season. Safe to call early: later calls reuse the same download. */
export const preloadHall = (season: number) => import("@/three/assets").then(a => a.loadKit(season, lowPower()));
/** Gives up after ms and carries on without. */
const within = <T,>(p: Promise<T>, ms: number) => Promise.race([p.catch(() => null), new Promise<null>(r => setTimeout(() => r(null), ms))]);
export default function HallView({ codes, me, orbit, season, onReady, insets, className }: { codes: Code[]; me: Code | null; orbit?: boolean; season: number; onReady?: (h: HallT | null) => void; insets?: Insets; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null); const hall = useRef<HallT | null>(null); const [fail, setFail] = useState(false); const [shown, setShown] = useState(""); const key = codes.join() + me + season; const cb = useRef(onReady); cb.current = onReady; const ins = useRef(insets); ins.current = insets;
  useEffect(() => {
    let stop = false; let ro: ResizeObserver | null = null; const cv = ref.current!;
    const low = lowPower();
    Promise.all([import("@/three/hall"), within(preloadHall(season), 20000)]).then(async ([{ Hall }, kit]) => { await new Promise(r => setTimeout(r, 90)); /* building the hall is one long piece of work, so the tap that opened it, and its sound, go first */ if (stop) return; try { const make = (k: typeof kit) => new Hall(cv, { codes, me, orbit, season, low, kit: k }); let h: HallT; try { h = make(kit); } catch (e) { if (!kit) throw e; console.error(e); h = make(null); } hall.current = h; const fit = () => h.resize(cv.clientWidth, cv.clientHeight); ro = new ResizeObserver(fit); ro.observe(cv); if (ins.current) h.setInsets(ins.current); fit(); await h.warm(); if (stop) return; cb.current?.(h); requestAnimationFrame(() => requestAnimationFrame(() => { if (!stop) setShown(key + orbit); })); } catch (e) { console.error(e); setFail(true); cb.current?.(null); } }).catch(() => setFail(true));
    return () => { stop = true; ro?.disconnect(); hall.current?.stop(); hall.current = null; cb.current?.(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, orbit]);
  useEffect(() => { if (insets) hall.current?.setInsets(insets); }, [insets]);
  // Drag (or swipe) to look around from your chair; double-click to face the stage again.
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => { if (orbit || (e.pointerType === "mouse" && e.button !== 0)) return; drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => { const d = drag.current; if (!d || d.id !== e.pointerId) return; hall.current?.turn(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY; };
  const up = (e: React.PointerEvent<HTMLCanvasElement>) => { if (drag.current?.id === e.pointerId) drag.current = null; };
  return <canvas key={key + orbit} ref={ref} className={`hall ${className ?? ""}${shown === key + orbit ? " on" : ""}${fail ? " hall-flat" : ""}${orbit ? "" : " grab"}`} aria-hidden onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={() => hall.current?.faceStage()} />;
}
