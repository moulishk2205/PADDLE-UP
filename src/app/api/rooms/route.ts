import { getStore } from "@/net/store";
import { allow, newCode, okSecret, pidOf } from "@/net/server";
import type { RoomAction } from "@/engine/room";
export async function POST(req: Request) {
  const store = getStore(); if (!store) return Response.json({ error: "rooms-off" }, { status: 503 });
  const b = await req.json().catch(() => null); if (!b || !okSecret(b.secret)) return Response.json({ error: "bad-request" }, { status: 400 });
  const pid = pidOf(b.secret); if (!allow("new:" + pid, .1, 4)) return Response.json({ error: "slow-down" }, { status: 429 });
  const a = { k: "create", name: String(b.name ?? "").slice(0, 18), setup: b.setup ?? {} } as RoomAction; if (JSON.stringify(a).length > 600) return Response.json({ error: "bad-request" }, { status: 400 });
  for (let i = 0; i < 6; i++) { const code = newCode(); const e = await store.append(code, pid, a, true); if (typeof e !== "string") return Response.json({ code }); }
  return Response.json({ error: "try-again" }, { status: 503 });
}
