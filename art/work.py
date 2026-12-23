"""One background Blender per batch: blender -b --factory-startup -P work.py -- head:A body:suit:0 ...
Each piece is sculpted, reduced, unwrapped and baked on its own, then saved for assemble.py."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import time; from sdf import *; import bake as K, body as B, cast
scene(); prefs = bpy.context.preferences.addons["cycles"].preferences; prefs.compute_device_type = "METAL"; prefs.get_devices(); [setattr(d, "use", True) for d in prefs.devices]
OUT = K.TMP + "/parts"; os.makedirs(OUT, exist_ok=True)
def hands(P): return (P[:, 2] > 22) * (P[:, 1] > 74) * 1. + .5 * (P[:, 1] > 100)
for job in sys.argv[sys.argv.index("--") + 1:]:
    t = time.time(); kind, *a = job.split(":"); name = "_".join([kind, *a]); res = (512, 1024) if kind == "head" else (512, 512); im = dict(col=K.image("c", res), nor=K.image("n", res, (.5, .5, 1, 1)), ao=K.image("a", res, (1, 1, 1, 1)))
    if kind == "head": lo = K.head_set(a[0], (0, 0), (1, 1), im, 6000 if a[0] in "WM" else 2600, .14)
    elif kind == "body":
        fit, pose = a[0], int(a[1]); st = pose == 5; hi, lo = K.body_set(name, lambda P: B.body(P, pose, fit), lambda P: B.masks(P, pose, fit), B.STANDBOX if st else B.BOX, (0, 0), (1, 1), im, 4200 if st else 2700, .36, None if st else hands)
    elif kind == "arm": hi, lo = K.body_set(name, lambda P: B.armfield(P, a[0]), lambda P: B.armmasks(P, a[0]), B.ARMBOX, (0, 0), (1, 1), im, 1100, .25, lambda P: (P[:, 1] < -47) * 1.)
    elif kind == "host": f, bx, n = B.ARMS_[a[0]]; hi, lo = K.body_set(name, lambda P: B.floor_(f(P)), lambda P: B.weigh(f(P)), bx, (0, 0), (1, 1), im, n, .25, lambda P: (P[:, 1] < -25) * (a[0] != "upper") * 1.)
    elif kind == "chair": hi, lo = K.body_set(name, B.chair, B.chairmask, B.CHAIRBOX, (0, 0), (1, 1), im, 1100, .4)
    elif kind == "drape": hi, lo = K.body_set(name, B.drape, B.drapemask, B.DRAPEBOX, (0, 0), (1, 1), im, 1900, .8)
    lo.name = "SM_" + name; lo.data.materials.clear(); bpy.data.libraries.write(f"{OUT}/{name}.blend", {lo}, fake_user=False, compress=True)
    for k in im: K.png(f"{OUT}/{name}_{k}.png", K.srgb(K.pixels(im[k])) if k == "col" and kind == "head" else K.pixels(im[k]))
    print("PART", name, round(time.time() - t, 1), flush=True)
