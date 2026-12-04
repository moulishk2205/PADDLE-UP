import * as THREE from "three";
import type { Look } from "@/lib/looks";
import { rand } from "./kit";

/* Surfaces drawn once on a canvas: carpet pile, wood grain, table linen and soft contact shadows. */

const tex = (cv: HTMLCanvasElement, srgb = true, repeat: [number, number] = [1, 1], aniso = 8) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = aniso; return t; };
const canvas = (w: number, h = w) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return { cv, c: cv.getContext("2d")! }; };
/** Smooth noise that wraps at the edges, so tiles join without a seam. */
function soft(n: number, r: () => number) { const g = Array.from({ length: n * n }, r); const at = (i: number, j: number) => g[((j % n + n) % n) * n + ((i % n + n) % n)]; return (u: number, v: number) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx; return a + (b - a) * sy; }; }
/** Multiplies every pixel by a little noise: fibre by fibre, with a slower tide of light and dark across the tile. */
function grain(c: CanvasRenderingContext2D, w: number, h: number, r: () => number, fine: number, tide: number, rows = 0) {
  const im = c.getImageData(0, 0, w, h), d = im.data, lo = soft(6, r), mid = soft(22, r);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; const k = 1 + (r() - .5) * fine + (lo(x / w, y / h) - .5) * tide + (mid(x / w, y / h) - .5) * tide * .6 - (rows && y % rows === 0 ? .05 : 0); d[i] = Math.min(255, d[i] * k); d[i + 1] = Math.min(255, d[i + 1] * k); d[i + 2] = Math.min(255, d[i + 2] * k); }
  c.putImageData(im, 0, 0);
}
/** A grey height map of fibres, used to roughen how light falls on cloth and carpet. */
function bumps(size: number, seed: number, weave: boolean) { const { cv, c } = canvas(size); const im = c.createImageData(size, size), d = im.data, r = rand(seed); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4; let v = 128 + (r() - .5) * 150; if (weave) v += ((x >> 1) + (y >> 1)) % 2 ? 26 : -26; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } c.putImageData(im, 0, 0); return cv; }

