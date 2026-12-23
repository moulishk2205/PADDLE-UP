"""Small things on the tables, modelled with ordinary tools in the open Blender: bottles, glasses, gavels, laptops, paddles, trophy.
Colours live in the vertices; contact shade is baked into them too."""
import math, random, bmesh
from mathutils import Matrix, Vector
from sdf import *
import bake as K
C = lambda: coll("COL_Props")
FINAL = ("trophy", "paddle", "gavel", "soundblock", "mic", "bottle_glass", "bottle_solid", "podium")
def new(name, bm, col, smooth=True, sharp=35):
    m = bpy.data.meshes.new("tmp"); bm.to_mesh(m); bm.free(); o = bpy.data.objects.new("tmp", m); C().objects.link(o); a = m.color_attributes.new("Col", "FLOAT_COLOR", "POINT"); c = hexlin(col) if isinstance(col, str) else np.array(col); a.data.foreach_set("color", np.tile([*c, 1.], len(m.vertices)).astype(F))
    if smooth: m.shade_smooth(); m.set_sharp_from_angle(angle=math.radians(sharp))
    return o
def lathe(name, pts_, col, seg=20, sharp=40):
    bm = bmesh.new(); rings = []
    for r, z in pts_: rings.append([bm.verts.new((r * math.cos(t), r * math.sin(t), z)) for t in [i / seg * math.tau for i in range(seg)]] if r > 1e-5 else [bm.verts.new((0, 0, z))])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            f = [a[i % len(a)], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i % len(b)]]; u = []; [u.append(x) for x in f if x not in u]
            if len(u) > 2: bm.faces.new(u)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return new(name, bm, col, True, sharp)
def block(name, size, col, bev=.004, seg=2, at_=(0, 0, 0), rot_=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=seg, profile=.6, affect="EDGES")
    o = new(name, bm, col); place(o, at_, rot_); return o
def prism(name, n, r, h, col, r2=None, bev=.004, turn=0., at_=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=Matrix.Translation((0, 0, h / 2)) @ Matrix.Rotation(turn, 4, "Z"))
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, profile=.6, affect="EDGES")
    o = new(name, bm, col); place(o, at_, (0, 0, 0)); return o
def place(o, p=(0, 0, 0), r=(0, 0, 0), s=1.): m = Matrix.Translation(p) @ Matrix.Rotation(r[2], 4, "Z") @ Matrix.Rotation(r[1], 4, "Y") @ Matrix.Rotation(r[0], 4, "X") @ Matrix.Scale(s, 4); o.data.transform(m); return o
def tint(o, col, test):
    a = o.data.color_attributes["Col"]; c = hexlin(col)
    for v_, d in zip(o.data.vertices, a.data):
        if test(v_.co): d.color = (*c, 1)
    return o
def fuse(name, objs):
    objs = [o for o in objs if o]; K.only(*objs); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; old = bpy.data.objects.get(name)
    if old and old is not o and (name.startswith("set_") or name in FINAL): bpy.data.objects.remove(old)
    o.name = name; o.data.materials.clear(); return o
def shade(o, ground=True, k=.75, dist=.12):
    """Contact shade straight into the vertex colours."""
    s = bpy.context.scene; K.setup(64); s.render.bake.use_selected_to_active = False; s.render.bake.target = "VERTEX_COLORS"; g = None
    if ground: z = min(v_.co.z for v_ in o.data.vertices); bm = bmesh.new(); bmesh.ops.create_grid(bm, size=4, x_segments=1, y_segments=1); g = new("tmp_ground", bm, "#ffffff"); g.location.z = z - .0005
    for x in bpy.context.scene.objects: x.hide_render = x is not o and x is not g
    w = s.world or bpy.data.worlds.new("w"); s.world = w; w.light_settings.distance = dist; ao = o.data.color_attributes.new("AO", "FLOAT_COLOR", "POINT"); o.data.color_attributes.active_color = ao; o.data.materials.clear(); o.data.materials.append(K.emit()); K.only(o); bpy.ops.object.bake(type="AO", target="VERTEX_COLORS", use_selected_to_active=False)
    n = len(o.data.vertices); a, c = np.empty(n * 4, F), np.empty(n * 4, F); ao.data.foreach_get("color", a); q = o.data.color_attributes["Col"]; q.data.foreach_get("color", c); a, c = a.reshape(-1, 4), c.reshape(-1, 4); c[:, :3] *= 1 - k + k * a[:, :1]; q.data.foreach_set("color", c.ravel()); o.data.color_attributes.remove(o.data.color_attributes["AO"])
    if g: bpy.data.objects.remove(g)
    s.render.bake.target = "IMAGE_TEXTURES"; o.data.materials.clear(); return o

