import { getStore } from "@/net/store";
import { allow, okAction, okCode, okSecret, pidOf } from "@/net/server";
type Ctx = { params: Promise<{ code: string }> };
export async function POST(req: Request, { params }: Ctx) {
  const store = getStore(); if (!store) return Response.json({ error: "rooms-off" }, { status: 503 });
  const { code } = await params; const b = await req.json().catch(() => null);
  if (!okCode(code) || !b || !okSecret(b.secret) || !okAction(b.a)) return Response.json({ error: "bad-request" }, { status: 400 });
  const pid = pidOf(b.secret); if (!allow("act:" + pid, 8, 16)) return Response.json({ error: "slow-down" }, { status: 429 });
  const e = await store.append(code, pid, b.a, false); if (typeof e === "string") return Response.json({ error: e }, { status: e === "missing" ? 404 : 409 });
  return Response.json({ entry: e, now: Date.now() });
}
export async function GET(req: Request, { params }: Ctx) {
  const store = getStore(); if (!store) return Response.json({ error: "rooms-off" }, { status: 503 });
  const { code } = await params; const from = Math.max(0, Number(new URL(req.url).searchParams.get("from")) || 0);
  const entries = okCode(code) ? await store.read(code, from) : null; if (!entries) return Response.json({ error: "missing" }, { status: 404 });
  return Response.json({ entries, now: Date.now() }, { headers: { "cache-control": "no-store" } });
}