/** Hotel carpet with a repeating medallion in the ballroom years; a plain loop pile in the arenas. */
export function carpetMat(k: Look, low: boolean) {
  const ball = k.frame === "ballroom", S = low ? 512 : 1024, r = rand(ball ? 41 : 43); const { cv, c } = canvas(S); c.fillStyle = k.floor; c.fillRect(0, 0, S, S);
  if (ball) {
    const m = S / 2; c.strokeStyle = k.weave; c.fillStyle = k.weave; c.lineCap = "round";
    const motif = (cx: number, cy: number) => { for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { c.save(); c.translate(cx + dx, cy + dy); c.globalAlpha = .55; c.lineWidth = S * .012; for (let q = 0; q < 4; q++) { c.rotate(Math.PI / 4); c.strokeRect(-m * .3, -m * .3, m * .6, m * .6); } c.beginPath(); c.arc(0, 0, m * .43, 0, 7); c.stroke(); c.globalAlpha = .32; c.beginPath(); c.arc(0, 0, m * .2, 0, 7); c.fill(); c.globalAlpha = .4; for (let q = 0; q < 8; q++) { c.rotate(Math.PI / 4); c.beginPath(); c.ellipse(m * .32, 0, m * .07, m * .025, 0, 0, 7); c.fill(); } c.restore(); } };
    motif(m / 2, m / 2); motif(m * 1.5, m * 1.5); c.globalAlpha = .4; c.lineWidth = S * .006; for (const [cx, cy] of [[m * 1.5, m / 2], [m / 2, m * 1.5]]) { c.save(); c.translate(cx, cy); c.rotate(Math.PI / 4); c.strokeRect(-m * .12, -m * .12, m * .24, m * .24); c.restore(); }
    c.globalAlpha = .22; c.lineWidth = S * .004; c.beginPath(); for (let i = 0; i <= 4; i++) { const p = i * S / 4; c.moveTo(p, 0); c.lineTo(p, S); c.moveTo(0, p); c.lineTo(S, p); } c.stroke(); c.globalAlpha = 1;
  }
  grain(c, S, S, r, ball ? .16 : .2, ball ? .14 : .2, ball ? 0 : 3);
  const map = tex(cv, true, ball ? [24, 26] : [18, 20]); const bump = tex(bumps(256, 7, false), false, ball ? [140, 150] : [120, 130]);
  return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.4, roughness: .93, metalness: 0 });
}
/** Polished timber: long, slightly wavy grain under a clear lacquer. */
export function woodMat(base = "#4a2c1a", lacquer = .85, low = false) {
  const W = 1024, H = 256, r = rand(57); const { cv, c } = canvas(W, H); c.fillStyle = base; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 150; i++) { const y0 = r() * H, a = 2 + r() * 7, f = (1 + Math.floor(r() * 3)) * Math.PI * 2 / W, ph = r() * 6.3, dark = r() < .62; c.strokeStyle = dark ? `rgba(20,10,4,${.08 + r() * .22})` : `rgba(255,214,170,${.04 + r() * .09})`; c.lineWidth = .6 + r() * 3.4; c.beginPath(); for (let x = 0; x <= W; x += 16) { const y = y0 + Math.sin(x * f + ph) * a + Math.sin(x * f * 3.1 + ph * 2) * a * .25; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  grain(c, W, H, r, .08, .18);
  const m = new THREE.MeshPhysicalMaterial({ map: tex(cv, true, [1, 1], 8), roughness: .42, metalness: 0, clearcoat: low ? 0 : lacquer, clearcoatRoughness: .16 }); return m;
}
/** Table linen: a fine weave with a soft sheen where light grazes it. */
export function clothMat(color = "#f3f4f6", low = false) {
  const bump = tex(bumps(128, 11, true), false, [30, 30]);
  return low ? new THREE.MeshStandardMaterial({ color, roughness: .86 }) : new THREE.MeshPhysicalMaterial({ color, roughness: .82, bumpMap: bump, bumpScale: .6, sheen: .55, sheenRoughness: .55, sheenColor: new THREE.Color("#ffffff") });
}
/** Dark seat leather with a little shine. */
export const leatherMat = (low: boolean) => low ? new THREE.MeshStandardMaterial({ color: "#fff", roughness: .55 }) : new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: .5, clearcoat: .35, clearcoatRoughness: .4 });
/** Brushed chrome for chair bases and stands. */
export const chromeMat = () => new THREE.MeshStandardMaterial({ color: "#b8bec6", roughness: .28, metalness: .95 });

/** The soft dark band where a table's front cloth meets the floor, inside the arc it covers. */
export function arcShadow(r0: number, r1: number, size: number, span = 2.8) { const S = 512, { cv, c } = canvas(S), px = S / size, mid = S / 2; for (let i = 0; i < 26; i++) { const t = i / 25; c.strokeStyle = `rgba(0,0,0,${.07 * (1 - t) ** 1.6})`; c.lineWidth = 2 + t * 70; for (const R of [r0, r1]) { c.beginPath(); c.arc(mid, mid, R * px, Math.PI / 2 - span / 2 - .05, Math.PI / 2 + span / 2 + .05); c.stroke(); } } c.fillStyle = "rgba(0,0,0,.28)"; c.beginPath(); c.arc(mid, mid, r1 * px, Math.PI / 2 - span / 2, Math.PI / 2 + span / 2); c.arc(mid, mid, r0 * px, Math.PI / 2 + span / 2, Math.PI / 2 - span / 2, true); c.fill(); const t = tex(cv, true, [1, 1], 4); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }
/** A round soft shadow, darkest in the middle. */
export function blob() { const S = 128, { cv, c } = canvas(S); const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(0,0,0,.55)"); g.addColorStop(.5, "rgba(0,0,0,.25)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, S, S); const t = tex(cv, true, [1, 1], 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }
export const shadowMat = (map: THREE.Texture, o = 1) => new THREE.MeshBasicMaterial({ map, color: "#000", transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false });
