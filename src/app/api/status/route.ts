import { getStore } from "@/net/store";
export const dynamic = "force-dynamic";
export async function GET() { return Response.json({ rooms: !!getStore(), now: Date.now() }, { headers: { "cache-control": "no-store" } }); }
