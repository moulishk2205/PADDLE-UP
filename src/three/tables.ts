import * as THREE from "three";
import type { Code } from "@/engine/types";
import { TEAMS, drawLogo } from "@/lib/teams";
import type { Look } from "@/lib/looks";
import type { Kit } from "./assets";
import { F, Spring, at, bar, box, glowMat, glowSprite, join, logoTex, mesh, plane, rand } from "./kit";
import { FACES, SHOULDER, clothesMat, dress, type People, type Person } from "./people";
import { placing, planOf, type Place, type Plan } from "./plan";
import { propMats, woodMat } from "./surface";

export interface Seat { code: Code; arm: THREE.Group | null; pad: THREE.Group | null; spin: number; lift: Spring; glow: THREE.Sprite | null; pos: THREE.Vector3; base: number; /** How far the wrist turns in when the paddle lies down, so it stays on a curved desk. */ wrist?: number; people: number[]; leader: boolean; /** The one with the paddle: their place in the crowd, and the frame their arm hangs from. */ holder?: number; hold?: THREE.Group }
export const TOP = .765; const SUITS = ["#1b2027", "#232a38", "#2b2733", "#1d2321", "#33373f", "#22303f"], SHIRTS = ["#eceff2", "#dfe7f2", "#f3eee6", "#cfdcee"];
const shade = (c: string, to: string, k: number) => "#" + new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString();

