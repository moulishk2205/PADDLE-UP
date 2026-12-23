"""Detailed sculpts down to light game meshes: decimate, unwrap into one shared sheet, bake colour, relief and contact shade."""
import os, time, json, struct, tempfile, bmesh
from sdf import *
import head as H, body as B, cast
TMP = os.path.join(tempfile.gettempdir(), "paddle-up-bake"); os.makedirs(TMP, exist_ok=True)

DEVICE = "CPU"                                                        # small sheets bake quicker without waiting for the graphics card
def emit(n="MAT_BakeCol"):
    m = bpy.data.materials.get(n) or bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new("ShaderNodeOutputMaterial"); e = t.nodes.new("ShaderNodeEmission"); a = t.nodes.new("ShaderNodeVertexColor"); a.layer_name = "Col"; t.links.new(a.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0]); return m
def image(n, res, fill=(0, 0, 0, 1), data=True):
    i = bpy.data.images.get(n)
    if i: bpy.data.images.remove(i)
    i = bpy.data.images.new(n, *res, float_buffer=True, alpha=False); i.colorspace_settings.name = "Non-Color" if data else "Linear Rec.709"; i.generated_color = fill; return i
def target(img):
    m = bpy.data.materials.get("MAT_BakeTo") or bpy.data.materials.new("MAT_BakeTo"); m.use_nodes = True; t = m.node_tree; n = next((x for x in t.nodes if x.type == "TEX_IMAGE"), None) or t.nodes.new("ShaderNodeTexImage"); n.image = img; n.select = True; t.nodes.active = n; return m
def only(*o):
    bpy.context.view_layer.update()
    for x in bpy.context.view_layer.objects:
        if x: x.select_set(False)
    for x in o: x.hide_set(False); x.hide_render = False; x.select_set(True)
    bpy.context.view_layer.objects.active = o[-1]
def reduce(o, tris, keep=None):
    """Collapses to about `tris`. keep(P) gives 0..1: where to hold on to detail."""
    n = sum(len(p.vertices) - 2 for p in o.data.polygons); m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1, tris / n)
    if keep is not None:
        g = o.vertex_groups.new(name="keep"); w = 1 - .85 * np.clip(keep(pts(o)), 0, 1)
        for i, x in enumerate(w): g.add([i], float(x), "REPLACE")
        m.vertex_group = "keep"; m.vertex_group_factor = 1.
    only(o); bpy.ops.object.modifier_apply(modifier="d"); o.vertex_groups.clear(); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
    # drop crumbs
    left, isl = set(bm.verts), []
    while left:
        st = [left.pop()]; k = list(st)
        while st:
            for e in st.pop().link_edges:
                for w in e.verts:
                    if w in left: left.discard(w); st.append(w); k.append(w)
        isl.append(k)
    big = max(map(len, isl)); [bmesh.ops.delete(bm, geom=k, context="VERTS") for k in isl if len(k) < max(12, big * .02)]
    bm.to_mesh(o.data); bm.free(); o.data.shade_smooth(); return len(o.data.polygons)
def unwrap(o, tile, grid, angle=66, margin=.012):
    only(o); m = o.data; [m.uv_layers.remove(u) for u in list(m.uv_layers)]; m.uv_layers.new(name="UVMap"); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=.3, scale_to_bounds=False)
    try: bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    except RuntimeError as e: print("pack", e)
    bpy.ops.object.mode_set(mode="OBJECT"); n = len(m.loops); a = np.empty(n * 2, F); u = m.uv_layers[0].uv; u.foreach_get("vector", a); a = a.reshape(-1, 2); a -= a.min(0); a /= a.max(); s = a.max(0); a = (a * .985 + .0075 + (1 - s) * 0); a = (a + v(*tile)) / v(*grid); u.foreach_set("vector", a.ravel())
