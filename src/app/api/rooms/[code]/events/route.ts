import { getStore } from "@/net/store";
import { okCode } from "@/net/server";
import type { Entry } from "@/engine/room";
export const maxDuration = 300;
export const dynamic = "force-dynamic";
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const store = getStore(); if (!store) return new Response("rooms-off", { status: 503 });
  const { code } = await params; if (!okCode(code)) return new Response("missing", { status: 404 });
  let last = Number(req.headers.get("last-event-id") ?? new URL(req.url).searchParams.get("from")) || 0;
  const first = await store.read(code, last); if (!first) return new Response("missing", { status: 404 });
  const enc = new TextEncoder(); let close = () => {};
  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      let dead = false, off = () => {}; const send = (s: string) => { if (!dead) try { c.enqueue(enc.encode(s)); } catch { close(); } };
      const push = (e: Entry) => { if (e.seq <= last) return; last = e.seq; send(`id: ${e.seq}\ndata: ${JSON.stringify(e)}\n\n`); };
      // One worker drains in order, so a gap is always filled from the stored list.
      let busy = false, again = false; const drain = async () => { if (busy) { again = true; return; } busy = true; do { again = false; const l = await store.read(code, last).catch(() => null); for (const e of l ?? []) push(e); } while (again && !dead); busy = false; };
      const beat = setInterval(() => send(`event: beat\ndata: ${Date.now()}\n\n`), 10000); const end = setTimeout(() => close(), 285000);
      close = () => { if (dead) return; dead = true; clearInterval(beat); clearTimeout(end); off(); try { c.close(); } catch { /* already closed */ } };
      req.signal.addEventListener("abort", close);
      send(`retry: 900\nevent: beat\ndata: ${Date.now()}\n\n`); for (const e of first) push(e);
      off = await store.subscribe(code, e => { if (e.seq === last + 1) push(e); else if (e.seq > last) void drain(); }); if (dead) return off(); await drain();
    },
    cancel() { close(); },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no", connection: "keep-alive" } });
}
