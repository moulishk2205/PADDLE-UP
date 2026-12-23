import * as THREE from "three";
import type { Code } from "@/engine/types";
import { TEAMS, drawLogo } from "@/lib/teams";
import { crore } from "@/lib/format";
import type { Look } from "@/lib/looks";
import { F } from "./kit";

export type Kit = "BAT" | "WK" | "AR" | "P" | "S";
export interface Wall { kind: "title" | "set" | "lot" | "sold" | "unsold" | "rtm" | "nominate" | "done"; icon?: Kit; top?: string; big?: string; sub?: string; price?: string; team?: Code | null; note?: string }
/** Everything the side screens show, taken straight from the game. */
export interface Board { season: number; rows: { c: Code; purse: number; start: number; n: number }[]; top: { n: string; c: Code; p: number }[]; bids: { c: Code; a: number }[]; base?: string; cap?: string; last?: string; matches?: string; call?: number; desk?: { c: Code; purse: string; places: string; needs: [string, number, number][] } | null }
type Draw = (c: CanvasRenderingContext2D, W: number, H: number) => void;

class Panel {
  cv = document.createElement("canvas"); tex: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial;
  constructor(public W: number, public H: number, k: number, private draw: Draw, wrap = false) { this.cv.width = Math.round(W * k); this.cv.height = Math.round(H * k); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.tex.minFilter = THREE.LinearMipmapLinearFilter; if (wrap) this.tex.wrapS = THREE.RepeatWrapping; this.mat = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, fog: false }); }
  paint() { const c = this.cv.getContext("2d")!; c.setTransform(this.cv.width / this.W, 0, 0, this.cv.height / this.H, 0, 0); c.globalAlpha = 1; this.draw(c, this.W, this.H); this.tex.needsUpdate = true; }
}

export class Screens {
  wall: Wall = { kind: "title", big: "Paddle Up" }; board: Board = { season: 2025, rows: [], top: [], bids: [] }; lead: Code | null = null; feedName = ""; logos = new Map<Code, HTMLImageElement>(); codes: Code[] = [];
  left: Panel; right: Panel; mid: Panel; crestL: Panel; crestR: Panel; purse: Panel; feed: Panel; strip: Panel; roof: Panel; sign: Panel; desk: Panel; private dirty = new Set<Panel>();
  constructor(private look: Look, low: boolean) {
    const k = low ? .72 : 1;
    this.left = new Panel(1024, 552, k, this.dLeft); this.right = new Panel(1024, 552, k, this.dRight); this.mid = new Panel(400, 640, k, this.dMid); this.crestL = new Panel(1024, 232, k, (c, W, H) => this.dCrest(c, W, H, 0)); this.crestR = new Panel(1024, 232, k, (c, W, H) => this.dCrest(c, W, H, 1)); this.purse = new Panel(640, 664, k, this.dPurse); this.feed = new Panel(640, 120, k, this.dFeed); this.strip = new Panel(4096, 72, low ? .5 : 1, this.dStrip, true); this.roof = new Panel(1024, 92, k, this.dRoof); this.sign = new Panel(1024, 110, k, this.dSign); this.desk = new Panel(560, 350, k, this.dDesk); this.all();
  }
  private list() { return [this.left, this.right, this.mid, this.crestL, this.crestR, this.purse, this.feed, this.strip, this.roof, this.sign, this.desk]; }
  all() { for (const p of this.list()) this.dirty.add(p); }
  setWall(w: Wall) { if (JSON.stringify(w) === JSON.stringify(this.wall)) return; const o = this.wall; this.wall = w; for (const p of [this.left, this.right, this.mid]) this.dirty.add(p); if (o.big !== w.big || o.top !== w.top || o.kind !== w.kind) { this.dirty.add(this.strip); this.dirty.add(this.roof); } this.setLead(w.team ?? null); }
  setBoard(b: Board) { const o = this.board; this.board = b; if (o.season !== b.season) this.all(); if (JSON.stringify(o.rows) !== JSON.stringify(b.rows)) this.dirty.add(this.purse); if (JSON.stringify(o.desk) !== JSON.stringify(b.desk)) this.dirty.add(this.desk); if (o.bids.length !== b.bids.length || o.call !== b.call || o.top.length !== b.top.length) { this.dirty.add(this.right); this.dirty.add(this.mid); } if (o.base !== b.base || o.last !== b.last) this.dirty.add(this.left); }
  setLead(c: Code | null) { if (c === this.lead) return; this.lead = c; for (const p of [this.crestL, this.crestR, this.purse, this.mid]) this.dirty.add(p); }
  setFeed(n: string) { if (n === this.feedName) return; this.feedName = n; this.dirty.add(this.feed); }
  flush() { if (!this.dirty.size) return false; for (const p of this.dirty) p.paint(); this.dirty.clear(); return true; }