# ---------- the things themselves. Up is Z, the front is -Y; each stands on z = 0 ----------
def dup(o, p=(0, 0, 0), rz=0., rx=0., s=1.): q = bpy.data.objects.new("tmp", o.data.copy()); C().objects.link(q); return place(q, p, (rx, 0, rz), s)
def gone(*o): [bpy.data.objects.remove(x) for x in o if x]
def show(objs, gap=2.6, y=0.):
    for i, o in enumerate(objs): o.location = (i * gap, y, 0)
def bottle_swing(): # glass bottle with a wire swing top
    g = lathe("g", [(0, .003), (.034, .003), (.037, .02), (.037, .16), (.031, .195), (.016, .225), (.0145, .262), (.0165, .266), (.0165, .274), (0, .274)], "#dfeef0", 12); w = fuse("w", [lathe("w1", [(0, .272), (.013, .273), (.014, .281), (.009, .292), (0, .294)], "#f4f1ea", 10), block("w2", (.036, .003, .003), "#b9bcc2", 0, 1, (0, 0, .262)), block("w3", (.003, .003, .034), "#b9bcc2", 0, 1, (.0175, 0, .277)), block("w4", (.003, .003, .034), "#b9bcc2", 0, 1, (-.0175, 0, .277))]); return g, w
def bottle_pet(): return lathe("g", [(0, .002), (.028, .002), (.031, .012), (.0305, .06), (.029, .068), (.031, .076), (.031, .15), (.024, .178), (.012, .194), (.012, .2)], "#dcebf5", 10), fuse("w", [lathe("w1", [(.0135, .197), (.0135, .215), (0, .216)], "#1d56b8", 10), lathe("w2", [(.0318, .085), (.0318, .14)], "#e9eef4", 10)])
def goblet(): return lathe("g", [(0, .0), (.033, .001), (.031, .005), (.005, .012), (.0045, .075), (.02, .09), (.036, .118), (.038, .145), (.0345, .178)], "#eef4f8", 12)
def tumbler(): return lathe("g", [(0, .002), (.029, .002), (.034, .1), (.032, .1), (.028, .008)], "#e6eff5", 10)
def gavel(col="#d6a83c", seg=10):
    h = lathe("h", [(0, 0), (.021, 0), (.023, .006), (.018, .012), (.0225, .018), (.0225, .062), (.018, .068), (.023, .074), (.021, .08), (0, .08)], col, seg); place(h, (0, .04, 0), (math.pi / 2, 0, 0)); place(h, (0, 0, .023)); s = lathe("s", [(0, 0), (.007, 0), (.0075, .05), (.0055, .09), (.0085, .16), (.0095, .19), (0, .195)], col, 8); place(s, (.01, 0, .023), (0, math.pi / 2, 0)); return fuse("gv", [h, s])
def laptop(screen="#5f86b8", body="#9fa4ab"):
    a = block("a", (.32, .225, .014), body, .004, 2, (0, 0, .008)); b = block("b", (.28, .1, .001), "#22252b", 0, 1, (0, .035, .0156)); t = block("t", (.1, .06, .001), "#8a8f96", 0, 1, (0, -.06, .0156)); L = fuse("lid", [block("c", (.32, .009, .21), body, .003, 2, (0, 0, .105)), block("d", (.3, .001, .186), screen, 0, 1, (0, -.005, .107)), block("e", (.05, .001, .05), "#d9dde2", 0, 1, (0, .005, .11))]); place(L, (0, .108, .014), (-.3, 0, 0)); return fuse("lp", [a, b, t, L])
def papers(cover="#f4f3ee"): return fuse("pp", [block("p1", (.21, .297, .004), "#f7f6f2", 0, 1, (0, 0, .002)), block("p2", (.21, .297, .002), cover, 0, 1, (.012, .01, .005), (0, 0, .09)), *[block("l%d" % i, (.15 - .03 * (i % 3), .004, .0006), "#8c919b", 0, 1, (.005, .1 - i * .03, .0064), (0, 0, .09)) for i in range(7)], block("pen", (.009, .14, .009), "#1b2230", .002, 1, (.07, -.02, .011), (0, 0, .5))])
def phone(): return fuse("ph", [block("f", (.074, .152, .009), "#17191e", .003, 2, (0, 0, .005)), block("fs", (.066, .142, .001), "#2b3a55", 0, 1, (0, 0, .0101))])
def mic_():
    b = lathe("mb", [(0, 0), (.05, 0), (.052, .008), (.045, .018), (0, .021)], "#15171c", 14); s = lathe("ms", [(.0045, .015), (.004, .27)], "#23262d", 6); h = lathe("mh", [(0, 0), (.011, .004), (.0125, .02), (.011, .05), (0, .056)], "#101216", 8); place(s, (0, 0, 0), (-.16, 0, 0)); place(h, (0, .045, .272), (.9, 0, 0)); return fuse("mc", [b, s, h])