/** The team's printed front: a slab of colour with arcs and the badge in a white disc. */
function frontTex(code: Code, w: number, h: number, wide: boolean) {
  const t = TEAMS[code]; return logoTex(code, w, h, (c, im) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, shade(t.main, "#ffffff", .1)); g.addColorStop(1, shade(t.main, "#000000", .22)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const badge = (x: number, r: number) => { c.save(); c.lineWidth = r * .05; for (let i = 0; i < 5; i++) { c.globalAlpha = .55 - i * .1; c.strokeStyle = i % 2 ? t.second : "#ffffff"; c.beginPath(); c.arc(x, h / 2, r * (1.22 + i * .2), i % 2 ? .5 : 2.2, i % 2 ? 2.6 : 5.2); c.stroke(); } c.restore(); c.beginPath(); c.arc(x, h / 2, r * 1.08, 0, 7); c.fillStyle = "#fff"; c.fill(); c.beginPath(); c.arc(x, h / 2, r, 0, 7); c.fillStyle = shade(t.main, "#ffffff", .06); c.fill(); if (im) drawLogo(c, im, x - r * .82, h / 2 - r * .78, r * 1.64, r * 1.56); else { c.fillStyle = t.ink; c.font = `800 ${r * .7}px ${F}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(code, x, h / 2, r * 1.6); } };
    c.save(); c.globalAlpha = .5; c.fillStyle = t.second; for (const q of [0, 1]) for (let i = 0; i < 4; i++) { const x = q ? w - 40 - i * h * .3 : 40 + i * h * .3, k = q ? -1 : 1; c.globalAlpha = .5 - i * .1; c.beginPath(); c.moveTo(x, h * .16); c.lineTo(x + k * h * .12, h * .16); c.lineTo(x + k * h * .34, h * .5); c.lineTo(x + k * h * .12, h * .84); c.lineTo(x, h * .84); c.lineTo(x + k * h * .22, h * .5); c.fill(); } c.restore();
    if (wide) for (const u of [.2, .5, .8]) badge(w * u, h * .4); else badge(w / 2, h * .4); c.fillStyle = t.second; c.fillRect(0, h * .955, w, h * .045);
  });
}
/** A curved strip with a picture running along it, seen from outside. */
const band = (r1: number, r2: number, h: number, span: number, seg = 48) => new THREE.CylinderGeometry(r1, r2, h, seg, 1, true, -span / 2, span);

export function buildTables(o: { scene: THREE.Scene; kit: Kit; look: Look; season: number; codes: Code[]; me: Code | null; low: boolean; crowd: People; desk: THREE.Material; paddle: (c: Code) => THREE.Group; seats: Map<Code, Seat> }): { mine: Place; plan: Plan } {
  const { scene: s, kit, season, crowd, low } = o; const plan = planOf(season), { at: spots, mine } = placing(season, o.codes, o.me), rnd = rand(17 + season), codes = o.me ? [...spots.keys(), o.me] : [...spots.keys()], M = propMats(); const cm = clothesMat(kit); const m4: THREE.Matrix4[] = [], ob = new THREE.Object3D(), c = new THREE.Color(); const ring = plan.style === "ring", goa = plan.style === "goa", sx = goa ? 1.25 : 1;
  if (o.me) spots.set(o.me, mine); for (const code of codes) { const p = spots.get(code)!; ob.position.set(p.x, p.y, p.z); ob.rotation.set(0, p.ry, 0); ob.scale.setScalar(1); ob.updateMatrix(); m4.push(ob.matrix.clone()); }
  const lift = new THREE.Matrix4().makeTranslation(0, TOP, 0); const inst = (g: THREE.BufferGeometry | null, m: THREE.Material, up = false, col?: (c: Code) => THREE.ColorRepresentation, pre?: THREE.Matrix4) => { if (!g) throw new Error("missing table part"); const x = new THREE.InstancedMesh(g, m, codes.length); m4.forEach((a, i) => { const q = a.clone(); if (up) q.multiply(lift); if (pre) q.multiply(pre); x.setMatrixAt(i, q); if (col) x.setColorAt(i, c.set(col(codes[i]))); }); x.frustumCulled = false; s.add(x); return x; };

  /* the table itself */
  if (ring) {
    const top = new THREE.RingGeometry(1.36, 2.1, 56, 1, -Math.PI / 2 - 1.4, 2.8); const T = inst(at(top, [0, TOP, 0], [-Math.PI / 2, 0, 0]), season === 2026 ? woodMat("#2a1d1a", .15, low) : new THREE.MeshStandardMaterial({ color: plan.top!, roughness: .42 })); T.receiveShadow = true;
    inst(join(band(2.1, 2.1, .045, 2.8), band(1.36, 1.36, .045, 2.8)).translate(0, TOP - .0225, 0), new THREE.MeshStandardMaterial({ color: season === 2026 ? "#15111a" : "#d9dce0", roughness: .5, side: THREE.DoubleSide }));
    inst(band(1.4, 1.4, TOP - .06, 2.76).translate(0, TOP / 2, 0), new THREE.MeshStandardMaterial({ color: "#fff", roughness: .85, side: THREE.DoubleSide }), false, k => shade(TEAMS[k].main, "#07080c", .7));
    codes.forEach((code, i) => { const h = season === 2026 ? .92 : TOP - .02, map = plan.front === "room" ? roomFront(o.look, code) : frontTex(code, low ? 1024 : 1840, low ? 160 : 288, true); const w = mesh(band(2.13, 2.08, h, 2.84), new THREE.MeshStandardMaterial({ map, roughness: .42, side: THREE.DoubleSide, emissive: "#fff", emissiveMap: map, emissiveIntensity: .16 })); w.position.y = h / 2; const g = new THREE.Group(); g.applyMatrix4(m4[i]); g.add(w); s.add(g); });
    const hem = band(2.15, 2.15, .02, 2.84); inst(hem.clone().translate(0, season === 2026 ? .92 : TOP, 0), glowMat("#ffffff", 1.15), false, k => TEAMS[k].lift).userData.prop = true; inst(hem.translate(0, .03, 0), glowMat("#ffffff", .9), false, k => TEAMS[k].lift).userData.prop = true;
  } else {
    const g = kit.geo("drape"); if (!g) throw new Error("missing drape"); const cloth = (k: Code) => TEAMS[k].main; dress(g, codes.map(k => ({ front: plan.top ?? shade(TEAMS[k].main, "#ffffff", .05), tone: "#fff" }))); inst(g, cm, false, cloth, new THREE.Matrix4().makeScale(sx, 1, 1)).receiveShadow = true;
    if (goa) codes.forEach((code, i) => { // the lit panel across the front of each table
      const W = 1.96, H = .64, sh = new THREE.Shape(); sh.moveTo(-W / 2 + .12, 0); sh.lineTo(W / 2 - .12, 0); sh.lineTo(W / 2, H); sh.lineTo(-W / 2, H); const face = new THREE.ShapeGeometry(sh), uv = face.attributes.uv, ps = face.attributes.position; for (let j = 0; j < uv.count; j++) uv.setXY(j, ps.getX(j) / W + .5, ps.getY(j) / H); const body = new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }); const map = frontTex(code, 820, 268, false), grp = new THREE.Group(); grp.applyMatrix4(m4[i]);
      const pan = new THREE.Group(); pan.position.set(0, .05, 1.03); pan.rotation.x = -.07; pan.add(mesh(body, new THREE.MeshStandardMaterial({ color: shade(TEAMS[code].main, "#000000", .25), roughness: .35 }), [0, 0, -.066]), mesh(face, new THREE.MeshStandardMaterial({ map, roughness: .3, emissive: "#fff", emissiveMap: map, emissiveIntensity: .34 }), [0, 0, .001])); const e = glowMat("#fff3dc", 1.3); const rim = mesh(join(bar([-W / 2, H, .006], [W / 2, H, .006], .012), bar([-W / 2 + .12, 0, .006], [-W / 2, H, .006], .012), bar([W / 2 - .12, 0, .006], [W / 2, H, .006], .012)), e); const foot = mesh(box(W - .2, .02, .03, [0, -.035, .02]), glowMat("#ffc987", 1.5)); rim.userData.prop = foot.userData.prop = true; pan.add(rim, foot); grp.add(pan); s.add(grp);
    });
  }
  /* what lies on it */
  const st = plan.style; inst(kit.geo(`set_${st}_solid`), M.solid, true); inst(kit.geo(`set_${st}_glass`), M.glass, true).userData.prop = true; const gold = kit.geo(`set_${st}_gold`); if (gold) inst(gold, M.gold, true); const team = kit.geo(`set_${st}_team`); if (team) inst(team, M.team, true, k => TEAMS[k].main);
  const cards = codes.map(code => { const k = TEAMS[code]; return new THREE.MeshStandardMaterial({ roughness: .55, map: logoTex(code, 384, 132, (x, im) => { x.fillStyle = "#fbfbfa"; x.fillRect(0, 0, 384, 132); x.fillStyle = k.main; x.fillRect(0, 112, 384, 20); x.fillStyle = "#15171c"; x.font = `800 70px ${F}`; x.textBaseline = "middle"; x.textAlign = im ? "left" : "center"; if (im) { const tw = x.measureText(code).width, lw = Math.min(112, 92 * im.width / im.height), a = (384 - tw - lw - 16) / 2; drawLogo(x, im, a, 10, lw, 92); x.fillText(code, a + lw + 16, 60); } else x.fillText(code, 192, 60); }) }); });
  codes.forEach((_, i) => { for (const f of [1, -1]) { const p = mesh(new THREE.PlaneGeometry(.32, .11), cards[i], [0, TOP + .05, (ring ? 1.98 : .84) + f * .028], [-.36, f < 0 ? Math.PI : 0, 0]); p.rotation.order = "YXZ"; p.userData.prop = true; const g = new THREE.Group(); g.applyMatrix4(m4[i]); g.add(p); s.add(g); } });
  /* a pool of team colour on the floor, as in Jeddah */
  if (plan.patch) { inst(at(new THREE.CircleGeometry(2.35, 56), [0, .012, 0], [-Math.PI / 2, 0, 0]), new THREE.MeshStandardMaterial({ color: "#fff", roughness: .3, emissive: "#fff", emissiveIntensity: .05 }), false, k => shade(TEAMS[k].main, "#000000", .15)); inst(at(new THREE.RingGeometry(2.3, 2.36, 72), [0, .015, 0], [-Math.PI / 2, 0, 0]), glowMat("#fff", 1.2), false, k => TEAMS[k].lift); }

  /* the people, one paddle to a table */
  codes.forEach((code, ti) => {
    const p = spots.get(code)!, k = TEAMS[code]; const ids: number[] = []; const degs = ring ? [-62, -31, 0, 31, 62] : [-80, -40, 0, 40, 80]; const start = Math.floor(rnd() * FACES.length), order = [0, 1, 2, 3, 4, 5, 6, 7].map(i => (start + i * 3) % FACES.length); const men = order.filter(i => !FACES[i].w), women = order.filter(i => FACES[i].w);
    const own = code === o.me, H = own ? 2 : 3; /* who holds the paddle: at your table it is you, in the middle */ if (own && ring) { degs[0] = -76; degs[1] = -45; degs[3] = 45; degs[4] = 76; } degs.forEach((deg, i) => {
      const a = THREE.MathUtils.degToRad(deg); let x: number, z: number, ry: number; if (ring) { const w = p.ry + a; x = p.x + Math.sin(w) * 1.02; z = p.z + Math.cos(w) * 1.02; ry = w; } else { const lx = Math.sin(a) * (.95 * sx + .24), lz = -Math.cos(a) * 1.19; ry = p.ry - a * .8; x = p.x + lx * Math.cos(p.ry) + lz * Math.sin(p.ry); z = p.z - lx * Math.sin(p.ry) + lz * Math.cos(p.ry); }
      const lady = i !== H && ti % 2 === 0 && i === (ti / 2) % 3; const face = lady ? women[ti / 2 % 2] : men[i % men.length]; const suit = !lady && i !== H && (i + ti) % 3 === 1; const fit = lady ? "blazer" : suit ? "suit" : "polo"; const pose: Person["pose"] = i === H ? 3 : i === 0 || i === 2 || i === 4 ? (rnd() < .55 ? 4 : rnd() < .5 ? 0 : 1) : rnd() < .45 ? 2 : rnd() < .5 ? 1 : 0;
      ids.push(crowd.add({ x, y: p.y, z, ry, pose, fit, face, cloth: fit === "polo" ? k.main : lady ? shade(k.main, "#12141a", .35) : SUITS[Math.floor(rnd() * 6)], front: fit === "polo" ? k.second : SHIRTS[Math.floor(rnd() * 4)], skin: FACES[face].tone, hair: "#14100e", kind: 0, beard: false, ph: rnd() * 6.3, s: .97 + rnd() * .06, seat: shade(k.main, "#000000", .12), chair: 3, near: own || i === H }));
    });
    if (own) { const scr = mesh(new THREE.PlaneGeometry(.3, .186), o.desk, [0, TOP + .117, ring ? 1.782 : -.545], [-.3, Math.PI, 0]); scr.rotation.order = "YXZ"; scr.userData.prop = true; const g = new THREE.Group(); g.applyMatrix4(m4[ti]); g.add(scr); s.add(g); }
    const pm = crowd.list[ids[H]], hold = new THREE.Group(); hold.matrixAutoUpdate = false; s.add(hold); /* moves with the body, see hall.ts */ const arm = new THREE.Group(); arm.position.set(...SHOULDER); hold.add(arm); const g = dress(kit.geo("arm_polo")!, [{ front: pm.front, tone: pm.skin }]); const am = new THREE.InstancedMesh(g, cm, 1); am.setMatrixAt(0, new THREE.Matrix4()); am.setColorAt(0, c.set(pm.cloth)); am.frustumCulled = false; arm.add(am);
    const pad = new THREE.Group(); pad.position.set(0, -.57, .036); const pd = o.paddle(code); pd.rotation.z = Math.PI; pad.add(pd); arm.add(pad); let spin = Math.atan2(-pm.x, 9 - pm.z) - pm.ry; spin = -Math.atan(Math.tan(spin)); const glow = own ? null : glowSprite(k.lift, 5); if (glow) { glow.position.set(p.x, p.y + 1.3, p.z); s.add(glow); }
    o.seats.set(code, { code, arm, pad, spin, lift: new Spring(-1.2, -1.2, 90, 12), glow, pos: new THREE.Vector3(p.x, p.y + 1.3, p.z), base: p.ry, people: ids, leader: false, holder: ids[H], hold, wrist: ring ? 1.15 : 0 });
  });
  return { mine, plan };
}
/** Dubai's tables all wore the same red front, with the team only in the badge. */
function roomFront(k: Look, code: Code) { return logoTex(code, 1840, 288, (c, im) => { const g = c.createLinearGradient(0, 0, 1840, 0); g.addColorStop(0, "#3a0510"); g.addColorStop(.5, "#b3142f"); g.addColorStop(1, "#3a0510"); c.fillStyle = g; c.fillRect(0, 0, 1840, 288); c.lineWidth = 7; for (let i = 0; i < 9; i++) { c.globalAlpha = .5 - i * .045; c.strokeStyle = i % 2 ? k.trim : "#ff4a5e"; c.beginPath(); for (let x = 0; x <= 1840; x += 20) c.lineTo(x, 150 + Math.sin(x * .0052 + i * .35) * (90 - i * 6) + i * 8); c.stroke(); } c.globalAlpha = 1; for (const x of [368, 920, 1472]) { c.beginPath(); c.arc(x, 144, 122, 0, 7); c.fillStyle = "#fff"; c.fill(); c.beginPath(); c.arc(x, 144, 113, 0, 7); c.fillStyle = TEAMS[code].main; c.fill(); if (im) drawLogo(c, im, x - 92, 56, 184, 176); } }); }
