"use client";
import { useCallback, useEffect, useState } from "react";
import { store } from "@/net/game";
/** The players you starred for a season, kept in this browser. */
export const useStars = (season: number) => { const k = `paddle-up:stars:${season}`; const [set, put] = useState<Set<string>>(new Set()); useEffect(() => { try { put(new Set(JSON.parse(store.get(k) || "[]"))); } catch { /* none */ } }, [k]); const flip = useCallback((id: string) => put(o => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); store.set(k, JSON.stringify([...n])); return n; }), [k]); return [set, flip] as const; };
