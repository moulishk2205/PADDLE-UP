import * as THREE from "three";
import { at, ball, bar, box, join, limb, rounded, weld, type V3 } from "./kit";
import { chromeMat, leatherMat } from "./surface";
import type { Kit } from "./assets";

/** pose: 0 both hands on the table, 1 hand on chin, 2 arms folded, 3 right arm free for a paddle. hair: 0 short, 1 side part, 2 long, 3 cap, 4 none */
export interface Person { x: number; y: number; z: number; ry: number; pose: 0 | 1 | 2 | 3 | 4; cloth: string; front: string; skin: string; hair: string; kind: 0 | 1 | 2 | 3 | 4; beard: boolean; ph: number; s: number; seat?: string; chair?: 0 | 1 | 2 | 3; face?: number; fit?: Fit; far?: boolean; near?: boolean }
/** chair: 0 an office chair (team tables, officials), 1 a banquet chair (ballroom guests), 2 none (arena seats are built with the stands), 3 a chair under a fitted cover. pose 4: typing. face and fit pick the Blender models; far marks people seen only from a distance, near those who keep the full model even on a phone. */
export const SKIN = ["#8a5738", "#a56d48", "#bb8259", "#70432a", "#c99a72", "#966040"];
export const HAIR = ["#14100e", "#1d1613", "#0e0c0b", "#2c211b", "#5d5955"];
export const HEAD_Y = 1.29, HEAD_K = 1.08;

