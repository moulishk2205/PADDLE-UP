"""Preview helpers: paints the sculpts with vertex colours so they can be judged in Blender before baking."""
import time
from sdf import *
import head as H
def vmat(n, rough, sss=0):
    m = bpy.data.materials.get(n) or bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o = t.nodes.new("ShaderNodeOutputMaterial"); b = t.nodes.new("ShaderNodeBsdfPrincipled"); a = t.nodes.new("ShaderNodeVertexColor"); a.layer_name = "Col"; t.links.new(a.outputs[0], b.inputs["Base Color"]); t.links.new(b.outputs[0], o.inputs[0]); b.inputs["Roughness"].default_value = rough
    if sss: b.inputs["Subsurface Weight"].default_value = sss; b.inputs["Subsurface Radius"].default_value = (.01, .004, .002); b.inputs["Subsurface Scale"].default_value = 1
    return m
def wear(o, m): o.data.materials.clear(); o.data.materials.append(m)
def person(tag, k, style, tone, off=0, step=.15, hair=(.014, .011, .010)):
    t = time.time(); c = coll("COL_People"); K = {**H.BASE, **k}
    o = mesh("HI_Head_" + tag, lambda P: H.head(P, k), *H.BOX, step, coll=c); s = H.skin(pts(o), k); paint(o, s[:, :3] * (hexlin(tone) * s[:, 3:] + (1 - s[:, 3:]) * .42)); wear(o, vmat("MAT_Skin", .48, .25)); o.location = (off, 0, 0)
    if style:
        h = mesh("HI_Hair_" + tag, lambda P: np.maximum(H.hairfield(P, k, style), (-H.hair(P, k, style) - .05 if not k.get("fall") else -1e3)), (H.HBOX[0] if k.get("fall") else (-11, -9.5, -13.5)), H.HBOX[1], step, coll=c); n = H.strands(pts(h), H.HAIR[style]); paint(h, np.clip(v(*hair) * (1 + n[:, None] * .9), .002, 1)); wear(h, vmat("MAT_Hair", .42)); h.location = (off, 0, 0)
    for s in (1, -1):
        n = f"Eye_{tag}_{s}"; e = bpy.data.objects.get(n)
        if not e:
            bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=.0124); e = bpy.context.object; e.name = n; [x.objects.unlink(e) for x in list(e.users_collection)]; c.objects.link(e); e.data.shade_smooth()
        e.location = (off + s * .0315 * K["w"], -.0715, .0075); P = np.array([w.co[:] for w in e.data.vertices]); f = -P[:, 1] / .0124; r = np.sqrt(np.clip(1 - f * f, 0, 1)) * 1.24
        paint(e, np.where(f[:, None] > 0, np.where(r[:, None] < .24, .005, np.where(r[:, None] < .6, v(.05, .022, .01), v(.62, .56, .53))), .5)); wear(e, vmat("MAT_Eye", .12))
    print(tag, len(o.data.vertices), round(time.time() - t, 1))
