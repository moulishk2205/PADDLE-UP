"""Packs the finished parts: one sheet for heads, one for bodies, and a single people.glb. Runs in the open Blender."""
import subprocess, zlib
import bake as K; from bake import *
PUB = os.path.expanduser("~/paddle-up/public/3d"); PARTS = K.TMP + "/parts"; os.makedirs(PUB, exist_ok=True)
HEADS = list("ABCDEFGHWM"); BODIES = [f"body_suit_{i}" for i in range(6)] + [f"body_polo_{i}" for i in range(5)] + ["body_blazer_0", "body_blazer_4", "body_blazer_5", "arm_polo", "arm_suit", "host_upper", "host_foreR", "host_foreL", "chair", "drape"]
FAR = dict(body_suit_0=700, body_suit_2=700, body_polo_0=700, body_blazer_0=700, chair=420, drape=700, **{f"head_{h}": 420 for h in "ABCDEFGH"})
def load(p):
    i = bpy.data.images.load(p, check_existing=False); i.colorspace_settings.name = "Non-Color"; a = pixels4(i); bpy.data.images.remove(i); return a
def pixels4(i): a = np.empty(i.size[0] * i.size[1] * i.channels, F); i.pixels.foreach_get(a); return a.reshape(i.size[1], i.size[0], i.channels)[::-1, :, :3].copy()
def bring(name):
    old = bpy.data.objects.get("SM_" + name)
    if old: bpy.data.objects.remove(old)
    with bpy.data.libraries.load(f"{PARTS}/{name}.blend") as (a, b): b.objects = list(a.objects)
    o = b.objects[0]; coll("COL_People").objects.link(o); o.name = "SM_" + name; o.location = (0, 0, 0); return o
def tile(o, i, cols, rows):
    u = o.data.uv_layers[0].uv; a = np.empty(len(o.data.loops) * 2, F); u.foreach_get("vector", a); a = a.reshape(-1, 2); a = (a + v(i % cols, rows - 1 - i // cols)) / v(cols, rows); u.foreach_set("vector", a.ravel())
def soft(a): b = a.copy(); b[1:-1, 1:-1] = (a[1:-1, 1:-1] * 4 + a[:-2, 1:-1] + a[2:, 1:-1] + a[1:-1, :-2] + a[1:-1, 2:]) / 8; return b
def webp(path, a, q, small=True):
    png(TMP + "/t.png", a); subprocess.run(["/opt/homebrew/bin/cwebp" if os.path.exists("/opt/homebrew/bin/cwebp") else "cwebp", "-quiet", "-q", str(q), "-m", "6", "-sharp_yuv", TMP + "/t.png", "-o", path], check=True)
    if small: png(TMP + "/t.png", (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4); subprocess.run(["/opt/homebrew/bin/cwebp" if os.path.exists("/opt/homebrew/bin/cwebp") else "cwebp", "-quiet", "-q", str(q), "-m", "6", "-sharp_yuv", TMP + "/t.png", "-o", path.replace(".webp", "-s.webp")], check=True)
    print(os.path.basename(path), a.shape, os.path.getsize(path) // 1024, "KB")
def far(o, n):
    m = o.data.copy(); q = bpy.data.objects.new(o.name + "_far", m); coll("COL_People").objects.link(q); d = q.modifiers.new("d", "DECIMATE"); d.ratio = n / len(m.polygons); only(q); bpy.ops.object.modifier_apply(modifier="d"); return q
def people():
    objs = []
    for names, cols, rows, W, HH, tag in ((["head_" + h for h in HEADS], 5, 2, 512, 1024, "heads"), (BODIES, 5, 5, 512, 512, "bodies")):
        C = np.zeros((rows * HH, cols * W, 3), F); N = np.zeros_like(C) + v(.5, .5, 1)
        for i, n in enumerate(names):
            y, x = i // cols * HH, i % cols * W; c, ao = load(f"{PARTS}/{n}_col.png"), soft(soft(load(f"{PARTS}/{n}_ao.png")))[..., :1]; N[y:y + HH, x:x + W] = load(f"{PARTS}/{n}_nor.png")
            if tag == "heads": l = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4) * (.3 + .7 * ao); c = srgb(l)
            else: c[..., 2] = np.sqrt(np.clip(c[..., 2] * (.22 + .78 * ao[..., 0]), 0, 1))
            C[y:y + HH, x:x + W] = c; o = bring(n); tile(o, i, cols, rows); objs.append(o)
            if n in FAR: objs.append(far(o, FAR[n]))
        webp(f"{PUB}/{tag}.webp", C, 84); webp(f"{PUB}/{tag}-n.webp", N, 82)
    glb(PUB + "/people.glb", objs)
    for i, o in enumerate(objs): o.location = (i % 10 * 1.1, 6 + i // 10 * 1.4, 0)