const TORSO: [number, number][] = [[.16, .46], [.168, .56], [.16, .68], [.178, .84], [.186, .96], [.16, 1.04], [.085, 1.1], [.058, 1.12]];
const SX = 1.2, SZ = .74;
export const torso = (seg = 18) => at(new THREE.LatheGeometry(TORSO.map(([r, y]) => new THREE.Vector2(r, y)), seg), [0, 0, 0], [0, 0, 0], [SX, 1, SZ]);
/** The shirt showing in a V between the lapels. */
export function shirtFront() { const pts = TORSO.slice(2).map(([r, y]) => new THREE.Vector2(r + .007, y)); const g = new THREE.LatheGeometry(pts, 6, -.34, .68); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.min(1, Math.max(.04, (p.getY(i) - .68) / .36)); p.setX(i, p.getX(i) * k); } g.scale(SX, 1, SZ); g.computeVertexNormals(); return g; }
export function headGeo(seg = 22) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * .8)); shape(g, 1); return weld(g);
}
function shape(g: THREE.BufferGeometry, k: number) {
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let X = x * .088, Z = z * .106; const Y = y * .122; if (y < 0) { const t = -y; X *= 1 - .3 * t * t; Z *= z > 0 ? 1 - .05 * t : 1 - .3 * t; if (z > 0) Z += .014 * t * (1 - Math.abs(x)); } else { Z *= z < 0 ? 1.07 : 1 - .06 * y; X *= 1 + .04 * (1 - y); } if (z > .45 && k === 1) { const ex = Math.abs(X) - .034, ey = Y - .012; Z -= .012 * Math.exp(-(ex * ex + ey * ey) / .0005); } p.setXYZ(i, X * k, Y * k, Z * k); }
}
export const skinHead = (seg = 22) => join(headGeo(seg), ball(.02, [0, -.014, .106], [.62, 1.15, .8], 10), ball(.028, [-.09, -.004, -.004], [.4, 1, .7], 8), ball(.028, [.09, -.004, -.004], [.4, 1, .7], 8), at(new THREE.CylinderGeometry(.046, .058, .13, 12), [0, -.15, -.012]));
export const faceGeo = () => join(...[-1, 1].flatMap(k => [ball(.0115, [k * .034, .01, .094], [1.15, .72, .6], 8), box(.036, .008, .012, [k * .035, .036, .098], [0, k * .25, k * -.08])]), box(.04, .006, .008, [0, -.06, .097]));
export function hairGeo(kind: 0 | 1 | 2 | 3) {
  const cap = (len: number, k: number, tilt: number, seg = 18) => { const g = new THREE.SphereGeometry(1, seg, 10, 0, 6.2832, 0, len); shape(g, k); g.computeVertexNormals(); return at(g, [0, .006, -.01], [tilt, 0, 0]); };
  if (kind === 0) return join(cap(1.32, 1.075, -.24));
  if (kind === 1) return join(cap(1.36, 1.1, -.26), ball(.07, [.018, .098, .022], [1.15, .5, 1.05], 12), ball(.05, [-.04, .092, .04], [1, .5, .9], 10));
  if (kind === 2) return join(cap(1.5, 1.1, -.3), ball(.1, [0, -.06, -.062], [.98, 1.6, .6], 14), ball(.045, [-.085, -.04, -.005], [.55, 2, .9], 10), ball(.045, [.085, -.04, -.005], [.55, 2, .9], 10));
  return join(cap(1.28, 1.13, -.1), at(new THREE.CylinderGeometry(.085, .085, .014, 18, 1, false, -1.2, 2.4), [0, .036, .075], [.1, 0, 0]));
}
export function beardGeo() { const g = new THREE.SphereGeometry(1, 16, 6, .12 * Math.PI, .76 * Math.PI, 1.92, .85); shape(g, 1.05); g.computeVertexNormals(); return g; }
const SH: V3 = [.235, .985, 0];
const mir = (v: V3): V3 => [-v[0], v[1], v[2]];
/** Elbow and wrist for each arm in each pose. `r` is the person's right, at negative x when facing +z. */
const ARMS: { l: [V3, V3]; r: [V3, V3] | null }[] = [
  { l: [[.29, .76, .12], [.13, .83, .38]], r: [[-.29, .76, .12], [-.12, .83, .4]] },
  { l: [[.28, .76, .14], [-.02, .82, .34]], r: [[-.22, .84, .28], [-.055, 1.16, .165]] },
  { l: [[.29, .77, .1], [-.11, .85, .22]], r: [[-.29, .77, .1], [.11, .88, .24]] },
  { l: [[.29, .76, .12], [.12, .83, .36]], r: null },
];
export const bodyGeo = (pose: number, seg = 8) => { const a = ARMS[pose]; const arm = (s: V3, [e, w]: [V3, V3]) => [limb(s, e, .068, seg), limb(e, w, .054, seg)]; return join(torso(seg * 2), ball(.092, [SH[0] - .02, SH[1] - .01, 0], [1, .9, .9], 10), ball(.092, [-SH[0] + .02, SH[1] - .01, 0], [1, .9, .9], 10), ...arm(SH, a.l), ...(a.r ? arm(mir(SH), a.r) : []), limb([.1, .5, .05], [.12, .53, .42], .085, seg), limb([-.1, .5, .05], [-.12, .53, .42], .085, seg)); };
export const handGeo = (pose: number) => { const a = ARMS[pose]; return join(ball(.048, a.l[1], [1, .75, 1.15], 10), ...(a.r ? [ball(.048, a.r[1], [1, .8, 1.1], 10)] : [])); };
/** A high-backed office chair, as at every team table: padded seat, back and arms over a five-star base. */
export const officeChair = (): [THREE.BufferGeometry, THREE.BufferGeometry] => {
  const back = rounded(.46, .66, .08, .1); back.rotateX(-.1); back.translate(0, .86, -.28);
  const soft = join(at(rounded(.5, .48, .1, .07), [0, .41, .01], [-Math.PI / 2, 0, 0]), back, box(.07, .035, .3, [.28, .64, .02]), box(.07, .035, .3, [-.28, .64, .02]));
  const legs: THREE.BufferGeometry[] = []; for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4 + .3, x = Math.sin(a) * .3, z = Math.cos(a) * .3; legs.push(bar([0, .1, 0], [x, .055, z], .045, .035), ball(.03, [x, .03, z], [1, 1, 1], 6)); }
  const frame = join(...legs, at(new THREE.CylinderGeometry(.024, .03, .26, 10), [0, .23, 0]), box(.3, .03, .3, [0, .345, 0]), bar([.28, .36, -.06], [.28, .62, 0], .03), bar([-.28, .36, -.06], [-.28, .62, 0], .03), bar([0, .37, -.18], [0, .6, -.3], .05, .03));
  return [soft, frame];
};
/** A gilt banquet chair with a padded seat, as in a hotel ballroom. */
export const banquetChair = (): [THREE.BufferGeometry, THREE.BufferGeometry] => {
  const soft = at(rounded(.42, .4, .06, .05), [0, .47, 0], [-Math.PI / 2, 0, 0]); const f: THREE.BufferGeometry[] = [];
  for (const x of [-.19, .19]) { for (const z of [-.18, .18]) f.push(bar([x, 0, z], [x, .45, z], .028)); f.push(bar([x, .45, -.18], [x * 1.04, .98, -.25], .028), bar([x, .16, -.18], [x, .16, .18], .016)); }
  for (const y of [.6, .72, .84, .97]) f.push(bar([-.19, y, -.21 - (y - .45) * .07], [.19, y, -.21 - (y - .45) * .07], y > .9 ? .03 : .016));
  return [soft, join(...f)];
};

