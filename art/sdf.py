"""Small sculpting kit: shapes as distance fields (centimetres; x to the person's left, y up, z forward), turned into Blender meshes with OpenVDB."""
import numpy as np, bpy, openvdb as vdb, math

F = np.float32
def v(*a): return np.array(a, F)
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def sph(P, c, r): return np.linalg.norm(P - v(*c), axis=-1) - r
def ell(P, c, r, R=None):
    """Ellipsoid, close to a true distance near its surface."""
    q = P - v(*c)
    if R is not None: q = q @ R
    r = v(*r); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def cap(P, a, b, ra, rb=None):
    """Tapered capsule."""
    a, b = v(*a), v(*b); rb = ra if rb is None else rb; ba = b - a; q = P - a; h = np.clip(q @ ba / (ba @ ba), 0, 1); return np.linalg.norm(q - h[..., None] * ba, axis=-1) - (ra + (rb - ra) * h)
def chain(P, pts, rs, k=.6):
    d = None
    for i in range(len(pts) - 1):
        e = cap(P, pts[i], pts[i + 1], rs[i], rs[i + 1]); d = e if d is None else smin(d, e, k)
    return d
def box(P, c, h, r=0., R=None):
    q = P - v(*c)
    if R is not None: q = q @ R
    q = np.abs(q) - (v(*h) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def rot(x=0, y=0, z=0):
    """Columns are the turned axes. Degrees."""
    x, y, z = map(math.radians, (x, y, z)); cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]); return (Y @ X @ Z).astype(F)
def mir(P): Q = P.copy(); Q[..., 0] = np.abs(Q[..., 0]); return Q

def _hash(i, j, k, s):
    n = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 974634777).astype(np.int64) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff).astype(F) / 65535
def noise(P, f, s=0):
    """Smooth value noise, about -1..1."""
    q = P * f; i = np.floor(q).astype(np.int64); u = (q - i).astype(F); u = u * u * (3 - 2 * u); out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (u[..., 0] if a else 1 - u[..., 0]) * (u[..., 1] if b else 1 - u[..., 1]) * (u[..., 2] if c else 1 - u[..., 2]); out = out + w * _hash(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c, s)
    return out * 2 - 1
def fbm(P, f, n=3, s=0): return sum(noise(P, f * 2 ** i, s + i) * .5 ** i for i in range(n))

def mesh(name, fn, lo, hi, step, scale=.01, coll=None, adapt=0.):
    """Meshes the zero surface of fn between lo and hi (cm). Returns a Blender object in metres, Z up, facing -Y."""
    # Look at coarse blocks first and only work out detail near the surface: several times quicker.
    K = 8; n = [(int(math.ceil((hi[i] - lo[i]) / step / K)) + 1) * K for i in range(3)]; B = [k // K for k in n]; bc = np.stack(np.meshgrid(*[lo[i] + step * (np.arange(B[i], dtype=F) * K + (K - 1) / 2) for i in range(3)], indexing="ij"), -1).reshape(-1, 3); c = np.concatenate([fn(bc[a:a + 60000]) for a in range(0, len(bc), 60000)]); near = np.abs(c) < step * K * .5 * 1.7321 * 1.4 + 1.2; D = np.where(c < 0, -3 * step, 3 * step).astype(F).reshape(B).repeat(K, 0).repeat(K, 1).repeat(K, 2)
    off = np.stack(np.meshgrid(*[np.arange(K)] * 3, indexing="ij"), -1).reshape(-1, 3); base = np.stack(np.unravel_index(np.flatnonzero(near), B), -1) * K
    for a in range(0, len(base), 160):
        q = (base[a:a + 160, None] + off[None]).reshape(-1, 3); D[q[:, 0], q[:, 1], q[:, 2]] = np.clip(fn(np.array(lo, F) + q.astype(F) * F(step)), -3 * step, 3 * step)
    g = vdb.FloatGrid(3 * step); g.copyFromArray(D); g.gridClass = vdb.GridClass.LEVEL_SET
    p, t, q = g.convertToPolygons(isovalue=0., adaptivity=adapt); p = p * step + np.array(lo)
    return obj(name, p, [tuple(f[::-1]) for f in q] + [tuple(f[::-1]) for f in t], scale, coll)
def obj(name, p, faces, scale=.01, coll=None):
    p = np.asarray(p); old = bpy.data.objects.get(name)
    if old: m0 = old.data; bpy.data.objects.remove(old); (bpy.data.meshes.remove(m0) if m0.users == 0 else None)
    m = bpy.data.meshes.new(name); m.from_pydata((np.stack([p[:, 0], -p[:, 2], p[:, 1]], -1) * scale).tolist(), [], [tuple(map(int, f)) for f in faces]); m.update(); o = bpy.data.objects.new(name, m); (coll or bpy.context.scene.collection).objects.link(o)
    m.shade_smooth(); return o
def pts(o):
    """Vertex positions back in sculpting space (cm)."""
    a = np.empty(len(o.data.vertices) * 3, F); o.data.vertices.foreach_get("co", a); a = a.reshape(-1, 3) * 100; return np.stack([a[:, 0], a[:, 2], -a[:, 1]], -1)
def paint(o, rgb, name="Col"):
    m = o.data; a = m.color_attributes.get(name) or m.color_attributes.new(name, "FLOAT_COLOR", "POINT"); c = np.ones((len(m.vertices), 4), F); c[:, :rgb.shape[1]] = rgb; a.data.foreach_set("color", c.ravel()); m.update()
def grad(fn, P, e=.04):
    out = np.zeros_like(P)
    for i in range(3): d = np.zeros(3, F); d[i] = e; out[:, i] = fn(P + d) - fn(P - d)
    return out / np.maximum(np.linalg.norm(out, axis=-1, keepdims=True), 1e-9)
def scene(name="PaddleUp"):
    s = bpy.data.scenes.get(name) or bpy.data.scenes.new(name); bpy.context.window.scene = s; return s
def coll(name):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name); s = bpy.context.scene.collection
    if c.name not in s.children: s.children.link(c)
    return c
def hexlin(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(F)
