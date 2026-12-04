import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { Code } from "@/engine/types";
import { logoImage } from "@/lib/teams";

export const F = "'Archivo Variable', 'Archivo', system-ui, sans-serif";
export const WHITE = new THREE.Color("#ffffff");
export type V3 = [number, number, number];
export const mat = (c: THREE.ColorRepresentation, r = .85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
/** Glows by itself. Brighter than 1 makes it bleed light when the picture is finished. */
export const glowMat = (c: THREE.ColorRepresentation, k = 1) => { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false, fog: false }); m.color.multiplyScalar(k); return m; };
export const rand = (s: number) => { let a = s; return () => { a = (a * 16807 + 11) % 2147483647; return (a & 0xfffff) / 0xfffff; }; };
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d")!); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export function rounded(w: number, h: number, d: number, r: number) { const s = new THREE.Shape(); const x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; }
/** A painted label that is drawn again once the team logo has loaded. */
export function logoTex(code: Code, w: number, h: number, draw: (c: CanvasRenderingContext2D, im: HTMLImageElement | null) => void) { const t = canvasTex(w, h, c => draw(c, null)); logoImage(code).then(im => { draw((t.image as HTMLCanvasElement).getContext("2d")!, im); t.needsUpdate = true; }).catch(() => {}); return t; }
export class Spring { v = 0; constructor(public x = 0, public to = 0, private k = 120, private c = 14) {} step(dt: number) { const n = Math.min(4, Math.ceil(dt / .012)); for (let i = 0; i < n; i++) { const h = dt / n; this.v += ((this.to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }
let gt: THREE.Texture | null = null;
export const glowTex = () => gt ??= canvasTex(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,.75)"); g.addColorStop(.35, "rgba(255,255,255,.22)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
export const freshGlow = () => { gt = null; };
export const glowSprite = (c: THREE.ColorRepresentation, size: number, o = 0) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.set(size, size, 1); return s; };

/* ---------- geometry ---------- */
/** Keeps only shape and shading, so any two pieces can be joined into one. */
const bare = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k); return n; };
export const join = (...gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map(bare))!;
export const at = (g: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]) => { g.scale(...s); g.rotateX(r[0]); g.rotateY(r[1]); g.rotateZ(r[2]); g.translate(...p); return g; };
export const box = (w: number, h: number, d: number, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) => at(new THREE.BoxGeometry(w, h, d), p, r);
export const ball = (r: number, p: V3 = [0, 0, 0], s: V3 = [1, 1, 1], seg = 12) => at(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)), p, [0, 0, 0], s);
const UP = new THREE.Vector3(0, 1, 0);
/** A rounded limb between two points. */
export function limb(a: V3, b: V3, r: number, seg = 8) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); const g = new THREE.CapsuleGeometry(r, d.length(), 3, seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); const m = A.add(B).multiplyScalar(.5); g.translate(m.x, m.y, m.z); return g; }
/** A thin bar between two points, for trusses and lit edges. */
export function bar(a: V3, b: V3, w: number, h = w) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); const g = new THREE.BoxGeometry(w, d.length(), h); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); const m = A.add(B).multiplyScalar(.5); g.translate(m.x, m.y, m.z); return g; }
export const weld = (g: THREE.BufferGeometry) => { g.deleteAttribute("uv"); g.deleteAttribute("normal"); const m = mergeVertices(g, .0004); m.computeVertexNormals(); return m; };
export const mesh = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) => { const x = new THREE.Mesh(g, m); x.position.set(...p); x.rotation.set(...r); return x; };
export const plane = (w: number, h: number, m: THREE.Material, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) => mesh(new THREE.PlaneGeometry(w, h), m, p, r);
