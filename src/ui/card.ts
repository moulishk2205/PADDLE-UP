import type { Code, GameState, Player, SeasonData } from "@/engine/types";
import { roster, strength, viaOf } from "@/engine/squad";
import { TEAMS, drawLogo, logoImage } from "@/lib/teams";
import { PLANE, crore, deal, money, shortRole } from "@/lib/format";

export interface CardXi { order: { p: Player; pos: number; keeper: boolean }[]; impact: { p: Player; out: Player } | null }
const F = "'Archivo Variable', system-ui, sans-serif", INK = "#0a1712", SOFT = "#3d5348", W = 1080;
interface Text { w?: number; f?: string; a?: CanvasTextAlign; max?: number }
/** A blank card with the team header and the footer. */
async function sheet(code: Code, H: number, season: number, line: string) {
  await document.fonts.load(`800 60px ${F}`).catch(() => {}); const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d")!, k = TEAMS[code];
  /** Draws a line of text, smaller if it would not fit. Returns its width. */
  const tx = (x: string, X: number, Y: number, z: number, o: Text = {}) => { let n = z; const set = () => { c.font = `${o.w ?? 800} ${n}px ${F}`; }; set(); c.fillStyle = o.f ?? INK; c.textAlign = o.a ?? "left"; while (o.max && c.measureText(x).width > o.max && n > 14) { n--; set(); } c.fillText(x, X, Y); return c.measureText(x).width; };
  const plane = (x: number, y: number, z: number) => { c.save(); c.translate(x + z / 2, y); c.rotate(Math.PI / 4); c.scale(z / 24, z / 24); c.translate(-12, -12); c.fillStyle = "#1f5fbf"; c.fill(new Path2D(PLANE)); c.restore(); };
  c.fillStyle = "#f3f8f3"; c.fillRect(0, 0, W, H); c.fillStyle = k.main; c.fillRect(0, 0, W, 300); c.fillStyle = k.second; c.fillRect(0, 300, W, 14); const im = await logoImage(code).catch(() => null); if (im) drawLogo(c, im, 50, 25, 270, 250);
  tx(k.name, 360, 106, 60, { f: k.ink, max: 660 }); tx(`IPL ${season}`, 360, 176, 46, { f: k.ink, w: 600 }); tx(line, 360, 240, 36, { f: k.ink, w: 500, max: 660 });
  c.fillStyle = "#0b3b2a"; c.fillRect(0, H - 100, W, 100); tx("Paddle Up", 50, H - 36, 46, { f: "#f3f8f3" }); tx(typeof location !== "undefined" ? location.host : "", W - 50, H - 38, 30, { f: "#bfe5d0", a: "right", w: 500, max: 560 });
  return { c, tx, plane, done: () => new Promise<Blob>((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error("card")), "image/png")) };
}
/** The whole squad by role, with what each player cost. */
export async function squadCard(d: SeasonData, s: GameState, code: Code, rank: number, of: number): Promise<Blob> {
  const t = s.teams[code]!, groups = roster(d, t), ROW = 50, HEAD = 62; const xi = new Set(strength(d, t.squad.map(b => b.id)).plan.xi);
  // Groups go into whichever column is shorter, biggest first, then back into their usual order.
  const high = (g: (typeof groups)[number]) => HEAD + g.list.length * ROW + 18; const cols: (typeof groups)[] = [[], []], tall = [0, 0];
  for (const g of [...groups].sort((a, b) => b.list.length - a.list.length)) { const i = tall[0] <= tall[1] ? 0 : 1; cols[i].push(g); tall[i] += high(g); } cols.forEach(l => l.sort((a, b) => groups.indexOf(a) - groups.indexOf(b))); if (groups.indexOf(cols[1][0]) === 0) cols.reverse();
  const H = Math.max(1080, 350 + Math.max(...tall) + 70 + 100); const { c, tx, plane, done } = await sheet(code, H, d.season, `${rank === 1 ? "Best squad" : `No. ${rank} of ${of}`}. ${t.squad.length} players, ${money(t.purse)} left`);
  cols.forEach((list, i) => { const x = 40 + i * 510, w = 490; let y = 350; for (const g of list) {
    tx(g.title, x, y + 34, 32); tx(String(g.list.length), x + w, y + 34, 28, { a: "right", w: 600, f: SOFT }); c.fillStyle = INK; c.fillRect(x, y + 46, w, 3); y += HEAD - 8;
    g.list.forEach(({ p, price, via }, j) => { if (j % 2 === 0) { c.fillStyle = "#e6efe8"; c.fillRect(x, y, w, ROW); } if (xi.has(p)) { c.fillStyle = "#1c9a5b"; c.fillRect(x, y, 6, ROW); } const n = tx(p.n, x + 18, y + 34, 27, { w: 700, max: p.os ? 270 : 300 }); if (p.os) plane(x + 24 + n, y + 25, 24); const [a] = deal(price, via); tx(a + (via === "rtm" ? " RTM" : ""), x + w - 12, y + 34, 25, { a: "right", w: price == null ? 550 : 750, f: price == null ? SOFT : INK, max: 150 }); y += ROW; }); y += 26; } });
  const y = H - 128; c.fillStyle = "#1c9a5b"; c.fillRect(40, y - 22, 6, 28); tx("In the strongest XI", 58, y, 25, { w: 550, f: SOFT }); plane(330, y - 8, 24); tx("Overseas player", 364, y, 25, { w: 550, f: SOFT });
  return done();
}
/** A playing eleven in batting order. */
export async function xiCard(d: SeasonData, s: GameState, code: Code, xi: CardXi, title: string): Promise<Blob> {
  const t = s.teams[code]!, pr = new Map(t.squad.map(b => [b.id, b])); const { c, tx, plane, done } = await sheet(code, 1280, d.season, title);
  xi.order.forEach((o, i) => { const p = o.p, b = pr.get(p.id)!, y = 388 + i * 64; if (i % 2 === 0) { c.fillStyle = "#e6efe8"; c.fillRect(40, y - 44, W - 80, 64); } tx(String(o.pos), 84, y, 30, { w: 600, f: SOFT, a: "right" }); const n = tx(p.n + (o.keeper ? " (wk)" : ""), 116, y, 38, { w: 700, max: 540 }); if (p.os) plane(126 + n, y - 13, 32); tx(shortRole(p), 730, y, 28, { w: 500, f: SOFT }); const [a] = deal(b.price, viaOf(p, b)); tx(b.price == null ? a : `₹${crore(b.price)} cr`, W - 60, y, 32, { a: "right", w: b.price == null ? 550 : 700, max: 190 }); });
  if (xi.impact) tx(`Impact Player: ${xi.impact.p.n} for ${xi.impact.out.n}`, 60, 1138, 32, { w: 600, f: "#0b3b2a", max: W - 120 });
  return done();
}
