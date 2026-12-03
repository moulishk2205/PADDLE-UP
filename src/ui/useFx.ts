"use client";
import { useEffect, useRef } from "react";
import type { GameState, SeasonData } from "@/engine/types";
import type { Table } from "@/net/game";
import { sound } from "@/audio/sound";
import { TEAMS } from "@/lib/teams";
import { catName, COUNTRY, money, roleName, seasonDate, setName, splitName, spoken } from "@/lib/format";
import type { HallT } from "./HallView";
/** Turns game events into what you see and hear in the hall. */
export function useFx(table: Table, hall: HallT | null, starred: Set<string>) {
  const seen = useRef(new Set<string>()); const call = useRef(""); const s = table.game, d = table.data; const version = table.version;
  useEffect(() => { if (s && d && hall) wall(hall, s, d); }, [hall, version, s, d]);
  useEffect(() => {
    if (!s || !d) return; const fast = s.speed > 4; const fresh = s.ev.filter(e => !seen.current.has(key(e)) && s.t - e.t < 1600); for (const e of s.ev) seen.current.add(key(e)); if (seen.current.size > 4000) seen.current = new Set(s.ev.map(key));
    if (fast) { if (fresh.some(e => e.k === "done")) { hall?.rest(); sound.clap(1); } return; }
    for (const e of fresh) {
      const p = e.pid ? d.players[e.pid] : null;
      switch (e.k) {
        case "start": sound.say(`Good afternoon, and welcome to the IPL ${d.season} player auction in ${d.venue}.`); break;
        case "set": hall?.rest(); sound.set(); sound.say(`We move to ${setName(e.text || "").toLowerCase()}.`); break;
        case "open": { hall?.rest(); sound.open(); if (p) sound.say(`${p.n}. ${p.os ? COUNTRY[p.c] + ". " : ""}${roleName(p)}. Base price, ${spoken(p.b!)}.`, { rate: 1 }); if (p && starred.has(p.id)) setTimeout(() => sound.set(), 260); break; }
        case "bid": { const n = s.lot?.id === e.pid ? s.lot!.bids.length : 1; hall?.bid(e.team!, n); if (s.lot?.rush) { sound.flick(); break; } sound.paddle(e.team === table.me); if (e.jump || n === 14) sound.gasp(); const pv = s.lot?.bids.at(-2)?.team ?? null; sound.bidCall(e.team!, e.amt!, n, pv); break; }
        case "sold": { const big = (e.amt || 0) >= 1000; const cut = !s.lot?.rush; hall?.hammer(e.team!, cut && (big || e.team === table.me && (e.amt || 0) >= 500)); hall?.setTint(e.team!); sound.gavel(big); sound.say(`${e.text === "rtm" ? "Matched, and sold" : "Sold"}! ${TEAMS[e.team!].name}. ${spoken(e.amt!)}.`, { rate: 1.02 }); setTimeout(() => sound.clap(Math.min(1, (e.amt || 0) / 1800)), 240); break; }
        case "unsold": hall?.hammer(null, false); sound.gavel(); sound.say("Unsold.", { rate: 1 }); break;
        case "rtmAsk": hall?.call(0); sound.gasp(); sound.say(`${TEAMS[e.team!].city}, would you like to use your right to match?`, { rate: 1 }); break;
        case "rtmYes": hall?.leader(e.team!); sound.say("They will match. One final raise is allowed."); break;
        case "rtmRaise": hall?.bid(e.team!, 12); sound.say(`Final price, ${spoken(e.amt!)}.`); break;
        case "rtmNo": sound.say("No match."); break;
        case "nominate": hall?.rest(); sound.set(); sound.say("Please submit your names for the accelerated round."); break;
        case "round": sound.say(`${e.text} players in this round.`); break;
        case "done": hall?.rest(); sound.clap(1); sound.say("Ladies and gentlemen, that concludes the auction."); break;
      }
    }
  }, [version, s, d, hall, table, starred]);
  useEffect(() => { const l = s?.lot; if (!s || !l || s.phase !== "lot" || s.speed > 4) return; const k = `${l.id}|${l.bids.length}|${l.call}`; if (k === call.current) return; call.current = k; hall?.call(l.call); if (l.rush) { if (l.call) sound.tick(l.call); return; } if (l.call === 1) { sound.tick(1); if (l.leader) sound.say(`Going once, at ${spoken(l.price)}.`, { rate: 1.04 }); else sound.say("Any interest?", { rate: 1 }); } if (l.call === 2) { sound.tick(2); sound.say(l.leader ? `Going twice. ${TEAMS[l.leader].city}.` : "Last chance.", { rate: 1 }); } });
  const rushing = !!s?.lot?.rush && s.phase === "lot"; useEffect(() => { if (rushing) { sound.hush(); sound.whoosh(); } }, [rushing]);
  useEffect(() => () => sound.hush(), []);
}
const key = (e: GameState["ev"][number]) => `${e.id}|${e.k}|${e.team}|${e.amt}|${e.pid}`;
function wall(h: HallT, s: GameState, d: SeasonData) {
  const l = s.lot; const p = l ? d.players[l.id] : null;
  if (s.speed > 4 && s.phase !== "done") return h.setWall({ kind: "title", top: `IPL ${s.cfg.season}`, big: "Fast-forward", sub: "The auction is running on its own" });
  if (s.phase === "intro") h.setWall({ kind: "title", top: "Player auction", big: `IPL ${d.season}`, sub: `${d.venue}, ${seasonDate(d.dates)}` });
  else if (s.phase === "setcard") h.setWall({ kind: "set", top: "Coming up", big: setName(s.setLabel), sub: `${s.queue.filter((q, i) => i >= s.qi && q.set === s.setNow).length} players` });
  else if (s.phase === "nominate") h.setWall({ kind: "nominate", top: "Accelerated round", big: "Submit your names", sub: "Only named players will be called" });
  else if (s.phase === "done") h.setWall({ kind: "done", top: `IPL ${d.season}`, big: "Auction complete", sub: "Thank you, and good luck for the season" });
  else if (s.phase === "result" && s.last) { const q = d.players[s.last.id]; const [a, b] = splitName(q.n); if (s.last.res.s === "sold") h.setWall({ kind: "sold", big: b, sub: a, team: s.last.res.team, price: money(s.last.res.price!) }); else h.setWall({ kind: "unsold", top: q.n, big: "Unsold", sub: "May return in the accelerated round" }); }
  else if (p && l) { const [a, b] = splitName(p.n); h.setWall({ kind: s.phase === "rtm" ? "rtm" : "lot", top: a || " ", big: b, sub: `${roleName(p)}, ${COUNTRY[p.c]}`, note: s.phase === "rtm" ? "Right to Match in play" : catName(p), price: money(s.rtm?.finalPrice || l.price || l.ask), team: l.leader }); }
}