  /* ---------- painting ---------- */
  private bg(c: CanvasRenderingContext2D, W: number, H: number, a = this.look.ledHi, b = this.look.led) { const g = c.createRadialGradient(W * .5, H * .62, 0, W * .5, H * .55, Math.max(W, H) * .75); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  /** A fan of fine lines in one corner, like the line-work on the real screens. */
  private fan(c: CanvasRenderingContext2D, x: number, y: number, r: number, n = 9, o = .28) { c.save(); c.strokeStyle = this.look.trim; c.lineWidth = 2; for (let i = 0; i < n; i++) { c.globalAlpha = o * (1 - i / n); c.beginPath(); c.arc(x, y, r * (.22 + i * .09), 0, 7); c.stroke(); } c.restore(); }
  private text(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, o: { w?: number; a?: CanvasTextAlign; f?: string; max?: number; st?: string } = {}) { c.fillStyle = o.f ?? "#fff"; c.textAlign = o.a ?? "left"; c.textBaseline = "alphabetic"; let z = size; const set = () => { c.font = `${o.w ?? 800} ${z}px ${F}`; }; set(); if (o.max) while (c.measureText(s).width > o.max && z > 16) { z -= 2; set(); } c.fillText(s, x, y); return z; }
  private dLeft: Draw = (c, W, H) => {
    const w = this.wall, b = this.board, k = this.look, t = w.team ? TEAMS[w.team] : null;
    if (w.kind === "sold" && t) { c.fillStyle = t.main; c.fillRect(0, 0, W, H); c.save(); c.globalAlpha = .16; c.fillStyle = "#fff"; c.beginPath(); c.moveTo(W * .55, 0); c.lineTo(W * .8, 0); c.lineTo(W * .5, H); c.lineTo(W * .25, H); c.fill(); c.restore(); this.text(c, "Sold", 56, 176, 168, { f: t.ink, max: 700 }); this.text(c, w.sub ?? "", 60, 280, 66, { f: t.ink, w: 600, max: W - 120 }); this.text(c, w.big ?? "", 56, 440, 150, { f: t.ink, max: W - 110 }); c.fillStyle = t.second; c.fillRect(0, H - 26, W, 26); return; }
    this.bg(c, W, H); this.fan(c, W, 0, 460); this.fan(c, 0, H, 300, 7, .2);
    if (w.kind === "lot" || w.kind === "rtm") {
      if (w.icon) { c.save(); c.globalAlpha = .15; kit(c, w.icon, W - 190, 230, 380, k.led); c.restore(); }
      this.text(c, w.top ?? "", 60, 108, 64, { w: 600, f: k.soft, max: W - 120 }); this.text(c, w.big ?? "", 56, 252, 158, { max: W - 110 }); this.text(c, w.sub ?? "", 60, 326, 54, { w: 550, max: W - 120 });
      const cells = [["Base", b.base ?? ""], ["Status", w.kind === "rtm" ? "RTM" : b.cap ?? ""], [b.last ? "Last team" : "IPL games", b.last || b.matches || "New"]]; cells.forEach(([h, v], i) => { const x = 60 + i * 306, cw = 286; c.fillStyle = "rgba(0,0,0,.32)"; c.beginPath(); c.roundRect(x, 376, cw, 130, 10); c.fill(); c.fillStyle = k.trim; c.fillRect(x, 376, 8, 130); this.text(c, h, x + 28, 424, 36, { w: 550, f: k.soft }); this.text(c, v, x + 28, 486, 58, { max: cw - 46 }); });
      return;
    }
    if (w.kind === "unsold") { this.text(c, w.big ?? "", W / 2, 270, 170, { a: "center", max: W - 100 }); this.text(c, w.top ?? "", W / 2, 370, 70, { a: "center", w: 600, f: k.soft, max: W - 100 }); return; }
    this.text(c, w.top ?? "", W / 2, 150, 62, { a: "center", w: 600, f: k.soft, max: W - 100 }); this.text(c, w.big ?? "", W / 2, 318, 176, { a: "center", max: W - 90 }); if (w.sub) this.text(c, w.sub, W / 2, 420, 54, { a: "center", w: 500, max: W - 100 });
  };
  private dRight: Draw = (c, W, H) => {
    const w = this.wall, b = this.board, k = this.look, t = w.team ? TEAMS[w.team] : null, im = w.team ? this.logos.get(w.team) : null; const live = w.kind === "lot" || w.kind === "rtm" || w.kind === "sold";
    if (live) {
      if (t) { c.fillStyle = t.main; c.fillRect(0, 0, W, H); c.save(); c.globalAlpha = .12; c.fillStyle = "#fff"; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(600 + i * 150, 0); c.lineTo(660 + i * 150, 0); c.lineTo(380 + i * 150, H); c.lineTo(320 + i * 150, H); c.fill(); } c.restore(); } else { this.bg(c, W, H); this.fan(c, 0, 0, 460); }
      const ink = t ? t.ink : "#fff"; const chart = b.bids.length > 2 && w.kind !== "rtm"; if (im) drawLogo(c, im, 40, 40, 360, chart ? 280 : 420); else if (w.team) this.text(c, w.team, 220, 240, 150, { a: "center", f: ink, max: 340 });
      const x = w.team ? 440 : 60; this.text(c, w.kind === "sold" ? "Sold for" : w.kind === "rtm" ? "Right to Match" : w.team ? "Current bid" : "Base price", x, 126, 58, { w: 600, f: ink }); this.text(c, w.price ?? "", x, 280, 148, { f: ink, max: W - x - 40 });
      if (chart) steps(c, b.bids, 50, 352, W - 100, 160, ink); else if (w.team && b.bids.length) this.text(c, `${b.bids.length} ${b.bids.length === 1 ? "bid" : "bids"}`, x, 370, 58, { w: 550, f: ink });
      return;
    }
    this.bg(c, W, H); this.fan(c, 0, 0, 460); const list = b.top.length ? b.top.slice(0, 4).map(x => [x.c, x.n, crore(x.p)] as const) : [...b.rows].sort((x, y) => y.purse - x.purse).slice(0, 4).map(x => [x.c, TEAMS[x.c].name, crore(x.purse)] as const);
    this.text(c, b.top.length ? "Top buys today, cr" : "Biggest purses, cr", 56, 96, 60, { w: 700 }); list.forEach(([code, n, v], i) => { const y = 128 + i * 102; c.fillStyle = "rgba(0,0,0,.3)"; c.fillRect(50, y, W - 100, 90); c.fillStyle = TEAMS[code].main; c.fillRect(50, y, 120, 90); const l = this.logos.get(code); if (l) drawLogo(c, l, 60, y + 6, 100, 78); this.text(c, n, 196, y + 62, 50, { w: 600, max: 500 }); this.text(c, v, W - 74, y + 64, 58, { a: "right" }); });
  };
  private dMid: Draw = (c, W, H) => {
    const w = this.wall, k = this.look, t = w.team ? TEAMS[w.team] : null, call = this.board.call ?? 0; const hot = w.kind === "lot" && call > 0 && this.board.bids.length;
    if (w.kind === "sold" && t) { c.fillStyle = t.main; c.fillRect(0, 0, W, H); const im = w.team ? this.logos.get(w.team) : null; if (im) drawLogo(c, im, 34, 190, W - 68, 300); this.text(c, w.team!, W / 2, 140, 104, { a: "center", f: t.ink }); return; }
    if (hot) { this.bg(c, W, H, call === 2 ? "#d0142f" : "#c98a1c", call === 2 ? "#5a0714" : "#5a3a06"); this.text(c, "Going", W / 2, 250, 96, { a: "center" }); this.text(c, call === 2 ? "twice" : "once", W / 2, 380, 124, { a: "center", max: W - 40 }); return; }
    this.bg(c, W, H); this.fan(c, W / 2, 330, 420, 11, .3); this.text(c, "IPL auction", W / 2, 96, 52, { a: "center", w: 650, f: k.soft }); this.text(c, String(this.board.season), W / 2, 186, 104, { a: "center" });
    c.save(); c.translate(W / 2, 400); c.rotate(-.22); c.fillStyle = k.trim; c.beginPath(); c.arc(0, -40, 112, 0, 7); c.fill(); c.beginPath(); c.roundRect(-15, 60, 30, 130, 14); c.fill(); c.fillStyle = k.led; c.beginPath(); c.arc(0, -40, 94, 0, 7); c.fill(); if (w.icon) { c.translate(0, -40); c.rotate(.22); kit(c, w.icon, 0, 0, 130, k.led); } else { c.fillStyle = k.trim; c.font = `850 84px ${F}`; c.textAlign = "center"; c.textBaseline = "middle"; c.rotate(.22); c.fillText("UP", -2, -36); } c.restore();
  };
  private dCrest(c: CanvasRenderingContext2D, W: number, H: number, half: number) {
    this.bg(c, W, H, this.look.led, this.look.led); this.fan(c, half ? W : 0, H, 320, 8, .25); const n = Math.ceil(this.codes.length / 2) || 1; const list = half ? this.codes.slice(n) : this.codes.slice(0, n); const step = (W - 60) / Math.max(1, list.length); list.forEach((code, i) => { const x = 30 + step * (i + .5), y = H / 2, r = Math.min(88, step * .46), on = code === this.lead; c.beginPath(); c.arc(x, y, r + (on ? 10 : 4), 0, 7); c.fillStyle = on ? "#fff" : this.look.line; c.globalAlpha = on ? 1 : .55; c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = TEAMS[code].main; c.fill(); const im = this.logos.get(code); if (im) drawLogo(c, im, x - r * .74, y - r * .7, r * 1.48, r * 1.4); else this.text(c, code, x, y + 14, 44, { a: "center", f: TEAMS[code].ink }); if (this.lead && !on) { c.globalAlpha = .45; c.fillStyle = this.look.led; c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.fill(); c.globalAlpha = 1; } });
  }
  private dPurse: Draw = (c, W, H) => {
    this.bg(c, W, H, this.look.led, this.look.led); c.fillStyle = "rgba(0,0,0,.3)"; c.fillRect(0, 0, W, 74); this.text(c, "Purse left, cr", 28, 52, 42, { w: 700 }); this.text(c, "Squad", W - 24, 52, 34, { a: "right", w: 550, f: this.look.soft }); const R = this.board.rows, n = Math.max(1, R.length), rh = (H - 86) / n, top = Math.max(1, ...R.map(r => r.start)); R.forEach((r, i) => { const y = 80 + i * rh, k = TEAMS[r.c], on = r.c === this.lead; if (on) { c.fillStyle = k.main; c.fillRect(0, y, W, rh - 3); } c.fillStyle = k.main; c.fillRect(14, y + 5, 128, rh - 13); this.text(c, r.c, 78, y + rh * .66, 33, { a: "center", f: k.ink }); c.fillStyle = "rgba(255,255,255,.14)"; c.fillRect(160, y + rh * .34, 250, rh * .3); c.fillStyle = on ? k.ink : k.lift; c.fillRect(160, y + rh * .34, 250 * Math.min(1, r.purse / top), rh * .3); this.text(c, crore(r.purse), 548, y + rh * .7, 40, { a: "right", f: on ? k.ink : "#fff" }); this.text(c, String(r.n), W - 26, y + rh * .7, 34, { a: "right", w: 600, f: on ? k.ink : this.look.soft }); });
  };
  private dFeed: Draw = (c, W, H) => { c.fillStyle = "#05070a"; c.fillRect(0, 0, W, H); c.fillStyle = "#e1152d"; c.beginPath(); c.roundRect(24, 30, 116, 60, 8); c.fill(); this.text(c, "Live", 82, 75, 44, { a: "center" }); this.text(c, this.feedName, 168, 78, 50, { w: 600, max: W - 190 }); };
  private dStrip: Draw = (c, W, H) => { c.fillStyle = this.look.led; c.fillRect(0, 0, W, H); const w = this.wall; const name = w.kind === "lot" || w.kind === "rtm" || w.kind === "unsold" || w.kind === "sold" ? `${w.kind === "unsold" ? w.top ?? "" : `${(w.kind === "sold" ? w.sub : w.top) ?? ""} ${w.big ?? ""}`}`.trim() : w.kind === "set" ? w.big ?? "" : `IPL auction ${this.board.season}`; const parts = [name, `IPL auction ${this.board.season}`]; c.font = `780 48px ${F}`; c.textBaseline = "middle"; c.textAlign = "left"; const one = parts.reduce((a, p) => a + c.measureText(p).width + 150, 0), reps = Math.max(1, Math.round(W / one)), pad = W / reps / parts.length; let x = 40; for (let r = 0; r < reps; r++) parts.forEach((p, i) => { x = (r * parts.length + i) * pad + 40; c.fillStyle = i ? this.look.soft : this.look.trim; c.fillText(p, x, H / 2 + 3, pad - 90); c.fillStyle = this.look.line; c.beginPath(); c.arc(x + pad - 62, H / 2, 9, 0, 7); c.fill(); }); };
  private dRoof: Draw = (c, W, H) => { c.fillStyle = "#05060a"; c.fillRect(0, 0, W, H); const w = this.wall; const s = w.kind === "lot" || w.kind === "rtm" ? `${w.top ?? ""} ${w.big ?? ""}`.trim() : w.kind === "sold" ? `${w.sub ?? ""} ${w.big ?? ""}`.trim() : `IPL auction ${this.board.season}`; this.text(c, s, W / 2, 68, 66, { a: "center", f: this.look.trim, max: W - 80 }); };
  private dSign: Draw = (c, W, H) => { c.clearRect(0, 0, W, H); this.text(c, `IPL auction ${this.board.season}`, W / 2, 82, 88, { a: "center", max: W - 40 }); };
  private dDesk: Draw = (c, W, H) => { const d = this.board.desk; c.fillStyle = "#f5f7f9"; c.fillRect(0, 0, W, H); if (!d) { c.fillStyle = "#dfe5ea"; c.fillRect(0, 0, W, 60); return; } const k = TEAMS[d.c]; c.fillStyle = k.main; c.fillRect(0, 0, W, 92); this.text(c, d.purse, 24, 66, 58, { f: k.ink, max: 300 }); this.text(c, d.places, W - 24, 62, 36, { a: "right", w: 600, f: k.ink, max: 220 }); d.needs.forEach(([n, have, want], i) => { const y = 128 + i * 44; this.text(c, n, 24, y + 20, 30, { w: 550, f: "#1b232b" }); for (let j = 0; j < want; j++) { c.fillStyle = j < have ? k.main : "#d3dae0"; c.fillRect(262 + j * 44, y - 4, 38, 26); } }); };
}

