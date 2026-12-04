"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { BotLevel, Code, Format, GameConfig, Pace } from "@/engine/types";
import { SEASONS } from "@/generated/seasons";
import { RTM_SECONDS, TEAM_ORDER } from "@/engine/engine";
import { BRAIN } from "@/engine/brain";
import { INTRO_MS } from "@/three/cine";
import { loadSolo, SoloTable } from "@/net/game";
import GameScreen from "@/ui/GameScreen";
function Play() {
  const q = useSearchParams(); const go = useRouter(); const [table, set] = useState<SoloTable | null>(null); const [round, again] = useState(0);
  useEffect(() => {
    let t: SoloTable | null = null; const sv = q.get("resume") && !round ? loadSolo() : null;
    if (sv) t = new SoloTable(sv.cfg, sv.me, sv);
    else {
      const y = Number(q.get("y")) || 2025; const me = (q.get("t") || "CSK") as Code; if (!SEASONS[y]?.open || !SEASONS[y].teams[me]) { go.replace("/"); return; }
      const seats: GameConfig["seats"] = {}; for (const c of TEAM_ORDER) if (SEASONS[y].teams[c]) seats[c] = c === me ? { kind: "human", pid: "solo", name: "You" } : { kind: "bot" };
      t = new SoloTable({ season: y, seed: crypto.getRandomValues(new Uint32Array(1))[0], format: (q.get("f") || "highlights") as Format, pace: (q.get("p") || "brisk") as Pace, bots: (q.get("b") || "sharp") as BotLevel, online: false, seats, rtmMs: RTM_SECONDS * 1000, brain: BRAIN, introMs: INTRO_MS }, me);
    }
    set(t); return () => { t?.stop(); };
  }, [q, go, round]);
  return table ? <GameScreen key={round} table={table} onAgain={() => again(n => n + 1)} /> : null;
}
export default function Page() { return <Suspense><Play /></Suspense>; }
