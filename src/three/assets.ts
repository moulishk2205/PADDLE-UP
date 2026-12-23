import * as THREE from "three";
import { PLANS } from "./plan";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** Models made in Blender (see art/). Everything is fetched once and shared; each hall makes its own copies of what it changes. */
export interface Kit { geo: (name: string) => THREE.BufferGeometry | null; tex: Record<string, THREE.Texture>; hall: { geo: Map<string, THREE.BufferGeometry>; floor: THREE.Texture; walls: THREE.Texture; k: { floor: number; walls: number; fine: number } } }
const BASE = "/3d/"; interface Pack { geo: Map<string, THREE.BufferGeometry>; extra: Record<string, number> } const files = new Map<string, Promise<Pack>>(); const maps = new Map<string, Promise<THREE.Texture>>();

function glb(name: string) {
  let p = files.get(name); if (p) return p;
  p = new GLTFLoader().loadAsync(`${BASE}${name}.glb`).then(g => { const out = new Map<string, THREE.BufferGeometry>(); g.scene.updateMatrixWorld(true); g.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; out.set(m.name, tuck(m.name, plain(m.geometry, m.matrixWorld))); }); return { geo: out, extra: g.scene.userData as Record<string, number> }; });
  p.catch(() => files.delete(name)); files.set(name, p); return p;
}
/** The files hold 16-bit positions to stay small. Here they become ordinary metres. */
function plain(g: THREE.BufferGeometry, m: THREE.Matrix4) {
  const p = g.attributes.position, n = p.count, a = new Float32Array(n * 3), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; }
  g.setAttribute("position", new THREE.BufferAttribute(a, 3)); g.computeBoundingSphere(); g.boundingBox = null; return g;
}
/** Long hair runs down behind the neck. Its front edge sat a few millimetres proud of the throat and showed as a black patch in an open collar, so it is pushed back out of sight. */
function tuck(name: string, g: THREE.BufferGeometry) {
  if (!/^head_[FGW]/.test(name)) return g; const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -.155 && Math.abs(p.getX(i)) < .075 && p.getZ(i) > -.045) p.setZ(i, -.045); p.needsUpdate = true; return g;
}
function image(file: string, srgb: boolean) {
  let p = maps.get(file); if (p) return p;
  p = new THREE.TextureLoader().loadAsync(BASE + file).then(t => { t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; }); p.catch(() => maps.delete(file)); maps.set(file, p); return p;
}
/** Loads the people, and the room for one season. Resolves to null if anything is missing, so the hall can fall back to plain shapes. */
export async function loadKit(season: number, low: boolean): Promise<Kit | null> {
  const s = low ? "-s" : ""; const pics: [string, string, boolean][] = [["heads", `heads${s}.webp`, true], ["headsN", `heads-n${s}.webp`, false], ["bodies", `bodies${s}.webp`, false], ["bodiesN", `bodies-n${s}.webp`, false]];
  try {
    const y = season in PLANS ? season : 2027; const [people, props, hall, floor, walls, ...t] = await Promise.all([glb("people"), glb("props"), glb(`hall-${y}`), image(`hall-${y}-floor.webp`, true), image(`hall-${y}-walls.webp`, true), ...pics.map(([, f, c]) => image(f, c))]);
    const tex: Record<string, THREE.Texture> = {}; pics.forEach(([k], i) => { tex[k] = t[i]; }); const sets = [people.geo, props.geo];
    const e = hall.extra; return { tex, hall: { geo: hall.geo, floor, walls, k: { floor: e.floor, walls: e.walls, fine: e.fine } }, geo: n => { for (const m of sets) { const g = m.get(n); if (g) return g.clone(); } return null; } };
  } catch (e) { console.warn("3D models not loaded, using plain shapes", e); return null; }
}
