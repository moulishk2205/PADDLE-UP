"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { BotLevel, Code, Format, GameConfig, Pace } from "@/engine/types";
import { SEASONS } from "@/generated/seasons";
import { RTM_SECONDS, TEAM_ORDER } from "@/engine/engine";
import { BRAIN } from "@/engine/brain";
import { INTRO_MS } from "@/three/cine";
import { loadSolo, SoloTable } from "@/net/game";
import GameScreen from "@/ui/GameScreen";
function Play() {
  const q = useSearchParams(); const go = useRouter(); const [table, set] = useState<SoloTable | null>(null); const [round, again] = useState(0); const last = useRef<{ cfg: GameConfig; me: Code } | null>(null); const ask = ["resume", "y", "t", "f", "p", "b"].map(k => q.get(k) ?? "").join("|");
  useEffect(() => {
    const [resume, y0, t0, f0, p0, b0] = ask.split("|"), on = new URLSearchParams(location.search).get("g"); let t: SoloTable | null = null; let sv = round ? null : loadSolo(); if (sv && !resume && String(sv.cfg.seed) !== on) sv = null; // a refresh carries on with the game this page was playing
    if (sv) t = new SoloTable(sv.cfg, sv.me, sv);
    else {
      const old = last.current; const y = old?.cfg.season ?? (Number(y0) || 2027); const me = old?.me ?? ((t0 || "CSK") as Code); if (!SEASONS[y]?.open || !SEASONS[y].teams[me]) { go.replace("/"); return; }
      const seats: GameConfig["seats"] = {}; for (const c of TEAM_ORDER) if (SEASONS[y].teams[c]) seats[c] = c === me ? { kind: "human", pid: "solo", name: "You" } : { kind: "bot" };
      t = new SoloTable({ season: y, seed: crypto.getRandomValues(new Uint32Array(1))[0], format: old?.cfg.format ?? ((f0 || "highlights") as Format), pace: old?.cfg.pace ?? ((p0 || "brisk") as Pace), bots: old?.cfg.bots ?? ((b0 || "sharp") as BotLevel), online: false, seats, rtmMs: RTM_SECONDS * 1000, brain: BRAIN, introMs: INTRO_MS, trade: 1 }, me);
    }
    last.current = { cfg: t.setup, me: t.me }; set(t); return () => { t?.stop(); };
  }, [ask, go, round]);
  return table ? <GameScreen key={round} table={table} onAgain={() => again(n => n + 1)} /> : null;
}
export default function Page() { return <Suspense><Play /></Suspense>; }
