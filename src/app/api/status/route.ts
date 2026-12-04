import { getStore } from "@/net/store";
import { ENGINE } from "@/engine/engine";
export const dynamic = "force-dynamic";
export async function GET() { return Response.json({ rooms: !!getStore(), now: Date.now(), engine: ENGINE }, { headers: { "cache-control": "no-store" } }); }