def headwrap(o, tile, grid):
    """The face in one uncut piece: front and back rolled flat, the crown from above, anything hidden behind hair kept small."""
    from mathutils.bvhtree import BVHTree
    m = o.data; [m.uv_layers.remove(u) for u in list(m.uv_layers)]; lay = m.uv_layers.new(name="UVMap").uv; P = pts(o); bvh = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(f.vertices) for f in m.polygons]); lo = P[:, 1].min(); W = 104
    # tile: u 0..1, v 0..1 (v up). front .52-1, back .26-.5, crown and hidden below
    for f in m.polygons:
        Q = P[list(f.vertices)]; c = Q.mean(0); n = np.cross(Q[1] - Q[0], Q[2] - Q[0]); n /= max(np.linalg.norm(n), 1e-9); ax = v(c[0], 0, c[2] + 1.5); ax /= max(np.linalg.norm(ax), 1e-6); a0 = math.degrees(math.atan2(c[0], c[2] + 1.5)); ang = [a0 + (math.degrees(math.atan2(q[0], q[2] + 1.5)) - a0 + 180) % 360 - 180 for q in Q]
        hid = bvh.ray_cast(tuple(c + ax * .3 + n * .05), tuple(ax), 14)[0] is not None and not (c[2] > 5 and abs(c[0]) < 4)
        if n[1] > .72 and c[1] > 6.5: uv = [(.27 + q[0] / 21 * .5, .13 + (q[2] + 1.5) / 27 * .25) for q in Q]
        elif hid: uv = [(.77 + (a if a < 180 else a - 360) / 400 * .46, .012 + (q[1] - lo) / (13 - lo) * .235) for a, q in zip(ang, Q)]
        elif abs(a0) <= 95: e = lambda a: math.copysign((abs(a) / W) ** .86, a); uv = [(.5 + e(a) * .485, .525 + (min(q[1], 12.5) + 15.2) / 27.9 * .465 if q[1] > -15.2 else .525) for a, q in zip(ang, Q)]
        else: uv = [(.5 + ((a % 360) - 180) / W * .485, .272 + (q[1] - lo) / (13 - lo) * .235) for a, q in zip(ang, Q)]
        for li, (x, y) in zip(f.loop_indices, uv): lay[li].vector = ((min(max(x, .004), .996) + tile[0]) / grid[0], (min(max(y, .004), .996) + tile[1]) / grid[1])
def setup(samples):
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = DEVICE; s.cycles.samples = samples; s.cycles.use_denoising = False; b = s.render.bake; b.use_selected_to_active = True; b.use_clear = False; b.margin = 6; b.margin_type = "EXTEND"
def bake(high, low, img, kind, cage=.012, ray=.03, samples=1):
    for x in bpy.context.scene.objects: x.hide_render = x is not low and x not in high
    setup(samples); low.data.materials.clear(); low.data.materials.append(target(img)); only(*high, low); bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=cage, max_ray_distance=ray, use_clear=False, margin=6, **(dict(normal_space="TANGENT") if kind == "NORMAL" else {}))
def pixels(img): a = np.empty(len(img.pixels), F); img.pixels.foreach_get(a); return a.reshape(img.size[1], img.size[0], -1)[::-1, :, :3]
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def png(path, a):
    """Writes 8-bit RGB without needing any extra library."""
    import zlib
    a = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); h, w = a.shape[:2]; raw = b"".join(b"\0" + a[y].tobytes() for y in range(h)); ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw, 4)) + ch(b"IEND", b""))

