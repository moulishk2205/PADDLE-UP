/** Works out what is dramatic about the auction right now. Nothing here changes the game; it only decides what to show and say. */
import type { Code, GameState, Lot, Player, SeasonData } from "@/engine/types";
import { canTake, gaps, kindOf, maxBid, type Kind } from "@/engine/bots";
import { strength } from "@/engine/squad";
import { money } from "@/lib/format";

export interface War { a: Code; b: Code; n: number; lead: Code }
/** Two tables trading bids with nobody else in between. */
export function warOf(l: Lot | null): War | null {
  if (!l || !l.leader || l.rush || l.bids.length < 6) return null; const last = l.bids[l.bids.length - 1].team; let other: Code | null = null, n = 0;
  for (let i = l.bids.length - 1; i >= 0; i--) { const t = l.bids[i].team; if (t !== last) { if (other && t !== other) break; other = t; } n++; }
  if (!other || n < 6) return null; const [a, b] = last < other ? [last, other] : [other, last]; return { a, b, n, lead: l.leader };
}
/** True when this is the highest price paid so far today, and it means something. */
export function isRecord(s: GameState, id: string): boolean {
  const r = s.results[id]; if (!r || r.s !== "sold" || !r.price || r.price < 800) return false; let n = 0;
  for (const k in s.results) { const x = s.results[k]; if (k === id || x.s !== "sold") continue; n++; if ((x.price ?? 0) >= r.price) return false; } return n >= 3;
}
export const NEED: Record<Kind, string> = { BAT: "a batter", WK: "a keeper", AR: "an all-rounder", P: "a fast bowler", S: "a spinner" };
/** Tables that are short of this kind of player and can still pay. Everyone can see the squads, so this gives nothing away. */
export function whoNeeds(s: GameState, d: SeasonData, p: Player, ask: number): Code[] {
  const k = kindOf(p); return s.codes.filter(c => { const t = s.teams[c]!; return canTake(d, t, p) && maxBid(d, t) >= ask && gaps(d, t)[k] > 0; });
}
/** Prices offered on the "bid for me" slider, from the next bid up to what this purse allows. */
export function ladder(ask: number, cap: number): number[] {
  const out: number[] = []; let v = ask; while (v <= cap && out.length < 160) { out.push(v); v += v < 100 ? 10 : v < 300 ? 20 : v < 1000 ? 50 : 100; } return out;
}

/* ---------- what bot tables mutter ---------- */
const BUY: Record<Code, string[]> = {
  CSK: ["Experience wins titles.", "That fits exactly."], MI: ["That one was always ours.", "A big player for big nights."], RCB: ["This is our year!", "Worth every rupee."], KKR: ["We only came for that one.", "One target. Done."], DC: ["Build around that.", "That is the future."],
  PBKS: ["Money is there to be spent.", "What is next?"], RR: ["Still good value.", "We did our homework."], SRH: ["More power. Always.", "Let them bowl at that."], GT: ["Right on our number.", "Calm does it."], LSG: ["A leader for the group.", "That completes the plan."],
};
const OUT = ["Too rich for us.", "That is past our limit.", "Let them have it.", "We keep our purse.", "Not at that price."];
const JUMP = ["Let us end this.", "Enough small steps.", "Follow that.", "We want this one.", "Make them think.", "Go big.", "No more waiting.", "Show them."];
const pick = (a: string[], seed: string) => { let h = 7; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; return a[h % a.length]; };
// Lines name no one, so they fit any player.
export const buyLine = (c: Code, id: string) => pick(BUY[c], c + id);
export const outLine = (c: Code, id: string) => pick(OUT, c + id);
export const jumpLine = (c: Code, id: string) => pick(JUMP, c + id);

/* ---------- bot brain 2: when a table's plan shows ---------- */
const surname = (d: SeasonData, id: string) => d.players[id]?.n.split(" ").at(-1) ?? "that one";
/** What a bot says on its first bid for a player it really wants. Pushing a rival's price is never said out loud while the bidding is on. */
export function aimLine(s: GameState, d: SeasonData, c: Code, id: string): string | null {
  const a = s.lot?.id === id ? s.lot.aim?.[c] : undefined; if (!a) return null; const seed = c + id;
  if (a.k === "target") return pick(["Top of our list.", "We came for this one.", "Not leaving without this one.", "This was the plan all along."], seed);
  if (a.k === "panic" && a.ref) return pick([`Missed ${surname(d, a.ref)}. Not again.`, "Not losing two in a row.", `We let ${surname(d, a.ref)} go. Not this one.`], seed);
  if (a.k === "last") return pick(["Last one like this.", "Nobody else like this is left.", "There is no plan B here."], seed);
  if (a.k === "rich") return pick(["Money to burn.", "Full purse, few places.", "Why keep the money?"], seed);
  return null;
}
export const grudgeLine = (rival: Code, seed: string) => pick([`Not losing to ${rival} twice.`, `Your turn to lose, ${rival}.`, `Not ${rival} again.`], seed);
/** After the hammer, a table that was only pushing the price lets it slip. */
export const pushLine = (stuck: boolean, rival: string, seed: string) => stuck ? pick([`That was meant for ${rival}.`, "That was not the plan.", "Well, we own that one now."], seed) : pick([`Enjoy paying that, ${rival}.`, `That cost you, ${rival}.`, `You are welcome, ${rival}.`], seed);

/* ---------- prizes at the end ---------- */
export interface Award { title: string; team: Code; text: string }
export function awards(s: GameState, d: SeasonData): Award[] {
  const sold = Object.entries(s.results).filter(([, r]) => r.s === "sold" && r.how !== "desk" && r.team && r.price) as [string, { team: Code; price: number; bids: number; under?: Code }][]; if (sold.length < 4) return []; const out: Award[] = []; const name = (id: string) => d.players[id].n;
  const real = sold.filter(([id]) => d.players[id].rp != null); const gap = ([id, r]: (typeof sold)[number]) => d.players[id].rp! - r.price;
  const best = [...real].sort((a, b) => gap(b) - gap(a))[0]; if (best && gap(best) > 0) out.push({ title: "Bargain of the day", team: best[1].team, text: `${name(best[0])} for ${money(best[1].price)}, which is ${money(gap(best))} under the real price` });
  const top = [...sold].sort((a, b) => b[1].price - a[1].price)[0]; out.push({ title: "Biggest cheque", team: top[1].team, text: `${money(top[1].price)} for ${name(top[0])}` });
  const war = [...sold].sort((a, b) => b[1].bids - a[1].bids)[0]; if (war[1].bids >= 8) out.push({ title: "Fight of the day", team: war[1].team, text: `${war[1].bids} bids for ${name(war[0])}${war[1].under ? `, beating ${war[1].under}` : ""}` });
  let smart: { c: Code; v: number; spent: number } | null = null; for (const c of s.codes) { const t = s.teams[c]!; const spent = t.squad.reduce((a, b) => a + (b.how !== "kept" ? b.price || 0 : 0), 0); if (spent < 500 || spent < (t.purse + spent) * .6) continue; const gain = strength(d, t.squad.map(b => b.id)).total - strength(d, t.squad.filter(b => b.how === "kept").map(b => b.id)).total; const v = gain / Math.sqrt(spent); if (!smart || v > smart.v) smart = { c, v, spent }; }
  if (smart) out.push({ title: "Smartest purse", team: smart.c, text: `Improved the squad most for the ${money(smart.spent)} it spent` });
  return out;
}