def plate_scallop():
    bm = bmesh.new(); n, vs = 48, []
    for i in range(n): a = i / n * math.tau; e = 1 + .045 * math.cos(a * 12); vs.append(bm.verts.new((.058 * e * math.copysign(abs(math.cos(a)) ** .75, math.cos(a)), 0, .04 + .038 * e * math.copysign(abs(math.sin(a)) ** .75, math.sin(a)))))
    f = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, .007, 0), verts=[x for x in r["geom"] if isinstance(x, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); a = new("sc", bm, "#6d1430"); b = block("si", (.082, .003, .03), "#d5d8dd", .002, 1, (0, -.0015, .04)); return place(fuse("sp", [a, b]), (0, 0, 0), (-.16, 0, 0))
def target_mat(): return fuse("tm", [prism("t%d" % i, 26, r, .003 + i * .0007, c, bev=0) for i, (r, c) in enumerate(((.15, "#7a1535"), (.125, "#e9e4da"), (.1, "#c2264f"), (.075, "#1c8c93"), (.048, "#f0d58a"), (.026, "#7a1535")))])
def octagon():
    b = prism("ob", 8, .2, .15, "#ffffff", .2, .006, math.pi / 8); r = [prism("o%d" % i, 8, .206, .012, "#c9c9c9", bev=.003, turn=math.pi / 8, at_=(0, 0, z)) for i, z in enumerate((0, .143))]; return fuse("oc", [b, *r])
def paddle_small(): # little gold display paddle, standing
    return fuse("pd", [place(prism("pr", 20, .038, .006, "#e2b64a", bev=.001), (0, .003, .085), (math.pi / 2, 0, 0)), block("ps", (.009, .006, .05), "#caa040", .002, 1, (0, 0, .025))])
def trophy():
    c = lathe("tc", [(0, .0), (.15, 0), (.155, .02), (.13, .045), (.07, .07), (.045, .12), (.05, .17), (.12, .24), (.175, .33), (.195, .45), (.215, .56), (.228, .6), (.22, .605), (.2, .56), (.18, .44), (0, .3)], "#e6b341", 36, 60); hs = []
    for q in (1, -1):
        bm = bmesh.new(); n = 18; ring = []
        for i in range(n + 1): t = -1.25 + i / n * 2.5; p = Vector((q * (.19 + .1 * math.cos(t)), 0, .42 + .15 * math.sin(t))); nrm = Vector((q * math.cos(t), 0, math.sin(t))); ring.append([bm.verts.new(p + (nrm * math.cos(a) + Vector((0, 1, 0)) * math.sin(a)) * .014) for a in [k / 8 * math.tau for k in range(8)]])
        for a, b in zip(ring, ring[1:]):
            for k in range(8): bm.faces.new((a[k], a[(k + 1) % 8], b[(k + 1) % 8], b[k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); hs.append(new("h", bm, "#e6b341"))
    return fuse("trophy", [c, *hs])
def paddle_big(): # the bidding paddle: gold rim, wooden handle; the badge is drawn in the game
    rim = lathe("r", [(.232, -.011), (.25, -.012), (.256, 0), (.25, .012), (.232, .011)], "#d9ad45", 40, 50); core = prism("c", 40, .234, .014, "#ffffff", bev=0, at_=(0, 0, -.007)); hd = fuse("hd", [rim, core]); place(hd, (0, 0, .475), (math.pi / 2, 0, 0)); st = lathe("s", [(0, -.045), (.016, -.04), (.018, 0), (.0145, .06), (.013, .16), (.017, .235)], "#b98a50", 12); return fuse("paddle", [hd, st])
def hero_gavel():
    w, d = "#6b3a1c", "#3d2010"; h = lathe("h", [(0, 0), (.04, 0), (.044, .008), (.044, .022), (.036, .03), (.041, .038), (.041, .1), (.036, .108), (.044, .116), (.044, .13), (.04, .138), (0, .138)], w, 24); tint(h, "#d6a83c", lambda c: .036 < c.z < .042 or .096 < c.z < .103); place(h, (0, .069, 0), (math.pi / 2, 0, 0)); s = lathe("s", [(0, 0), (.011, 0), (.0125, .06), (.009, .12), (.014, .24), (.016, .275), (0, .282)], d, 12); place(s, (0, 0, 0), (0, math.pi / 2, 0)); return fuse("gavel", [h, s])
def sound_block(): return fuse("soundblock", [lathe("s", [(0, 0), (.095, 0), (.1, .01), (.1, .03), (.09, .042), (.07, .046), (0, .046)], "#5a3018", 28)])

# ---------- whole table settings, one per kind of table. Table centre at the origin, tabletop at z = 0 ----------
def at_seat(deg, r, sx=1.): a = math.radians(deg); return (math.sin(a) * r * sx, math.cos(a) * r)     # 0 is the back of the table, where people sit
def setting(style):
    rnd = random.Random(7); solid, glass, gold, team = [], [], [], []; sx = 1.25 if style == "goa" else 1.; ring = style == "ring"; T = []
    lp, pp, ph, mc, tb = laptop(), papers(), phone(), mic_(), tumbler(); T += [lp, pp, ph, mc, tb]
    sw = style == "goa"; bg, bw = bottle_swing() if sw else bottle_pet(); T += [bg, bw]
    for i, deg in enumerate((-74, -37, 0, 37, 74)):
        turn = math.radians(-deg)
        if ring: # people sit inside the ring and look outwards
            put = lambda o, d, r, z=0., tw=0., s=1.: dup(o, (math.sin(math.radians(d)) * r, -math.cos(math.radians(d)) * r, z), math.radians(d) + tw, 0, s); r1, r2, dd = 1.63, 1.86, 1
        else: put = lambda o, d, r, z=0., tw=0., s=1.: dup(o, (*at_seat(d, r, sx), z), math.radians(-d) + tw, 0, s); r1, r2, dd = .66, .4, 1
        r1 = r1 if ring else (.7 if not sw else .69)
        if i in (0, 2, 4): solid.append(put(lp, deg, r1 + (.02 if ring else -.03), 0, math.pi))
        else: solid.append(put(pp, deg, r1, 0, .12 * (-1) ** i))
        if i in (1, 3): solid.append(put(ph, deg + 15, r1 + (0 if ring else .06), 0, .3))
        if i in (1, 3) and ring: solid.append(put(mc, deg - 13, r2 + .02))
        for g, w in ((bg, bw),): p = (deg + (12 if not ring else 9), r2 + (0 if ring else .1)); glass.append(put(g, *p)); solid.append(put(w, *p))
        if sw: gb = goblet(); T.append(gb); glass.append(put(gb, deg - 13, .53))
        else: glass.append(put(tb, deg - (14 if not ring else 8), r2 + (-.05 if ring else .12)))
    if style == "goa":
        oc, gv, ps, sp, tm = octagon(), gavel(), paddle_small(), plate_scallop(), target_mat(); T += [oc, gv, ps, sp, tm]; cx, cy = 0, -.3; team.append(dup(oc, (cx, cy, 0)))
        for k in range(8): a = k / 8 * math.tau; q = (gold if k % 2 else gold); q.append(dup(gv, (cx + math.cos(a) * .1, cy + math.sin(a) * .1, .155), a, 0, .62)) if k % 2 else q.append(dup(ps, (cx + math.cos(a) * .14, cy + math.sin(a) * .14, .155), a + math.pi / 2, 0, .8))
        for k, (x, y) in enumerate(((-.42, -.5), (-.24, -.6), (.24, -.6), (.42, -.5), (-.55, -.36), (.55, -.36))): solid.append(dup(sp, (x, y, 0), -x * .5))
        for x in (-.78, .78): solid.append(dup(tm, (x, -.22, 0)))
    elif not ring:
        fl = papers("#1d4fa0" if style == "drape" else "#143c36"); T.append(fl); solid += [dup(fl, (-.2, -.25, 0), .5), dup(fl, (.27, -.32, 0), -.4)]; solid += [dup(mc, (.05, -.05, 0), .4), dup(mc, (-.33, .02, 0), -.6)]
    out = [shade(fuse(f"set_{style}_solid", solid))]
    for n, l in (("glass", glass), ("gold", gold), ("team", team)):
        if l: o = fuse(f"set_{style}_{n}", l); out.append(shade(o, n == "team") if n != "glass" else o)
    gone(*T); return out