def glb(path, objs, extra=None, color=False):
    """A compact GLB: 16-bit positions and UVs, 8-bit normals (KHR_mesh_quantization). Names become node names."""
    buf = bytearray(); acc, views, meshes, nodes = [], [], [], []
    def put(b, stride=None, tgt=34962):
        while len(buf) % 4: buf.append(0)
        views.append({"buffer": 0, "byteOffset": len(buf), "byteLength": len(b), "target": tgt, **({"byteStride": stride} if stride else {})}); buf.extend(b); return len(views) - 1
    for o in objs:
        m = o.data; m.calc_loop_triangles(); L = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get("loops", L); co = np.empty(len(m.vertices) * 3, F); m.vertices.foreach_get("co", co); co = co.reshape(-1, 3); vi = np.empty(len(m.loops), np.int32); m.loops.foreach_get("vertex_index", vi); nr = np.empty(len(m.loops) * 3, F); m.corner_normals.foreach_get("vector", nr); nr = nr.reshape(-1, 3)
        p, n = co[vi[L]], nr[L]; p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], -1); n = np.stack([n[:, 0], n[:, 2], -n[:, 1]], -1); uvs = []
        for l in list(m.uv_layers)[:2]: u = np.empty(len(m.loops) * 2, F); l.uv.foreach_get("vector", u); u = u.reshape(-1, 2)[L]; uvs.append(np.stack([u[:, 0], 1 - u[:, 1]], -1))
        lo, hi = p.min(0), p.max(0); c, h = (lo + hi) / 2, max(float((hi - lo).max()) / 2, 1e-6); qp = np.round((p - c) / h * 32767).astype(np.int16); qn = np.round(n * 127).astype(np.int8); cols = [qp, np.zeros((len(p), 1), np.int16)]; keys = [qp, qn] + [np.round(np.clip(u, 0, 1) * 65535).astype(np.uint16) for u in uvs]
        ca = None
        if color and m.color_attributes: at_ = m.color_attributes[0]; cc = np.empty(len(at_.data) * 4, F); at_.data.foreach_get("color", cc); cc = cc.reshape(-1, 4); ca = np.round(np.clip(cc[vi[L]] if at_.domain == "POINT" else cc[L], 0, 1) * 255).astype(np.uint8); keys.append(ca)
        K = np.concatenate([k.astype(np.int64) for k in keys], 1); _, first, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); N = len(first); a = {}
        pb = np.zeros((N, 4), np.int16); pb[:, :3] = qp[first]; acc.append({"bufferView": put(pb.tobytes(), 8), "componentType": 5122, "normalized": True, "count": N, "type": "VEC3", "min": pb[:, :3].min(0).tolist(), "max": pb[:, :3].max(0).tolist()}); a["POSITION"] = len(acc) - 1
        nb = np.zeros((N, 4), np.int8); nb[:, :3] = qn[first]; acc.append({"bufferView": put(nb.tobytes(), 4), "componentType": 5120, "normalized": True, "count": N, "type": "VEC3"}); a["NORMAL"] = len(acc) - 1
        for i, u in enumerate(uvs): acc.append({"bufferView": put(keys[2 + i][first].tobytes(), 4), "componentType": 5123, "normalized": True, "count": N, "type": "VEC2"}); a[f"TEXCOORD_{i}"] = len(acc) - 1
        if ca is not None: acc.append({"bufferView": put(ca[first].tobytes(), 4), "componentType": 5121, "normalized": True, "count": N, "type": "VEC4"}); a["COLOR_0"] = len(acc) - 1
        big = N > 65535; acc.append({"bufferView": put(inv.astype(np.uint32 if big else np.uint16).tobytes(), None, 34963), "componentType": 5125 if big else 5123, "count": len(inv), "type": "SCALAR"}); meshes.append({"name": o.name, "primitives": [{"attributes": a, "indices": len(acc) - 1}]}); nodes.append({"name": o.name.removeprefix("SM_"), "mesh": len(meshes) - 1, "translation": c.tolist(), "scale": [h] * 3})
    j = {"asset": {"version": "2.0", "generator": "paddle-up/art"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": list(range(len(nodes))), "extras": extra or {}}], "nodes": nodes, "meshes": meshes, "accessors": acc, "bufferViews": views, "buffers": [{"byteLength": len(buf)}]}
    js = json.dumps(j, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4); bb = bytes(buf) + b"\0" * (-len(buf) % 4); open(path, "wb").write(b"glTF" + struct.pack("<II", 2, 28 + len(js) + len(bb)) + struct.pack("<I", len(js)) + b"JSON" + js + struct.pack("<I", len(bb)) + b"BIN\0" + bb); print(os.path.basename(path), len(objs), "meshes", round(os.path.getsize(path) / 1024), "KB")

def head_set(tag, tile, grid, imgs, tris=2600, step=.13, prefix="SM_Head_"):
    """One finished head: skin, hair and eyes sculpted, then baked onto a single light mesh."""
    t = time.time(); k, style, tone, hc = cast.CAST[tag]; K = {**H.BASE, **k}; c = coll("COL_People"); import lookdev as L
    L.person(tag, k, style, tone, 0, step, hc); hi = [bpy.data.objects[n] for n in ("HI_Head_" + tag, "HI_Hair_" + tag, f"Eye_{tag}_1", f"Eye_{tag}_-1") if n in bpy.data.objects]
    for o in hi: o.data.materials.clear(); o.data.materials.append(emit())
    for s in (1, -1): bpy.data.objects[f"Eye_{tag}_{s}"].location = (s * .0315 * K["w"], -.0715, .0075)
    ex = v(3.15 * K["w"], .75, 7.15)
    def whole(P):
        d = H.head(P, k)
        if style: d = np.minimum(d, H.hairfield(P, k, style) if k.get("fall") else np.maximum(H.hairfield(P, k, style), -H.hair(P, k, style) - .05))
        return np.minimum(d, sph(mir(P), ex, 1.24))
    lo = mesh(prefix + tag, whole, H.HBOX[0] if k.get("fall") else H.BOX[0], H.HBOX[1], .34, coll=c); n = reduce(lo, tris, lambda P: np.exp(-((np.linalg.norm((P - v(0, -1.5, 9)) * v(.8, .8, 1), axis=-1) / 7) ** 2)) + .6 * (np.abs(P[:, 0]) > 7.2) * (np.abs(P[:, 1]) < 4)); headwrap(lo, tile, grid)
    bake(hi, lo, imgs["col"], "EMIT"); bake(hi, lo, imgs["nor"], "NORMAL"); bake(hi, lo, imgs["ao"], "AO", samples=80); print(tag, n, round(time.time() - t, 1)); return lo
def body_set(name, field, masks, box_, tile, grid, imgs, tris, step=.4, keep=None):
    t = time.time(); c = coll("COL_People"); hi = mesh("HI_" + name, field, *box_, step, coll=c); paint(hi, masks(pts(hi))); hi.data.materials.append(emit()); lo = mesh("SM_" + name, field, *box_, .8, coll=c); n = reduce(lo, tris, keep); unwrap(lo, tile, grid)
    bake([hi], lo, imgs["col"], "EMIT", .015, .035); bake([hi], lo, imgs["nor"], "NORMAL", .015, .035); bake([hi], lo, imgs["ao"], "AO", .015, .035, 80); print(name, n, round(time.time() - t, 1)); return hi, lo
