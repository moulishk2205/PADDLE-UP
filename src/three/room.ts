import * as THREE from "three";
import type { Look } from "@/lib/looks";
import type { Kit } from "./assets";
import type { Screens } from "./screens";
import { F, glowMat, glowSprite, mesh, plane, canvasTex, glowTex, bar, box, at, join, mat, rounded, rand, type V3 } from "./kit";
import { carpetTex, grainTex, woodTex } from "./surface";
import { BACK, DECK, FRONT, pressPit, stands, type Room } from "./stage";

/** Flat pictures laid over a model by its own size in metres, so carpet and timber keep their scale everywhere. */
function metres(g: THREE.BufferGeometry, size: number, wide = 1) {
  const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); const [s, t] = b > a && b > c ? [x, z] : a > c ? [z, y] : [x, y]; u[i * 2] = s / (size * wide); u[i * 2 + 1] = t / size; }
  g.setAttribute("uv1", g.attributes.uv); g.setAttribute("uv", new THREE.BufferAttribute(u, 2)); return g;
}
/** Colours are stored as square roots so the dark ones survive in eight bits. */
function unpack(g: THREE.BufferGeometry, k: number, square: boolean) { const c = g.attributes.color, a = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) for (let j = 0; j < 3; j++) { const v = c.getComponent(i, j); a[i * 3 + j] = (square ? v * v : v) * k; } g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; }

