import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { advance, apply, createGame, FAST } from "../src/engine/engine.ts";
import { emptyRoom, reduce, advanceRoom, stillReviewing, type Entry, type RoomAction } from "../src/engine/room.ts";
import type { Code, GameConfig, SeasonData } from "../src/engine/types.ts";
const load = (y: number): SeasonData => JSON.parse(fs.readFileSync(new URL(`../public/data/${y}.json`, import.meta.url), "utf8"));
const cfg = (o: Partial<GameConfig> = {}): GameConfig => ({ season: 2026, seed: 5, format: "full", pace: "brisk", bots: "sharp", online: false, seats: { CSK: { kind: "human", pid: "me", name: "You" } }, ...o });

test("skipping a set leaves every player in it, runs at full speed, and comes back for the next set", () => {
  const d = load(2026); const s = createGame(d, cfg(), 0); advance(d, s, 6000);
  let t = 6000; while (s.phase !== "lot") advance(d, s, t += 50);
  const set = s.setNow; const before = s.teams.CSK!.squad.length;
  assert.ok(apply(d, s, { k: "passSet", team: "CSK", on: true }, t)); assert.equal(s.speed, FAST); assert.ok(s.lot!.passed.includes("CSK"));
  assert.ok(!apply(d, s, { k: "passSet", team: "CSK", on: true }, t), "a second skip of the same set is ignored");
  const start = t; while (s.setNow === set && s.phase !== "done") advance(d, s, t += 5);
  assert.ok(t - start < 3000, `the set took ${t - start} ms of game time`);
  assert.equal(s.teams.CSK!.squad.length, before, "nothing bought in the skipped set");
  assert.equal(s.speed, 1); assert.equal(s.skipSet, undefined); assert.equal(s.skipFrom, undefined);
  while (s.phase !== "lot") advance(d, s, t += 50); assert.ok(!s.lot!.passed.includes("CSK") || s.teams.CSK!.purse < d.players[s.lot!.id].b!, "back in for the next set");
});

test("cancelling a set skip restores the speed; bots cannot skip", () => {
  const d = load(2026); const s = createGame(d, cfg({ seed: 9 }), 0); let t = 0; while (s.phase !== "lot") advance(d, s, t += 50);
  apply(d, s, { k: "speed", v: 2 }, t); apply(d, s, { k: "passSet", team: "CSK", on: true }, t); assert.equal(s.speed, FAST);
  apply(d, s, { k: "passSet", team: "CSK", on: false }, t + 1); assert.equal(s.speed, 2); assert.equal(s.skipSet, undefined);
  assert.ok(!apply(d, s, { k: "passSet", team: "MI", on: true }, t + 2), "a bot table cannot skip");
});

test("with two friends, the set only speeds up once both skip", () => {
  const d = load(2026); const s = createGame(d, cfg({ seed: 3, online: true, seats: { CSK: { kind: "human", pid: "a", name: "A" }, MI: { kind: "human", pid: "b", name: "B" } } }), 0); let t = 0; while (s.phase !== "lot") advance(d, s, t += 50);
  apply(d, s, { k: "passSet", team: "CSK", on: true }, t); assert.equal(s.speed, 1);
  apply(d, s, { k: "passSet", team: "MI", on: true }, t + 10); assert.equal(s.speed, FAST);
});

test("rooms review squads first, start when every seated friend is ready, and replay the same", () => {
  const data = load(2026); const src = () => data; const r = emptyRoom(); const log: Entry[] = []; let now = 1000;
  const send = (pid: string, a: RoomAction) => { const e: Entry = { seq: log.length + 1, ts: now, pid, a }; log.push(e); reduce(r, e, src); now += 100; };
  send("h", { k: "create", name: "Host", setup: { season: 2026, format: "blitz", pace: "quick", bots: "sharp" } });
  send("g", { k: "join", name: "Guest" }); send("w", { k: "join", name: "Watcher" });
  send("h", { k: "pick", team: "CSK" }); send("g", { k: "pick", team: "MI" });
  send("g", { k: "start", seed: 4, review: true }); assert.equal(r.review, null, "only the host starts");
  send("h", { k: "start", seed: 4, review: true, intro: 9000, brain: 2 }); assert.ok(r.review && !r.game);
  send("h", { k: "setup", setup: { season: 2025 } }); assert.equal(r.setup.season, 2026, "settings are locked during the review");
  send("g", { k: "nudge", pid: "h" }); assert.equal(r.chat.at(-1)!.to, "h");
  send("h", { k: "ready", yes: true }); assert.deepEqual(stillReviewing(r), ["g"]); assert.ok(!r.game);
  send("g", { k: "ready", yes: true }); assert.ok(r.game, "the watcher does not hold things up"); assert.equal(r.review, null);
  assert.equal(r.game!.cfg.introMs, 9000); assert.equal(r.game!.until, now - 100 + 9000); assert.equal(r.game!.cfg.brain, 2);
  advanceRoom(r, src, now + 400000);
  const again = emptyRoom(); for (const e of log) reduce(again, e, src); advanceRoom(again, src, now + 400000); assert.equal(JSON.stringify(again.game), JSON.stringify(r.game));
});

test("the host can start without the stragglers, and a friend leaving can start it", () => {
  const data = load(2026); const src = () => data; let now = 1000;
  const mk = () => { const r = emptyRoom(); const log: Entry[] = []; const send = (pid: string, a: RoomAction) => { const e: Entry = { seq: log.length + 1, ts: now, pid, a }; log.push(e); reduce(r, e, src); now += 100; }; send("h", { k: "create", name: "Host", setup: { season: 2026, format: "blitz", pace: "quick", bots: "sharp" } }); send("g", { k: "join", name: "G" }); send("h", { k: "pick", team: "CSK" }); send("g", { k: "pick", team: "MI" }); send("h", { k: "start", seed: 1, review: true }); return { r, send }; };
  const a = mk(); a.send("g", { k: "go" }); assert.ok(!a.r.game, "only the host can say go"); a.send("h", { k: "go" }); assert.ok(a.r.game); assert.equal(a.r.game!.cfg.seats.MI!.kind, "human");
  const b = mk(); b.send("h", { k: "ready", yes: true }); b.send("g", { k: "leave" }); assert.ok(b.r.game); assert.equal(b.r.game!.cfg.seats.MI!.kind, "bot");
  const c = mk(); c.send("h", { k: "ready", yes: true }); c.send("h", { k: "ready", yes: false }); c.send("g", { k: "ready", yes: true }); assert.ok(!c.r.game, "the host changed their mind");
});

test("rooms started the old way still start at once", () => {
  const data = load(2026); const src = () => data; const r = emptyRoom(); let seq = 0; const send = (pid: string, a: RoomAction) => reduce(r, { seq: ++seq, ts: 1000 + seq, pid, a }, src);
  send("h", { k: "create", name: "Host", setup: { season: 2026, format: "blitz", pace: "quick", bots: "sharp" } }); send("h", { k: "pick", team: "CSK" }); send("h", { k: "start", seed: 2 });
  assert.ok(r.game); assert.equal(r.game!.until, r.game!.t + 5200); assert.equal(r.game!.cfg.introMs, undefined);
});
