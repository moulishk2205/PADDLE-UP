"use client";
import { use, useEffect, useState } from "react";
import { myName, RoomTable } from "@/net/game";
import { useTable } from "@/ui/bits";
import { sound } from "@/audio/sound";
import type { Code } from "@/engine/types";
import { BRAIN } from "@/engine/brain";
import GameScreen from "@/ui/GameScreen";
import Lobby from "@/ui/Lobby";
import Review from "@/ui/Review";
import Link from "next/link";
const Msg = ({ title, body }: { title: string; body: string }) => <main className="msg"><div className="msg-card"><h1>{title}</h1><p>{body}</p><Link className="cta" href="/">Back to the start</Link></div></main>;
export default function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params); const [t, set] = useState<RoomTable | null>(null); const [name, setName] = useState(""); const [asked, setAsked] = useState(false); const [note, setNote] = useState("");
  useEffect(() => { const r = new RoomTable(code.toUpperCase()); let h: ReturnType<typeof setTimeout>; r.onError = m => { setNote(m === "slow-down" ? "Too many taps. Wait a second." : m === "offline" ? "You are offline. Your last action was not sent." : "That did not go through."); clearTimeout(h); h = setTimeout(() => setNote(""), 2600); }; set(r); setName(myName.get()); return () => { r.stop(); clearTimeout(h); }; }, [code]);
  useTable(t); const joined = !!t?.joined;
  useEffect(() => { if (!t || !joined) return; const want = new URLSearchParams(location.search).get("t") as Code | null; if (want && !t.me && !t.game) { t.act({ k: "pick", team: want }); history.replaceState(null, "", location.pathname); } }, [t, joined]);
  const ready = !!t?.room?.host; // a friend who already typed a name on the home page goes straight in
  useEffect(() => { if (!t || !ready || joined || asked || !name.trim() || !new URLSearchParams(location.search).has("in")) return; history.replaceState(null, "", location.pathname); setAsked(true); t.act({ k: "join", name: name.trim() }); }, [t, ready, joined, asked, name]);
  if (!t) return null;
  if (t.link === "off") return <Msg title="Rooms are not switched on" body="This site has no room storage connected yet. You can still play against bots." />;
  if (t.link === "missing") return <Msg title="No room with that code" body="Check the five characters, or ask your friend for a new link. Rooms close after two days." />;
  if (t.link === "kicked") return <Msg title="The host removed you" body="You can start your own room or play against bots." />;
  if (!t.room?.host) return <main className="msg"><p className="wait">Opening room {code.toUpperCase()}</p></main>;
  if (!joined) return <main className="msg"><form className="msg-card" onSubmit={e => { e.preventDefault(); const n = name.trim(); if (!n) return; myName.set(n); sound.unlock(); setAsked(true); t.act({ k: "join", name: n }); }}><h1>Join room {t.code}</h1><p>{t.room.members.find(m => m.pid === t.room!.host)?.name ?? "A friend"} is hosting an IPL {t.room.setup.season} auction.</p><label>Your name<input autoFocus value={name} maxLength={18} onChange={e => setName(e.target.value)} placeholder="What friends call you" /></label><button className="cta" disabled={!name.trim() || asked}>{asked ? "Joining" : "Join room"}</button></form></main>;
  const old = t.stale || (t.game?.cfg.brain ?? 1) > BRAIN; // this tab is older than the room: its copy of the auction would drift
  return <>{t.game ? <GameScreen key={t.game.cfg.seed} table={t} onAgain={() => t.act({ k: "again" })} /> : t.room.review ? <Review table={t} /> : <Lobby table={t} />}{old ? <div className="netnote stale" role="alert">Paddle Up has been updated. Refresh to stay in step with your friends. <button onClick={() => location.reload()}>Refresh</button></div> : (note || t.link === "lost") && <div className="netnote" role="status">{note || "Connection lost. Reconnecting."}</div>}</>;
}
