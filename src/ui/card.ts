import type { Code, GameState, SeasonData } from "@/engine/types";
import { strength } from "@/engine/squad";
import { TEAMS, drawLogo, logoImage } from "@/lib/teams";
import { crore, shortRole } from "@/lib/format";
/** Draws the shareable squad card. */
export async function card(d: SeasonData, s: GameState, code: Code, rank: number, of: number): Promise<Blob> {
  const W = 1080, H = 1350, F = "'Archivo Variable', system-ui, sans-serif"; await document.fonts.load(`800 60px ${F}`).catch(() => {}); const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d")!; const k = TEAMS[code]; const t = s.teams[code]!; const st = strength(d, t.squad.map(b => b.id)); const pr = new Map(t.squad.map(b => [b.id, b.price]));
  const tx = (x: string, X: number, Y: number, z: number, o: { w?: number; f?: string; a?: CanvasTextAlign; max?: number } = {}) => { c.font = `${o.w ?? 800} ${z}px ${F}`; c.fillStyle = o.f ?? "#0a1712"; c.textAlign = o.a ?? "left"; let n = z; while (o.max && c.measureText(x).width > o.max && n > 18) { n -= 2; c.font = `${o.w ?? 800} ${n}px ${F}`; } c.fillText(x, X, Y); };
  c.fillStyle = "#f3f8f3"; c.fillRect(0, 0, W, H); c.fillStyle = k.main; c.fillRect(0, 0, W, 330); c.fillStyle = k.second; c.fillRect(0, 330, W, 16); const im = await logoImage(code).catch(() => null); if (im) drawLogo(c, im, 50, 30, 300, 270);  tx(k.name, 390, 112, 62, { f: k.ink, max: 630 }); tx(`IPL ${d.season}`, 390, 186, 48, { f: k.ink, w: 600 }); tx(`${rank === 1 ? "Best squad" : `No. ${rank} of ${of}`}, ₹${crore(t.purse)} cr left`, 390, 254, 44, { f: k.ink, w: 500, max: 630 });
  st.plan.order.forEach((o, i) => { const p = o.p, y = 420 + i * 64; if (i % 2 === 0) { c.fillStyle = "#e6efe8"; c.fillRect(40, y - 44, W - 80, 64); } tx(String(o.pos), 84, y, 30, { w: 600, f: "#3d5348", a: "right" }); tx(p.n + (o.keeper ? " (wk)" : ""), 116, y, 40, { w: 700, max: 600 }); tx(shortRole(p), 760, y, 28, { w: 500, f: "#3d5348" }); const v = pr.get(p.id); tx(v == null ? "kept" : `₹${crore(v)} cr`, W - 66, y, 36, { a: "right", w: 700 }); });
  if (st.plan.impact) tx(`Impact Player: ${st.plan.impact.p.n} for ${st.plan.impact.out.n}`, 60, 1172, 32, { w: 600, f: "#0b3b2a", max: W - 120 });
  c.fillStyle = "#0b3b2a"; c.fillRect(0, H - 112, W, 112); tx("Paddle Up", 60, H - 42, 50, { f: "#f3f8f3" }); tx(typeof location !== "undefined" ? location.host : "", W - 60, H - 44, 32, { f: "#bfe5d0", a: "right", w: 500, max: 560 });
  return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error("card")), "image/png"));
}
