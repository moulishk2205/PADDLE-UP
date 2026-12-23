import type { Player } from "@/engine/types";
const trim = (n: number) => n.toFixed(2);
/** 1225 lakh becomes ₹12.25 cr, 75 becomes ₹75 lakh. */
export const money = (l: number) => l >= 100 ? `₹${trim(l / 100)} cr` : `₹${l} lakh`;
export const crore = (l: number) => `${trim(l / 100)}`;
export const step = (l: number) => l >= 100 ? `${l / 100} cr` : `${l} lakh`;
export const spoken = (l: number) => { const c = Math.floor(l / 100), k = l % 100; return c ? `${c} crore${k ? ` ${k} lakh` : ""}` : `${k} lakh`; };
const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"], TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const word = (n: number) => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
/** The clipped way prices are called when paddles are flying: "ten seventy-five". */
export const quickSpoken = (l: number) => { const c = Math.floor(l / 100), k = l % 100; return !c ? `${word(k)} lakh` : !k ? `${word(c)} crore` : k < 10 || c > 99 ? spoken(l) : `${word(c)} ${word(k)}`; };
export const roleName = (p: Player) => p.role === "BAT" ? "Batter" : p.role === "WK" ? "Wicketkeeper" : p.role === "AR" ? (p.st === "P" ? "Pace all-rounder" : p.st === "S" ? "Spin all-rounder" : "All-rounder") : p.st === "S" ? "Spin bowler" : p.st === "P" ? "Fast bowler" : "Bowler";
export const shortRole = (p: Player) => p.role === "BAT" ? "Bat" : p.role === "WK" ? "Keep" : p.role === "AR" ? "All-r" : p.st === "S" ? "Spin" : "Pace";
export const catName = (p: Player) => p.cat === "C" ? "Capped" : p.cat === "U" ? "Uncapped" : p.cat === "A" ? "Associate" : "";
export const COUNTRY: Record<string, string> = { IND: "India", AUS: "Australia", ENG: "England", WI: "West Indies", BAN: "Bangladesh", SA: "South Africa", SL: "Sri Lanka", NZ: "New Zealand", AFG: "Afghanistan", NEP: "Nepal", USA: "USA", UAE: "UAE", IRE: "Ireland", NAM: "Namibia", ZIM: "Zimbabwe", SCO: "Scotland", NED: "Netherlands", MAS: "Malaysia", INT: "Overseas" };
export const COLOURS: Record<string, [string, string, string]> = { IND: ["#FF9933", "#FFFFFF", "#138808"], AUS: ["#FFCD00", "#00843D", "#FFCD00"], ENG: ["#FFFFFF", "#CE1124", "#FFFFFF"], WI: ["#7B0041", "#F3BF2B", "#7B0041"], BAN: ["#006A4E", "#F42A41", "#006A4E"], SA: ["#007749", "#FFB81C", "#007749"], SL: ["#0A2A7A", "#FFBE29", "#8D153A"], NZ: ["#111111", "#E8E8E8", "#111111"], AFG: ["#0066B3", "#D32011", "#007A36"] };
export function setName(code: string): string {
  if (/^R\d/.test(code)) return code === "R1" ? "Accelerated round" : code === "R2" ? "Second accelerated round" : "Final call";
  const m = /^(U?)(BA|AL|WK|FA|SP|M)(\d*)/.exec(code); if (!m) return code; if (m[2] === "M") return m[3] ? `Marquee set ${m[3]}` : "Marquee set";
  const k = { BA: "batters", AL: "all-rounders", WK: "wicketkeepers", FA: "fast bowlers", SP: "spinners" }[m[2] as "BA"]; return `${m[1] ? "Uncapped" : "Capped"} ${k}${m[3] && m[3] !== "1" ? `, set ${m[3]}` : ""}`;
}
export function splitName(n: string): [string, string] { const p = n.split(" "); if (p.length === 1) return ["", n]; const tail = /^(du|de|van|der|Ur|Al)$/i.test(p[p.length - 2]) && p.length > 2 ? 2 : 1; return [p.slice(0, -tail).join(" "), p.slice(-tail).join(" ")]; }
export const seasonDate = (ds: string[]) => { if (!ds.length) return ""; const f = new Date(ds[0] + "T00:00:00"); const o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }; if (ds.length === 1) return f.toLocaleDateString("en-GB", o); const l = new Date(ds[ds.length - 1] + "T00:00:00"); return `${f.getDate()}–${l.toLocaleDateString("en-GB", o)}`; };
/** What to show beside a squad player: the price paid, or how they joined. */
export const deal = (price: number | null, via: string, from?: string): [string, string] => via === "retained" ? ["Retained", ""] : via === "traded" ? ["Traded", ""] : via === "draft" ? ["Draft pick", ""] : [money(price ?? 0), via === "rtm" ? "Right to Match" : via === "desk" ? "added at base price" : via === "trade" ? `traded${from ? ` from ${from}` : ""}` : ""];
/** An aeroplane on a 24 by 24 grid. Marks overseas players on the page and on the saved picture. */
export const PLANE = "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z";
