"use client";
import { useEffect, useRef } from "react";
import type { GameState, SeasonData } from "@/engine/types";
import { store, type Table } from "@/net/game";
import { sound } from "@/audio/sound";
import { SHOW } from "@/audio/synth";
import { SAY } from "@/lib/teams";
import { isRecord, warOf } from "./moment";
import { kindCounts, kindOf, TARGET, type Kind } from "@/engine/bots";
import { catName, COUNTRY, crore, money, roleName, seasonDate, setName, splitName, spoken } from "@/lib/format";
import type { HallT } from "./HallView";
/** Where a team sits in the hall, 0 (left) to 1 (right). */
const seat = (s: GameState, c: GameState["codes"][number]) => s.codes.length > 1 ? s.codes.indexOf(c) / (s.codes.length - 1) : .5;
type Moment = { s: GameState; d: SeasonData; me: Table["me"]; hall: HallT | null; starred: Set<string>; fight: { current: string } };
/** One auction event, as sound, speech and movement. */
export function playEvent(e: GameState["ev"][number], { s, d, me, hall, starred, fight }: Moment) {
  const p = e.pid ? d.players[e.pid] : null;
  switch (e.k) {
    case "start": sound.say(`Good afternoon, and welcome to the IPL ${d.season} player auction in ${d.venue}.`); break;
    case "set": hall?.rest(); if (e.id > 2) hall?.crane(); sound.set(); sound.say(`We move to ${setName(e.text || "").toLowerCase()}.`); break;
    case "open": { hall?.rest(); sound.open(); if (p) sound.say(`${p.n}. ${p.os ? COUNTRY[p.c] + ". " : ""}${roleName(p)}. Base price, ${spoken(p.b!)}.`, { rate: 1 }); if (p && starred.has(p.id)) sound.later(() => sound.set(), 650); break; }
    case "bid": { const bids = s.lot?.id === e.pid ? s.lot!.bids : []; const at = bids.findLastIndex(b => b.team === e.team && b.amt === e.amt); const n = at >= 0 ? at + 1 : bids.length || 1; /* several bids can arrive in one go: each is judged by its own place in the fight */ hall?.bid(e.team!, n); if (s.lot?.rush) { sound.flick(); break; } sound.still(); const pv = bids[n - 2]?.team ?? null; const w = s.lot?.id === e.pid ? warOf({ ...s.lot!, bids: bids.slice(0, n) }) : null; const outbid = !!pv && pv === me && e.team !== me; sound.heat(Math.min(1, n / 36 + (w ? .3 : 0))); if (!outbid || !sound.lost()) sound.paddle(e.team === me, seat(s, e.team!)); if (e.jump || n === 14) sound.gasp(); if (outbid) { buzz([40, 50, 40]); } else if (e.team === me) buzz(25); const wk = w ? `${e.pid}|${w.a}|${w.b}` : ""; if (w && wk !== fight.current) { fight.current = wk; sound.swell(); hall?.war([w.a, w.b]); sound.say(`${SAY[w.a]} against ${SAY[w.b]}!`, { kind: "bid", rate: 1.12, pitch: 1.04 }); break; } if (!w && fight.current) { fight.current = ""; hall?.war(null); } sound.bidCall(e.team!, e.amt!, n, !!w); break; }
    case "sold": { const big = (e.amt || 0) >= 1000; const show = !s.lot?.rush && (big || e.team === me && (e.amt || 0) >= 500); hall?.hammer(e.team!, show, big); const tv = show && cuts(), land = tv ? SHOW.strap : SHOW.still; if (show) { sound.shutters(big ? 16 : 8); sound.sting((tv ? SHOW.logo : SHOW.still) / 1000); } hall?.setTint(e.team!); hall?.war(null); fight.current = ""; sound.still(); sound.heat(0); sound.gavel(big); const rec = isRecord(s, e.pid!); if (e.team === me) buzz([60, 40, 120]);  sound.say(`${e.text === "rtm" ? "Matched, and sold" : "Sold"}! To ${SAY[e.team!]}, for ${spoken(e.amt!)}.${rec ? " The highest price of the day!" : ""}`, { rate: 1.04, pitch: big ? 1.06 : .97 }); sound.later(() => rec ? sound.record() : sound.clap(Math.min(1, (e.amt || 0) / 1800)), land); break; }
    case "unsold": sound.still(); sound.heat(0); hall?.war(null); hall?.hammer(null, false); sound.unsold(); sound.say("Unsold.", { rate: 1 }); break;
    case "rtmAsk": hall?.call(0); sound.rtm(); sound.still(); if (e.team === me) buzz([80, 60, 80]); sound.say(`${SAY[e.team!]}, will you use your right to match?`, { rate: 1 }); break;
    case "rtmYes": hall?.leader(e.team!); sound.rtm(); sound.say(`${SAY[e.team!]} will match. One final raise is allowed.`); break;
    case "rtmRaise": hall?.bid(e.team!, 12); sound.heat(1); sound.paddle(e.team === me, seat(s, e.team!)); sound.say(`Final price, ${spoken(e.amt!)}.`); break;
    case "rtmNo": sound.say("No match."); break;
    case "nominate": hall?.rest(); sound.set(); sound.say("Please submit your names for the accelerated round."); break;
    case "round": sound.say(`${e.text} players in this round.`); break;
    case "done": hall?.rest(); sound.clap(1); sound.say("Ladies and gentlemen, that concludes the auction."); break;
  }
}
/** The events not yet played. While you are still in the squad review they are kept back, so the welcome waits until you walk in. */
export function arrivals(s: GameState, seen: Set<string>, reviewing: boolean) { if (reviewing) return []; const fresh = s.ev.filter(e => !seen.has(key(e)) && s.t - e.t < 1600); for (const e of s.ev) seen.add(key(e)); return fresh; }
/** Turns game events into what you see and hear in the hall. */
export function useFx(table: Table, hall: HallT | null, starred: Set<string>) {
  const seen = useRef(new Set<string>()); const call = useRef(""); const fight = useRef(""); const ran = useRef(false); const s = table.game, d = table.data; const version = table.version;
  useEffect(() => { if (s && d && hall) wall(hall, s, d, table.me); }, [hall, version, s, d, table.me]);
  useEffect(() => {
    if (!s || !d) return; const fast = s.speed > 4; const fresh = arrivals(s, seen.current, "reviewing" in table && !!table.reviewing); if (seen.current.size > 4000) seen.current = new Set(s.ev.map(key));
    if (fast) { if (!ran.current) { ran.current = true; sound.whoosh(); } sound.drop(); sound.still(); sound.heat(0); if (fresh.some(e => e.k === "done")) { hall?.rest(); sound.clap(1); } return; } ran.current = false;
    for (const e of fresh) playEvent(e, { s, d, me: table.me, hall, starred, fight });
  }, [version, s, d, hall, table, starred]);
  useEffect(() => { const l = s?.lot; if (!s || !l || s.phase !== "lot" || s.speed > 4) return; const k = `${l.id}|${l.bids.length}|${l.call}`; if (k === call.current) return; call.current = k; hall?.call(l.call); if (l.rush) { if (l.call) sound.tick(l.call); return; } if (l.call === 1) { sound.tick(1); if (l.leader) sound.say(`Going once, ${spoken(l.price)}.`, { rate: 1.04, kind: "count" }); else sound.say("Any interest?", { rate: 1, kind: "count" }); } if (l.call === 2) { sound.tick(2); sound.say(l.leader ? `Going twice. ${SAY[l.leader]}.` : "Last chance.", { rate: 1, kind: "count" }); if (l.leader && table.me && (l.leader === table.me || l.bids.some(b => b.team === table.me))) sound.heart(); } });
  const rushing = !!s?.lot?.rush && s.phase === "lot"; useEffect(() => { if (rushing) { sound.hush(); sound.whoosh(); } }, [rushing]);
  useEffect(() => { sound.enter(); return () => sound.leave(); }, []);
}
/** Whether the player wants the TV camera moves and wipes. The sounds and the graphic both ask here. */
export const cuts = () => store.get("paddle-up:cuts") !== "0" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A short shake on phones that allow it. */
function buzz(p: number | number[]) { try { if (matchMedia("(pointer: coarse)").matches) navigator.vibrate?.(p); } catch { /* not supported */ } }
const key = (e: GameState["ev"][number]) => `${e.id}|${e.k}|${e.team}|${e.amt}|${e.pid}`;
const NEEDS: [Kind, string][] = [["BAT", "Batters"], ["WK", "Keepers"], ["AR", "All-rounders"], ["P", "Fast bowlers"], ["S", "Spinners"]];
/** What the side screens and the laptop on your desk show. */
function board(h: HallT, s: GameState, d: SeasonData, me: GameState["codes"][number] | null) {
  const l = s.phase === "result" || !s.lot ? null : s.lot; const p = l ? d.players[l.id] : null; const t = me ? s.teams[me] : null; const k = t ? kindCounts(d, t) : null;
  h.setBoard({ season: s.cfg.season, rows: s.codes.map(c => ({ c, purse: s.teams[c]!.purse, start: d.teams[c]!.purse, n: s.teams[c]!.squad.length })), top: Object.entries(s.results).filter(([, r]) => r.s === "sold" && r.how !== "desk" && r.team && r.price).sort((a, b) => b[1].price! - a[1].price!).slice(0, 4).map(([id, r]) => ({ n: d.players[id].n, c: r.team!, p: r.price! })), bids: (l ?? (s.phase === "result" && s.lot && s.last?.id === s.lot.id ? s.lot : null))?.bids.map(b => ({ c: b.team, a: b.amt })) ?? [], call: s.phase === "lot" ? l?.call ?? 0 : 0, base: p ? money(p.b!) : "", cap: p ? catName(p) || "Capped" : "", last: p?.pt ?? "", matches: p?.m != null ? String(p.m) : "", desk: t && k && me ? { c: me, purse: `₹${crore(t.purse)} cr`, places: `${t.squad.length} of 25`, needs: NEEDS.map(([x, n]) => [n, Math.min(TARGET[x], k[x]), TARGET[x]] as [string, number, number]) } : null });
}
function wall(h: HallT, s: GameState, d: SeasonData, me: GameState["codes"][number] | null) {
  board(h, s, d, me); const l = s.lot; const p = l ? d.players[l.id] : null;
  if (s.speed > 4 && s.phase !== "done") return h.setWall({ kind: "title", top: `IPL ${s.cfg.season}`, big: "Fast-forward", sub: "The auction is running on its own" });
  if (s.phase === "intro") h.setWall({ kind: "title", top: "Player auction", big: `IPL ${d.season}`, sub: `${d.venue}, ${seasonDate(d.dates)}` });
  else if (s.phase === "setcard") h.setWall({ kind: "set", top: "Coming up", big: setName(s.setLabel), sub: `${s.queue.filter((q, i) => i >= s.qi && q.set === s.setNow).length} players` });
  else if (s.phase === "nominate") h.setWall({ kind: "nominate", top: "Accelerated round", big: "Submit your names", sub: "Only named players will be called" });
  else if (s.phase === "done") h.setWall({ kind: "done", top: `IPL ${d.season}`, big: "Auction complete", sub: "Thank you, and good luck for the season" });
  else if (s.phase === "result" && s.last) { const q = d.players[s.last.id]; const [a, b] = splitName(q.n); if (s.last.res.s === "sold") h.setWall({ kind: "sold", big: b, sub: a, team: s.last.res.team, price: money(s.last.res.price!) }); else h.setWall({ kind: "unsold", top: q.n, big: "Unsold", sub: "May return in the accelerated round" }); }
  else if (p && l) { const [a, b] = splitName(p.n); h.setWall({ kind: s.phase === "rtm" ? "rtm" : "lot", icon: kindOf(p), top: a || " ", big: b, sub: `${roleName(p)}, ${COUNTRY[p.c]}`, note: s.phase === "rtm" ? "Right to Match in play" : catName(p), price: money(s.rtm?.finalPrice || l.price || l.ask), team: l.leader }); }
}