/* ---------- people modelled in Blender ---------- */
/** Ten made-up faces. `w` marks the women. The tone matches the hands to the face. */
export const FACES: { id: string; tone: string; w?: boolean }[] = [{ id: "A", tone: "#a87450" }, { id: "B", tone: "#8f5e42" }, { id: "C", tone: "#94613f" }, { id: "D", tone: "#d3a283" }, { id: "E", tone: "#7a4c33" }, { id: "H", tone: "#c08d6b" }, { id: "F", tone: "#b98360", w: true }, { id: "G", tone: "#a06a49", w: true }];
export type Fit = "suit" | "polo" | "blazer";
/** How far forward the neck sits in each pose, in metres (from art/body.py). */
const NECK_Z = [.066, .074, -.034, .066, .082]; export const NECK_Y = 1.25, SHOULDER: V3 = [-.202, 1.023, .015];
/** Clothes: the sheet holds how much shirt (r), how much skin (g) and the shade (b). The colours come from each person. */
export function clothesMat(kit: Kit, blouse = false) {
  const m = new THREE.MeshStandardMaterial({ map: kit.tex.bodies, normalMap: kit.tex.bodiesN, roughness: 1 }); m.normalScale.set(1, 1);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aFront; attribute vec3 aSkin; varying vec3 vFront; varying vec3 vSkin; varying float vUp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFront = aFront; vSkin = aSkin; vUp = position.y;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vFront; varying vec3 vSkin; varying float vUp; float skinK;").replace("#include <map_fragment>", `vec4 mk = texture2D(map, vMapUv); skinK = smoothstep(.35, .65, mk.g); float frontK = smoothstep(.35, .65, mk.r); ${blouse ? "float cover = 1. - smoothstep(1.125, 1.135, vUp); frontK = max(frontK, skinK * cover); skinK *= 1. - cover;" : ""} diffuseColor.rgb = mix(mix(vColor.rgb, vFront, frontK), vSkin, skinK) * mk.b * mk.b;`).replace("#include <color_fragment>", "").replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.9, .52, skinK);")
      .replace("#include <lights_physical_fragment>", "float rimK = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.); diffuseColor.rgb *= 1. + rimK * mix(.9, .25, skinK); diffuseColor.rgb += vec3(.05, .012, .006) * rimK * skinK;\n#include <lights_physical_fragment>");
  }; m.customProgramCacheKey = () => "clothes" + blouse; return m;
}
export function facesMat(kit: Kit) {
  const m = new THREE.MeshStandardMaterial({ map: kit.tex.heads, normalMap: kit.tex.headsN, roughness: .56 }); m.normalScale.set(.9, .9);
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <lights_physical_fragment>", "float rimK = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.); float lum = dot(diffuseColor.rgb, vec3(.33)); diffuseColor.rgb += vec3(.07, .018, .009) * rimK * smoothstep(.04, .16, lum);\n#include <lights_physical_fragment>\nmaterial.specularColor *= mix(.35, 1., smoothstep(.015, .12, lum));"); }; return m;
}
/** Gives a mesh made of clothesMat its colours, one set per person. */
export function dress(g: THREE.BufferGeometry, who: { front: string; tone: string }[]) { const c = new THREE.Color(), f = new Float32Array(who.length * 3), k = new Float32Array(who.length * 3); who.forEach((p, i) => { c.set(p.front).toArray(f, i * 3); c.set(p.tone).toArray(k, i * 3); }); g.setAttribute("aFront", new THREE.InstancedBufferAttribute(f, 3)); g.setAttribute("aSkin", new THREE.InstancedBufferAttribute(k, 3)); return g; }

