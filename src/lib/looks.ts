import type { CSSProperties } from "react";
/** Each auction was held in a different room. These are the colours and the stage shape of each one. */
export type Frame = "ballroom" | "swoop" | "arcs" | "gable" | "house";
export interface Look { frame: Frame; air: string; floor: string; weave: string; gobo: string; deck: string; wall: string; led: string; ledHi: string; line: string; trim: string; soft: string; ui: [deep: string, base: string, lit: string, line: string] }
const L = (frame: Frame, air: string, floor: string, weave: string, gobo: string, deck: string, wall: string, led: string, ledHi: string, line: string, trim: string, soft: string, ui: Look["ui"]): Look => ({ frame, air, floor, weave, gobo, deck, wall, led, ledHi, line, trim, soft, ui });
export const LOOKS: Record<number, Look> = {
  2021: L("ballroom", "#0b1030", "#2b3379", "#3d4796", "#7fb4ff", "#141a48", "#3a2f52", "#14215f", "#2b4bb4", "#8fc1ff", "#f3d9a4", "#ccd8fb", ["#060a26", "#1c2a6a", "#2e3f92", "#4a60c4"]),
  2022: L("ballroom", "#120a2e", "#3d2d80", "#533f9d", "#b69cff", "#1c1246", "#4a3350", "#23165c", "#5b36b8", "#b7a2ff", "#f5d7a0", "#dcd2fa", ["#0e0726", "#33206e", "#4b3399", "#6a4fc4"]),
  2023: L("ballroom", "#071634", "#173f92", "#2a56ad", "#69d2ff", "#0c2050", "#3d4152", "#0e2c70", "#1f62cc", "#6fd0ff", "#f1dcae", "#c8dcfa", ["#050f2a", "#12306f", "#1d4a9e", "#2f66c8"]),
  2024: L("swoop", "#16060f", "#4a1440", "#5f2051", "#ff8a6b", "#23091a", "#24101c", "#5a0f24", "#b01b3c", "#ff5874", "#ffc46b", "#f6cfd9", ["#1a0410", "#521026", "#7a1a36", "#a02a4a"]),
  2025: L("arcs", "#041413", "#0e3a38", "#15504c", "#e6dd74", "#06201f", "#0a1f1e", "#06302d", "#0f6a60", "#efe27c", "#ffdf8a", "#bfe5dc", ["#03110f", "#0a2f2a", "#14524a", "#1f7064"]),
  2026: L("gable", "#0a0820", "#3d2c78", "#52409a", "#ffd540", "#140f36", "#15122c", "#17165a", "#3c35b4", "#f4f1ff", "#ffb35c", "#d3d0f8", ["#0a0a24", "#1d1b57", "#2f2c80", "#4a46b0"]),
  2027: L("house", "#06180f", "#17633f", "#217a50", "#bfe5d0", "#0a2017", "#0f3a29", "#0b3b2a", "#1f7050", "#bfe5d0", "#f1d58a", "#bfe5d0", ["#04170f", "#0b3b2a", "#15573d", "#1f7050"]),
};
export const lookOf = (season: number): Look => LOOKS[season] ?? LOOKS[2027];
export const lookVars = (season: number): CSSProperties => { const k = lookOf(season); return { "--deep": k.ui[0], "--base": k.ui[1], "--lit": k.ui[2], "--line": k.ui[3], "--soft": k.soft, "--trim": k.trim } as CSSProperties; };
