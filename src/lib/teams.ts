import type { Code } from "@/engine/types";
export interface TeamLook { name: string; city: string; main: string; second: string; ink: string; lift: string }
/** How each short name is spoken. Some voices turn "KKR" into the full franchise name, so letters are spaced; "P B K S" is the one that only works unspaced. */
export const SAY: Record<Code, string> = { CSK: "C S K", MI: "M I", RCB: "R C B", KKR: "K K R", DC: "D C", PBKS: "PBKS", RR: "R R", SRH: "S R H", GT: "G T", LSG: "L S G" };
/** `lift` is the team colour in a version that reads on dark green. Logos live in public/logos. */
export const TEAMS: Record<Code, TeamLook> = {
  CSK: { name: "Chennai Super Kings", city: "Chennai", main: "#FFCB05", second: "#0F4C9A", ink: "#10182B", lift: "#FFD53A" },
  MI: { name: "Mumbai Indians", city: "Mumbai", main: "#0B4EA2", second: "#D8B25A", ink: "#FFFFFF", lift: "#4C93F0" },
  RCB: { name: "Royal Challengers Bengaluru", city: "Bengaluru", main: "#B3121D", second: "#E7C068", ink: "#FFFFFF", lift: "#F0454F" },
  KKR: { name: "Kolkata Knight Riders", city: "Kolkata", main: "#3C2068", second: "#F4C542", ink: "#FFFFFF", lift: "#9B74DE" },
  DC: { name: "Delhi Capitals", city: "Delhi", main: "#1E66D6", second: "#E4252F", ink: "#FFFFFF", lift: "#5C9BFF" },
  PBKS: { name: "Punjab Kings", city: "Punjab", main: "#E0263C", second: "#D9DDE2", ink: "#FFFFFF", lift: "#FF5C6C" },
  RR: { name: "Rajasthan Royals", city: "Rajasthan", main: "#E6218B", second: "#254AA5", ink: "#FFFFFF", lift: "#FF62B4" },
  SRH: { name: "Sunrisers Hyderabad", city: "Hyderabad", main: "#F4701F", second: "#1B1B1B", ink: "#190A00", lift: "#FF8B42" },
  GT: { name: "Gujarat Titans", city: "Gujarat", main: "#1C2A4A", second: "#C9A45C", ink: "#FFFFFF", lift: "#C9A45C" },
  LSG: { name: "Lucknow Super Giants", city: "Lucknow", main: "#12AFCB", second: "#F08A24", ink: "#03222B", lift: "#3FD2EC" },
};
export const logo = (c: Code) => `/logos/${c}.webp`;
const cache = new Map<Code, Promise<HTMLImageElement>>();
/** Loads a logo once so it can be painted into the 3D hall and the share card. */
export function logoImage(c: Code): Promise<HTMLImageElement> { let p = cache.get(c); if (!p) { p = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = logo(c); }); p.catch(() => cache.delete(c)); cache.set(c, p); } return p; }
export function drawLogo(c: CanvasRenderingContext2D, i: HTMLImageElement, x: number, y: number, w: number, h: number) { const k = Math.min(w / i.width, h / i.height); c.drawImage(i, x + (w - i.width * k) / 2, y + (h - i.height * k) / 2, i.width * k, i.height * k); }
export const CODES = Object.keys(TEAMS) as Code[];