export class People {
  list: Person[] = []; private yaw: number[] = []; private pitch: number[] = [];
  private bodies: { m: THREE.InstancedMesh; h: THREE.InstancedMesh; ids: number[] }[] = []; private head!: THREE.InstancedMesh; private face!: THREE.InstancedMesh; private front!: THREE.InstancedMesh; private hair: { m: THREE.InstancedMesh; ids: number[] }[] = []; private o = new THREE.Object3D(); private q = new THREE.Object3D();
  add(p: Person) { this.list.push(p); this.yaw.push(0); this.pitch.push(0); return this.list.length - 1; }
  private kit = false; private groups: { m: THREE.InstancedMesh; ids: number[]; head: boolean }[] = [];
  /** The same crowd made from the Blender models: one draw for each kind of body and each face. */
  private buildKit(scene: THREE.Scene, low: boolean, kit: Kit) {
    this.kit = true; const L = this.list, cm = clothesMat(kit), fm = facesMat(kit), c = new THREE.Color(); const by = new Map<string, number[]>(); const put = (k: string, i: number) => { const a = by.get(k); if (a) a.push(i); else by.set(k, [i]); };
    L.forEach((p, i) => { const f = FACES[p.face ?? 0], far = p.far || (low && !p.near); const fit = f.w && p.fit !== "polo" ? "blazer" : p.fit ?? "suit"; const pose = fit === "blazer" ? (p.pose === 4 ? 4 : p.pose === 3 ? 3 : 0) : p.pose; const body = fit === "blazer" && pose === 3 ? "body_suit_3" : `body_${fit}_${pose}`; put("b:" + (far ? { suit: pose === 2 ? "body_suit_2_far" : "body_suit_0_far", polo: "body_polo_0_far", blazer: "body_blazer_0_far" }[fit] : body), i); put(`h:head_${f.id}${far ? "_far" : ""}`, i); if (p.chair === 3) put(far ? "c:chair_far" : "c:chair", i); });
    for (const [k, ids] of by) {
      const g = kit.geo(k.slice(2)); if (!g) throw new Error("missing model " + k); const head = k[0] === "h", seat = k[0] === "c"; if (!head) dress(g, ids.map(i => ({ front: L[i].front, tone: FACES[L[i].face ?? 0].tone })));
      const m = new THREE.InstancedMesh(g, head ? fm : cm, ids.length); ids.forEach((id, i) => m.setColorAt(i, head ? c.setScalar(.92 + (L[id].ph % 1) * .14) : c.set(seat ? L[id].seat ?? "#1a1d24" : L[id].cloth))); m.frustumCulled = false; m.userData.far = k.endsWith("_far"); scene.add(m);
      if (seat) ids.forEach((id, i) => { const p = L[id]; this.o.position.set(p.x, p.y, p.z); this.o.rotation.set(0, p.ry, 0); this.o.scale.setScalar(1); this.o.updateMatrix(); m.setMatrixAt(i, this.o.matrix); }); else { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.groups.push({ m, ids, head }); }
    }
  }
  build(scene: THREE.Scene, low: boolean, kit: Kit | null = null) {
    if (kit) { this.buildKit(scene, low, kit); this.chairs(scene, low); this.update(0, 1, () => null, () => 0, () => false); return; }
    const N = this.list.length, seg = low ? 6 : 8; const inst = (g: THREE.BufferGeometry, rough: number, ids: number[], col: (p: Person) => string) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: "#fff", roughness: rough }), ids.length); const c = new THREE.Color(); ids.forEach((id, i) => m.setColorAt(i, c.set(col(this.list[id])))); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; }; const all = this.list.map((_, i) => i);
    for (const k of [0, 1, 2, 3]) { const ids = all.filter(i => this.list[i].pose === k); if (ids.length) this.bodies.push({ ids, m: inst(bodyGeo(k, seg), .84, ids, p => p.cloth), h: inst(handGeo(k), .6, ids, p => p.skin) }); }
    this.head = inst(skinHead(low ? 14 : 22), .58, all, p => p.skin); this.face = inst(faceGeo(), .5, all, () => "#1b1411"); this.front = inst(shirtFront(), .8, all, p => p.front);
    for (const k of [0, 1, 2, 3] as const) { const ids = all.filter(i => this.list[i].kind === k); if (ids.length) this.hair.push({ ids, m: inst(hairGeo(k), .8, ids, p => p.hair) }); }
    const b = all.filter(i => this.list[i].beard); if (b.length) this.hair.push({ ids: b, m: inst(beardGeo(), .9, b, p => p.kind === 3 ? "#1a1411" : p.hair) });
    this.chairs(scene, low);
    this.update(0, 1, () => null, () => 0, () => false);
  }
  private chairs(scene: THREE.Scene, low: boolean) {
    const all = this.list.map((_, i) => i); const c = new THREE.Color(); for (const kind of [0, 1] as const) { const ids = all.filter(i => (this.list[i].chair ?? 0) === kind); if (!ids.length) continue; const [soft, frame] = kind ? banquetChair() : officeChair(); const pad = new THREE.InstancedMesh(soft, leatherMat(low), ids.length), steel = new THREE.InstancedMesh(frame, kind ? new THREE.MeshStandardMaterial({ color: "#c9a560", roughness: .32, metalness: .85 }) : chromeMat(), ids.length); ids.forEach((id, i) => { const p = this.list[id]; this.o.position.set(p.x, p.y, p.z); this.o.rotation.set(0, p.ry, 0); this.o.scale.setScalar(1); this.o.updateMatrix(); pad.setMatrixAt(i, this.o.matrix); steel.setMatrixAt(i, this.o.matrix); pad.setColorAt(i, c.set(p.seat ?? "#151a20")); }); pad.frustumCulled = steel.frustumCulled = false; steel.userData.prop = true; scene.add(pad, steel); }
  }
  /** Everyone breathes, shifts, and looks at whatever has the room's attention. */
  update(t: number, dt: number, look: (i: number) => THREE.Vector3 | null, lean: (i: number) => number, joy: (i: number) => boolean) {
    const { o, q } = this; const N = this.list.length; const Hm: THREE.Matrix4[] = this.hm.length === N ? this.hm : (this.hm = this.list.map(() => new THREE.Matrix4())), Bm = this.bm.length === N ? this.bm : (this.bm = this.list.map(() => new THREE.Matrix4()));
    for (let i = 0; i < N; i++) {
      const p = this.list[i]; const l = lean(i), j = joy(i); const T = look(i); let want = Math.sin(t * .21 + p.ph * 2.3) * .28, up = -.05 + Math.sin(t * .4 + p.ph * 3) * .05; if (T) { let d = Math.atan2(T.x - p.x, T.z - p.z) - p.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); want = THREE.MathUtils.clamp(d, -1.3, 1.3) + Math.sin(t * .5 + p.ph) * .06; up = -.04; } const k = 1 - Math.exp(-dt * (2.2 + p.ph * .35)); this.yaw[i] += (want - this.yaw[i]) * k; this.pitch[i] += (up - this.pitch[i]) * k; const y = this.yaw[i];
      const bob = j ? Math.abs(Math.sin(t * 8 + p.ph)) * .08 : Math.sin(t * 1.3 + p.ph) * .004; o.position.set(p.x, p.y + bob, p.z); o.rotation.set(l * .6, p.ry + y * .22 + Math.sin(t * .55 + p.ph * 2) * .02, j ? Math.sin(t * 8 + p.ph) * .05 : 0, "YXZ"); o.scale.setScalar(p.s); o.updateMatrix(); Bm[i].copy(o.matrix);
      if (this.kit) q.position.set(0, NECK_Y, NECK_Z[p.pose]); else q.position.set(0, HEAD_Y, .02); q.rotation.set(this.pitch[i], y * .78, Math.sin(t * .33 + p.ph * 4) * .03, "YXZ"); q.scale.setScalar(this.kit ? 1 : HEAD_K); q.updateMatrix(); Hm[i].multiplyMatrices(o.matrix, q.matrix);
    }
    if (this.kit) { for (const g of this.groups) { const M = g.head ? Hm : Bm; for (let i = 0; i < g.ids.length; i++) g.m.setMatrixAt(i, M[g.ids[i]]); g.m.instanceMatrix.needsUpdate = true; } return; }
    for (const b of this.bodies) { b.ids.forEach((id, i) => { b.m.setMatrixAt(i, Bm[id]); b.h.setMatrixAt(i, Bm[id]); }); b.m.instanceMatrix.needsUpdate = b.h.instanceMatrix.needsUpdate = true; }
    for (let i = 0; i < N; i++) { this.head.setMatrixAt(i, Hm[i]); this.face.setMatrixAt(i, Hm[i]); this.front.setMatrixAt(i, Bm[i]); } this.head.instanceMatrix.needsUpdate = this.face.instanceMatrix.needsUpdate = this.front.instanceMatrix.needsUpdate = true;
    for (const h of this.hair) { h.ids.forEach((id, i) => h.m.setMatrixAt(i, Hm[id])); h.m.instanceMatrix.needsUpdate = true; }
  }
  private hm: THREE.Matrix4[] = []; private bm: THREE.Matrix4[] = [];
  /** Where a person's body is right now, so an arm can hang from the shoulder. */
  frame(i: number) { return this.bm[i]; }
}