/** The price climbing bid by bid, one step per bid, in the colours of whoever held it. */
export function steps(c: CanvasRenderingContext2D, bids: { c: Code; a: number }[], x: number, y: number, w: number, h: number, ink: string) {
  const n = bids.length, lo = Math.min(...bids.map(b => b.a)) * .82, hi = Math.max(...bids.map(b => b.a)); const X = (i: number) => x + w * i / Math.max(1, n - 1), Y = (v: number) => y + h - h * (v - lo) / Math.max(1, hi - lo); c.save(); c.lineWidth = 5; c.strokeStyle = ink; c.globalAlpha = .5; c.beginPath(); bids.forEach((b, i) => { if (!i) c.moveTo(X(0), Y(b.a)); else { c.lineTo(X(i), Y(bids[i - 1].a)); c.lineTo(X(i), Y(b.a)); } }); c.stroke(); c.globalAlpha = 1; const r = Math.max(5, Math.min(13, w / n / 2.4)); bids.forEach((b, i) => { c.beginPath(); c.arc(X(i), Y(b.a), r + 3, 0, 7); c.fillStyle = "#fff"; c.fill(); c.beginPath(); c.arc(X(i), Y(b.a), r, 0, 7); c.fillStyle = TEAMS[b.c].main; c.fill(); }); c.restore();
}
/** Bat, ball, stumps. */
export function kit(c: CanvasRenderingContext2D, k: Kit, x: number, y: number, z: number, seam: string) {
  c.save(); c.translate(x, y); c.scale(z / 100, z / 100); c.fillStyle = "#fff"; c.strokeStyle = "#fff";
  const rr = (a: number, b: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(a, b, w, h, r); c.fill(); };
  const bat = (dx: number, rot: number) => { c.save(); c.translate(dx, 0); c.rotate(rot); rr(-3, -52, 6, 30, 3); c.beginPath(); c.moveTo(-5, -24); c.lineTo(5, -24); c.lineTo(9.5, -14); c.lineTo(9.5, 42); c.quadraticCurveTo(9.5, 50, 0, 50); c.quadraticCurveTo(-9.5, 50, -9.5, 42); c.lineTo(-9.5, -14); c.closePath(); c.fill(); c.restore(); };
  const ball = (dx: number, dy: number, r: number, spin: boolean) => { c.save(); c.translate(dx, dy); c.rotate(spin ? .5 : -.35); c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.globalAlpha = 1; c.strokeStyle = seam; c.lineWidth = r * .07; for (const s of [-.13, 0, .13]) { c.beginPath(); c.ellipse(0, 0, r * (.2 + Math.abs(s)), r, 0, 0, 7); c.stroke(); if (s === 0) break; } c.restore(); };
  if (k === "BAT") bat(0, .5); else if (k === "P" || k === "S") ball(0, 0, 36, k === "S"); else if (k === "AR") { bat(-14, .5); ball(26, -20, 18, false); } else { for (const s of [-18, 0, 18]) rr(s - 3, -34, 6, 80, 3); rr(-20, -41, 18, 5, 2.5); rr(2, -41, 18, 5, 2.5); }
  c.restore();
}