/** A hall modelled and lit in Blender. Its light is already in the pictures, so it costs almost nothing to draw. */
export function buildHall(s: THREE.Scene, k: Look, sc: Screens, kit: Kit, season: number, low: boolean, calm: boolean): Room {
  const room: Room = { strips: [], beams: [], beamMats: [], flares: [], gobos: [], blinders: glowMat("#ff7a2e", 1.5), ticker: sc.strip.tex, feed: null, jib: new THREE.Group(), motes: null, gloss: null, press: [], lit: [] }; const H = kit.hall, G = (n: string) => H.geo.get(n)?.clone(); const hotel = k.frame === "ballroom" || k.frame === "house";
  const baked = (map: THREE.Texture | null, light: THREE.Texture, max: number, colour: boolean) => { const l = light.clone(); l.channel = 1; const m = new THREE.MeshBasicMaterial({ map, vertexColors: colour, lightMap: l, lightMapIntensity: max * Math.PI }); room.lit.push({ m, k: max * Math.PI }); return m; };
  const floor = G("floor"), lit = G("lit"), wood = G("wood"), fine = G("fine"), glow = G("glow"), tint = G("tint"), blind = G("blind"); if (!floor || !lit || !fine) throw new Error("hall is missing parts"); const put = (g: THREE.BufferGeometry, m: THREE.Material) => { const x = mesh(g, m); x.userData.prop = true; x.matrixAutoUpdate = false; s.add(x); return x; };
  put(metres(floor, 3.2), baked(carpetTex(k, season, low), H.floor, H.k.floor, false)); put(metres(lit, 1.6), baked(grainTex(low), H.walls, H.k.walls, true)); if (wood) put(metres(wood, .5, 4), baked(woodTex(low), H.walls, H.k.walls, true)); put(unpack(fine, H.k.fine, true), new THREE.MeshBasicMaterial({ vertexColors: true }));
  const shine = (g: THREE.BufferGeometry | undefined, m: THREE.MeshBasicMaterial) => { if (g) put(g, m); }; const gm = glowMat("#ffffff", 1.35); gm.vertexColors = true; shine(glow, gm); const tm = glowMat(k.line, 1.25); room.strips.push(tm); shine(tint, tm); shine(blind, room.blinders);
  /* the big screens */
  const screen = (m: THREE.Material, w: number, h: number, p: V3, ry = 0) => { const g = plane(w, h, m, p, [0, ry, 0]); s.add(g); return g; }; const TX = 13.9, TZ = BACK + 1.5, TR = .36;
  screen(sc.left.mat, 7.9, 4.26, [-6.25, 4.3, BACK]); screen(sc.right.mat, 7.9, 4.26, [6.25, 4.3, BACK]); screen(sc.mid.mat, 3.6, 5.76, [0, 4.7, BACK - .5]); if (k.frame !== "house") { screen(sc.crestL.mat, 7.9, 1.79, [-6.25, 8, BACK - .1]); screen(sc.crestR.mat, 7.9, 1.79, [6.25, 8, BACK - .1]); }
  screen(sc.purse.mat, 5.4, 5.6, [TX, 4.15, TZ], -TR); screen(sc.feed.mat, 5.4, 1.01, [-TX, 1.85, TZ], TR); room.feed = screen(new THREE.MeshBasicMaterial({ ...(low ? { map: markTex(k) } : { color: "#000" }), toneMapped: false, fog: false }), 5.4, 3.38, [-TX, 4.1, TZ], TR); screen(sc.roof.mat, 5.4, .49, [-TX, 6.7, TZ], TR);
  screen(sc.strip.mat, k.frame === "house" || hotel ? 31 : 30, .5, [0, .62, FRONT + .035]); if (k.frame === "gable") for (const q of [-1, 1]) { const g = new THREE.Group(); g.position.set(q * 7.6 * Math.cos(.32), 12.4 - 7.6 * Math.sin(.32), -15); g.rotation.z = -q * .32; g.add(plane(14.4, 1.15, sc.roof.mat, [0, 0, .19])); s.add(g); }
  const sign = new THREE.MeshBasicMaterial({ map: sc.sign.tex, transparent: true, toneMapped: false, fog: false }); if (k.frame !== "ballroom" && k.frame !== "gable") s.add(plane(...(k.frame === "house" ? [5.2, .56] : [8, .86]) as [number, number], sign, [0, k.frame === "house" ? 8.5 : 9.5, k.frame === "house" ? -22.2 : BACK + .4])); const ds = plane(6, .62, sign.clone(), [8.6, DECK + .42, FRONT - 1.655]); s.add(ds);
  /* star shapes thrown on the carpet, air you can see the light in, and the crew */
  if (!hotel) { const star = canvasTex(512, 512, c => { c.clearRect(0, 0, 512, 512); c.translate(256, 256); c.strokeStyle = "#fff"; c.lineWidth = 13; for (let r = 0; r < 6; r++) { c.save(); c.rotate(r * Math.PI / 6); c.strokeRect(-118, -118, 236, 236); c.restore(); } }); for (const [x, z, r] of [[-4.9, -13.2, 1.6], [4.9, -13.2, 1.6], [0, -8.6, 1.3]] as const) { const g = plane(r * 2, r * 2, new THREE.MeshBasicMaterial({ map: star, color: k.gobo, transparent: true, opacity: .34, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), [x, .03, z], [-Math.PI / 2, 0, 0]); room.gobos.push(g); s.add(g); } }
  air(s, k, room, low, calm, hotel); crew(s, room); if (!low) room.press = pressPit(s, kit, rand(47), hotel ? 0 : -1.7); /* clear of the nearest desk */ if (!hotel) stands(s, k, rand(91), low, room, false); return room;
}
/** What the live screen shows when there is no live picture: the game's own mark. */
export const markTex = (k: Look) => canvasTex(640, 400, c => {
  const g = c.createRadialGradient(320, 190, 20, 320, 200, 420); g.addColorStop(0, k.ledHi); g.addColorStop(1, k.led); c.fillStyle = g; c.fillRect(0, 0, 640, 400); c.translate(320, 168); c.rotate(-.22); c.fillStyle = k.trim; c.beginPath(); c.arc(0, 0, 104, 0, 7); c.fill(); c.beginPath(); c.roundRect(-14, 92, 28, 104, 13); c.fill(); c.fillStyle = k.led; c.beginPath(); c.arc(0, 0, 88, 0, 7); c.fill(); c.rotate(.22); c.fillStyle = k.trim; c.font = `850 80px ${F}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("UP", 0, 5);
});
/** Beams, flares and floating dust. A hotel hall gets far less of it than an arena. */
function air(s: THREE.Scene, k: Look, room: Room, low: boolean, calm: boolean, hotel: boolean) {
  const up = k.frame === "gable" || k.frame === "arcs" ? 2.6 : k.frame === "swoop" ? 1.2 : 0, top = hotel ? 10 : 11, n = hotel ? 4 : 8;
  for (let i = 0; i < (low ? 5 : 9); i++) { const f = glowSprite(i % 3 ? "#fff4dc" : k.line, (hotel ? .9 : 1.5) + (i % 3) * .4, .5); f.position.set(-12 + i * (low ? 6 : 3), top - .1 + up, -13.3); room.flares.push(f); s.add(f); }
  const cone = canvasTex(8, 128, c => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(.45, "rgba(255,255,255,.2)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 8, 128); });
  for (let i = 0; i < n; i++) { const m = new THREE.MeshBasicMaterial({ map: cone, color: "#fff", transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); const g = new THREE.CylinderGeometry(.07, 1.15, 11, 18, 1, true); g.translate(0, -5.5, 0); const c = mesh(g, m, [(i - (n - 1) / 2) * (hotel ? 5.4 : 3.2), top + up, -13.4], [.16, 0, 0]); c.userData.prop = true; room.beamMats.push(m); room.beams.push(c); s.add(c); }
  if (!low && !calm) { const c = hotel ? 90 : 200, p = new Float32Array(c * 3); for (let i = 0; i < c; i++) { p[i * 3] = (Math.random() - .5) * 24; p[i * 3 + 1] = 1 + Math.random() * 8; p[i * 3 + 2] = -16 + Math.random() * 20; } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); room.motes = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(), color: "#e9f0ff", size: .05, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false })); s.add(room.motes); }
}
/** The camera crane that sweeps over the front rows. */
function crew(s: THREE.Scene, room: Room) {
  const m = mat("#0b0c11", .5, .3); room.jib.position.set(13.9, 0, -13.2); room.jib.add(mesh(join(box(.7, .5, .7, [0, .25, 0]), bar([0, 0, 0], [0, 1.9, 0], .14)), m)); const a = new THREE.Group(); a.position.y = 1.9; a.add(mesh(join(bar([0, 0, -1.6], [0, 0, 6.4], .13), bar([0, .3, -1], [0, .12, 6.2], .04), box(.5, .5, .5, [0, 0, -1.7]), box(.3, .34, .5, [0, -.32, 6.5]), at(new THREE.CylinderGeometry(.1, .12, .24, 12), [0, -.32, 6.86], [Math.PI / 2, 0, 0])), m), mesh(at(new THREE.SphereGeometry(.05, 8, 6), [0, -.1, 6.78]), glowMat("#ff2236", 1.6))); a.rotation.x = -.36; room.jib.add(a); s.add(room.jib); void rounded;
}
