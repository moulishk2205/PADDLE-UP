import { createClient } from "redis";
import type { Entry, RoomAction } from "../engine/room";

/** A room is an ordered, time-stamped list of actions. The server never runs the game; every browser replays this list. */
export interface RoomStore {
  append(code: string, pid: string, a: RoomAction, create: boolean): Promise<Entry | "missing" | "taken" | "full">;
  read(code: string, from: number): Promise<Entry[] | null>;
  subscribe(code: string, cb: (e: Entry) => void): Promise<() => void>;
}
const TTL = 60 * 60 * 24 * 2, MAX = 30000;

class MemoryStore implements RoomStore {
  rooms = new Map<string, { log: Entry[]; subs: Set<(e: Entry) => void>; touched: number }>();
  async append(code: string, pid: string, a: RoomAction, create: boolean) {
    let r = this.rooms.get(code);
    if (create) { if (r) return "taken" as const; if (this.rooms.size > 500) { const old = [...this.rooms].sort((x, y) => x[1].touched - y[1].touched)[0]; this.rooms.delete(old[0]); } r = { log: [], subs: new Set(), touched: 0 }; this.rooms.set(code, r); }
    if (!r) return "missing" as const; if (r.log.length >= MAX) return "full" as const;
    const e: Entry = { seq: r.log.length + 1, ts: Math.max(Date.now(), (r.log.at(-1)?.ts ?? 0) + 1), pid, a }; r.log.push(e); r.touched = e.ts; for (const s of r.subs) s(e); return e;
  }
  async read(code: string, from: number) { const r = this.rooms.get(code); return r ? r.log.slice(from) : null; }
  async subscribe(code: string, cb: (e: Entry) => void) { const r = this.rooms.get(code); if (!r) return () => {}; r.subs.add(cb); return () => { r.subs.delete(cb); }; }
}

const LUA = `
local seq = redis.call('LLEN', KEYS[1])
if ARGV[3] == '1' and seq > 0 then return 'taken' end
if ARGV[3] ~= '1' and seq == 0 then return 'missing' end
if seq >= ${MAX} then return 'full' end
local last = tonumber(redis.call('GET', KEYS[2]) or '0')
local ts = tonumber(ARGV[1])
if ts <= last then ts = last + 1 end
local e = '{"seq":' .. string.format('%.0f', seq + 1) .. ',"ts":' .. string.format('%.0f', ts) .. ',' .. ARGV[2]
redis.call('RPUSH', KEYS[1], e)
redis.call('SET', KEYS[2], string.format('%.0f', ts), 'EX', ${TTL})
redis.call('EXPIRE', KEYS[1], ${TTL})
redis.call('PUBLISH', KEYS[3], e)
return e`;
class RedisStore implements RoomStore {
  private main; private sub; private ready: Promise<unknown>; private subs = new Map<string, Set<(e: Entry) => void>>();
  constructor(url: string) {
    const make = () => { const c = createClient({ url, socket: { reconnectStrategy: n => Math.min(n * 120, 2000) } }); c.on("error", e => console.error("redis", e?.message)); return c; };
    this.main = make(); this.sub = make(); this.ready = Promise.all([this.main.connect(), this.sub.connect()]);
  }
  async append(code: string, pid: string, a: RoomAction, create: boolean) {
    await this.ready; const body = `"pid":${JSON.stringify(pid)},"a":${JSON.stringify(a)}}`;
    const r = String(await this.main.eval(LUA, { keys: [`pu:{${code}}:log`, `pu:{${code}}:ts`, `pu:{${code}}:ch`], arguments: [String(Date.now()), body, create ? "1" : "0"] }));
    return r === "taken" || r === "missing" || r === "full" ? r : JSON.parse(r) as Entry;
  }
  async read(code: string, from: number) { await this.ready; const l = await this.main.lRange(`pu:{${code}}:log`, from, -1); if (!l.length && !(await this.main.exists(`pu:{${code}}:log`))) return null; return l.map(x => JSON.parse(x) as Entry); }
  async subscribe(code: string, cb: (e: Entry) => void) {
    await this.ready; const ch = `pu:{${code}}:ch`; let set = this.subs.get(ch);
    if (!set) { set = new Set(); this.subs.set(ch, set); const s = set; await this.sub.subscribe(ch, m => { const e = JSON.parse(m) as Entry; for (const f of s) f(e); }); }
    set.add(cb); return () => { set!.delete(cb); if (!set!.size) { this.subs.delete(ch); this.sub.unsubscribe(ch).catch(() => {}); } };
  }
}
const g = globalThis as unknown as { __paddleStore?: RoomStore | null };
/** null means rooms are switched off: we are on Vercel with no Redis attached. */
export function getStore(): RoomStore | null {
  if (g.__paddleStore !== undefined) return g.__paddleStore;
  const url = process.env.REDIS_URL || process.env.KV_URL;
  g.__paddleStore = url ? new RedisStore(url) : process.env.VERCEL ? null : new MemoryStore(); return g.__paddleStore;
}
