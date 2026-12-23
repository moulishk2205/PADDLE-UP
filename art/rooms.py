"""The seven auction halls. Everything is written in the game's own space (x right, y up, z towards your chair, metres),
lit with real lamps in Cycles, and the light is baked into a sheet so the game gets bounced light for free.
Groups: floor (carpet), lit and wood (big surfaces, share one light sheet), fine (small parts, light kept in the vertices),
glow (lamps and edges), tint (edges that follow the leading team's colour), blind (amber lamps)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import math, time, random, bmesh, subprocess
from mathutils import Vector, Matrix
from sdf import *
import bake as K
PUB = os.path.expanduser("~/paddle-up/public/3d"); DECK, FRONT, BACK = 1., -15.6, -21.6; HUBZ = -17.5
ROW3 = lambda h: [(3, 9.2, 34, 0), (4, 14.4, 41, h), (3, 19.6, 24, h * 2)]
ROW2 = lambda h: [(5, 10.4, 57, 0), (5, 17.2, 40, h)]
PLAN = {2021: ("drape", [(5, 10.6, 57, 0), (3, 17.4, 29, 0)]), 2022: ("drape", ROW3(0)), 2023: ("ring", ROW2(.3)), 2024: ("ring", ROW2(.4)), 2025: ("round", ROW2(.45)), 2026: ("ring", ROW2(.5)), 2027: ("goa", ROW3(.36))}
sin, cos, pi = math.sin, math.cos, math.pi
def hexl(c): return tuple(float(x) for x in hexlin(c)) if isinstance(c, str) else tuple(c)
def mixc(a, b, k): a, b = hexl(a), hexl(b); return tuple(x + (y - x) * k for x, y in zip(a, b))
def rotm(r): return Matrix.Rotation(r[1], 3, "Y") @ Matrix.Rotation(r[0], 3, "X") @ Matrix.Rotation(r[2], 3, "Z")
class Room:
    def __init__(s, season): s.season = season; s.g = {}; s.lamps = []; s.screens = []
    def add(s, g, vs, fs, col):
        G = s.g.setdefault(g, ([], [], [])); n = len(G[0]); G[0].extend(tuple(p) for p in vs); G[1].extend(tuple(i + n for i in f) for f in fs); G[2].extend([hexl(col)] * len(fs))
    def box(s, g, size, p, col, r=(0, 0, 0), skip=""):
        w, h, d = (x / 2 for x in size); M = rotm(r); P = Vector(p); vs = [M @ Vector((x * w, y * h, z * d)) + P for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
        F6 = dict(l=(0, 1, 3, 2), r=(4, 6, 7, 5), b=(0, 4, 5, 1), t=(2, 3, 7, 6), k=(0, 2, 6, 4), f=(1, 5, 7, 3)); s.add(g, vs, [f for k, f in F6.items() if k not in skip], col)
    def quad(s, g, a, b, c, d, col): s.add(g, [a, b, c, d], [(0, 1, 2, 3)], col)
    def bar(s, g, a, b, w, h=None, col="#111111", up=(0, 0, 1)):
        """A beam from a to b; w across, h along `up`."""
        h = h or w; a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = Vector(up); u = (u - d * u.dot(d)); u = u.normalized() if u.length > 1e-4 else Vector((1, 0, 0)); q = d.cross(u); vs = [e + q * (x * w / 2) + u * (y * h / 2) for e in (a, b) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; s.add(g, vs, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], col)
    def tube(s, g, pts_, r, col, n=6, closed=False):
        P = [Vector(p) for p in pts_]; R = []; m = len(P)
        for i, p in enumerate(P):
            t = (P[(i + 1) % m] - P[i - 1] if closed else P[min(i + 1, m - 1)] - P[max(i - 1, 0)]).normalized(); u = t.cross(Vector((0, 0, 1))); u = u.normalized() if u.length > .05 else t.cross(Vector((0, 1, 0))).normalized(); w = t.cross(u); R.append([p + (u * cos(k / n * 2 * pi) + w * sin(k / n * 2 * pi)) * r for k in range(n)])
        s.add(g, [v_ for ring in R for v_ in ring], [(i * n + k, i * n + (k + 1) % n, ((i + 1) % m) * n + (k + 1) % n, ((i + 1) % m) * n + k) for i in range(m if closed else m - 1) for k in range(n)], col)
    def poly(s, g, pts2, depth, p, col, r=(0, 0, 0), side=None):
        """A flat outline (x, y) given depth towards you."""
        from mathutils.geometry import tessellate_polygon
        M = rotm(r); P = Vector(p); n = len(pts2); f = [M @ Vector((x, y, depth)) + P for x, y in pts2]; b = [M @ Vector((x, y, 0)) + P for x, y in pts2]; T = tessellate_polygon([[Vector((x, y, 0)) for x, y in pts2]]); area = sum(pts2[i][0] * pts2[(i + 1) % n][1] - pts2[(i + 1) % n][0] * pts2[i][1] for i in range(n)); fs = []
        for t in T: q = [pts2[i] for i in t]; a = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]); fs.append(tuple(t) if a > 0 else tuple(reversed(t)))
        s.add(g, f, fs, col); s.add(g, f + b, [((i, i + n, (i + 1) % n + n, (i + 1) % n) if area > 0 else ((i + 1) % n, (i + 1) % n + n, i + n, i)) for i in range(n)], side or col)
    def disc(s, g, r0, r1, p, col, depth=.06, seg=64, a0=0., a1=2 * pi):
        """A ring standing up and facing you."""
        A = [a0 + (a1 - a0) * i / seg for i in range(seg + 1)]; vs = []; fs = []
        for a in A: vs += [(p[0] + cos(a) * r0, p[1] + sin(a) * r0, p[2] + depth), (p[0] + cos(a) * r1, p[1] + sin(a) * r1, p[2] + depth), (p[0] + cos(a) * r1, p[1] + sin(a) * r1, p[2]), (p[0] + cos(a) * r0, p[1] + sin(a) * r0, p[2])]
        for i in range(seg): a, b = i * 4, i * 4 + 4; fs += [(a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1), (a + 3, a, b, b + 3)]
        s.add(g, vs, fs, col)
    def hoop(s, g, r, h, p, col, t=.12, seg=64, a0=0., a1=2 * pi, inner=None):
        """A band lying flat, like a ring of light overhead. r is the outside."""
        vs, fs, f2 = [], [], []
        for i in range(seg + 1): a = a0 + (a1 - a0) * i / seg; [vs.append((p[0] + sin(a) * q, p[1] + y, p[2] + cos(a) * q)) for q, y in ((r, -h / 2), (r, h / 2), (r - t, h / 2), (r - t, -h / 2))]
        for i in range(seg): a, b = i * 4, i * 4 + 4; fs += [(a, b, b + 1, a + 1), (a + 1, b + 1, b + 2, a + 2), (a + 3, a, b, b + 3)[::-1]]; f2.append((a + 2, b + 2, b + 3, a + 3))
        s.add(g, vs, fs, col); s.add(g, vs, f2, inner or col)
    def lamp(s, kind, p, to, w, col="#ffffff", size=.3, ang=50, blend=.6): s.lamps.append((kind, p, to, w, col, size, ang, blend))
# ---------- shared parts ----------
def spots(season): return [(sin(a) * r, y, HUBZ + cos(a) * r, a + pi) for n, r, sp, y in PLAN[season][1] for i in range(n) for a in [(1 - 2 * i / (n - 1)) * sp * pi / 180]]
def outline(R, r, W, zmin):
    """The front edge of a step: an arc round the stage, cut off at the sides."""
    xs = [W * math.sin(t) for t in np.linspace(-pi / 2, pi / 2, 49)]; return [(x, max(zmin, HUBZ + math.sqrt(max(r * r - x * x, 0)))) for x in xs]
def ground(R, W, zf, zb, steps, Wt, edge, riser, rail=None, zmin=-12.6):
    R.bounds = (W, zf, zb); R.quad("floor", (-W, 0, zb), (W, 0, zb), (W, 0, zf), (-W, 0, zf), "#ffffff")
    for r, y0, y1 in steps:
        L = outline(R, r, Wt, zmin); n = len(L); vs = [(x, y1, z) for x, z in L] + [(x, y1, zb) for x, z in L]; R.add("floor", vs, [(i, i + n, i + n + 1, i + 1) for i in range(n - 1)], "#ffffff"); vs = [(x, y0, z) for x, z in L] + [(x, y1, z) for x, z in L]; R.add("lit", vs, [(i, i + n, i + n + 1, i + 1) for i in range(n - 1)], riser)
        for q in (-1, 1): z = L[0][1]; R.add("lit", [(q * Wt, y0, z), (q * Wt, y0, zb), (q * Wt, y1, zb), (q * Wt, y1, z)], [(0, 1, 2, 3) if q > 0 else (3, 2, 1, 0)], riser)
        if edge: R.tube("glow", [(-Wt - .02, y1 - .03, zb)] + [(x, y1 - .03, z - .02) for x, z in L] + [(Wt + .02, y1 - .03, zb)], .022, edge, 4)
        for a in (-.42, .42): x, z = sin(a) * r, HUBZ + cos(a) * r; R.box("fine", (1.3, (y1 - y0) / 2, .34), (sin(a) * (r - .17), y0 + (y1 - y0) / 4, HUBZ + cos(a) * (r - .17)), riser, (0, a, 0))
        if rail:
            pts_ = [(q * Wt, y1, z) for q in (-1, 1) for z in np.arange(L[0][1] + .1, zb - .3, 1.7)]
            for x, y, z in pts_: R.bar("fine", (x, y, z), (x, y + .95, z), .045, None, rail)
            for q in (-1, 1): [R.bar("fine", (q * Wt, y1 + h, L[0][1] + .1), (q * Wt, y1 + h, zb - .3), .05 if h > .8 else .03, None, rail) for h in (.95, .62, .3)]
def deck(R, col, steps, edge="#ffffff", W=15.5, front=None, tread=None):
    R.quad("lit", (-W, DECK, FRONT), (W, DECK, FRONT), (W, DECK, -24.4), (-W, DECK, -24.4), col); R.quad("lit", (-W, 0, FRONT), (W, 0, FRONT), (W, DECK, FRONT), (-W, DECK, FRONT), front or col); R.box("glow", (W * 2, .045, .045), (0, DECK - .01, FRONT + .02), edge); tread = tread or col
    for q in (-1, 1): R.quad("lit", *[(q * W, 0, FRONT), (q * W, 0, -24.4), (q * W, DECK, -24.4), (q * W, DECK, FRONT)][:: q], front or col)
    for i in range(4):
        h, hw, d = DECK - .2 - i * .2, 3 + i * .75, 1.15 + i * .72
        if steps == "chevron":
            pts_ = [(-hw, 0), (0, d), (hw, 0)]; L = [(-hw, FRONT), (-hw, FRONT + .25), (0, FRONT + d), (hw, FRONT + .25), (hw, FRONT)]
        elif steps == "round": L = [(-cos(t) * hw, FRONT + sin(t) * (d + .1 * hw)) for t in np.linspace(0, pi, 33)]
        else: L = [(-hw, FRONT), (-hw, FRONT + d * .75), (hw, FRONT + d * .75), (hw, FRONT)]
        n = len(L); R.add("lit", [(x, h, z) for x, z in L], [tuple(range(n))], tread); R.add("lit", [(x, 0, z) for x, z in L] + [(x, h, z) for x, z in L], [(k, k + 1, k + n + 1, k + n) for k in range(n - 1)], front or col); R.tube("glow", [(x, h - .015, z + .012) for x, z in L], .018, edge, 4)
def rig(R, hi=0., zs=(-13.5, -6.5, .5), X=14., y=10.6, lamps=True):
    for j, z in enumerate(zs):
        h = y + (hi if j == 0 else 0)
        for dy, dz in ((0, 0), (0, .45), (.5, .22)): R.bar("fine", (-X, h + dy, z + dz), (X, h + dy, z + dz), .055, None, "#3a3d44")
        n = 24
        for i in range(n): x0, x1 = -X + i * 2 * X / n, -X + (i + 1) * 2 * X / n; e = i % 2; R.bar("fine", (x0, h + .5 * e, z + .22), (x1, h + .5 * (1 - e), z + (0 if e else .45)), .028, None, "#33363d")
        if lamps:
            for i in range(9): x = -X * .88 + i * X * .22; R.box("fine", (.26, .34, .26), (x, h - .3, z), "#101115", (.5, 0, 0)); R.box("fine", (.05, .3, .05), (x, h - .1, z), "#1c1e23"); R.disc("glow", 0, .1, (x, h - .42, z + .12), "#fff2dc", .02, 10)
def screens(R, led, k=2.2, crest=True):
    """The big screens glow in the bake but are drawn live in the game."""
    L = [(7.9, 4.26, -6.25, 4.3, BACK, 0), (7.9, 4.26, 6.25, 4.3, BACK, 0), (3.6, 5.76, 0, 4.7, BACK - .5, 0), (5.4, 5.6, 13.9, 4.15, BACK + 1.5, -.36), (5.4, 5.4, -13.9, 4.1, BACK + 1.5, .36)] + ([(7.9, 1.79, -6.25, 8.0, BACK - .1, 0), (7.9, 1.79, 6.25, 8.0, BACK - .1, 0)] if crest else [])
    for w, h, x, y, z, ry in L: R.screens.append((w, h, x, y, z, ry, led, k)); R.box("lit", (w + .3, h + .3, .3), (x - sin(ry) * .22, y, z - cos(ry) * .22), "#0b0c10", (0, ry, 0), "k")
    for q in (-1, 1):
        for e in (-1, 1): x, z = q * 13.9 + cos(q * .36) * e * 3.0, BACK + 1.5 + e * 3 * sin(q * .36); R.bar("glow", (x, .3, z), (x, 8.0, z), .06, None, "#ffffff")
def blinders(R, y=6.81, mid=True):
    for q in (-1, 1):
        for i in range(8): R.box("blind", (.62, .17, .1), (q * 6.25 - 3.4 + i * .97, y, BACK + .14), "#ff8a3c"); R.box("fine", (.7, .25, .1), (q * 6.25 - 3.4 + i * .97, y, BACK + .07), "#101115")
    if mid: [R.box("blind", (.62, .17, .1), (-.95 + i * .95, 7.85, BACK - .3), "#ff8a3c") for i in range(3)]
def desk(R, body, stripe=None, top="#efe9e0"):
    x, z = 8.6, FRONT - 2.1; R.box("lit", (6.2, .78, .84), (x, DECK + .39, z), body); R.box("wood", (6.4, .06, 1.), (x, DECK + .81, z), top)
    if stripe: [R.poly("lit", [(-.25 + i * .95, .02), (.02 + i * .95, .02), (.3 + i * .95, .76), (.03 + i * .95, .76)], .012, (x - 2.7, DECK, z + .42), stripe) for i in range(6)]
def wallpanels(R, x0, z0, z1, H, base, frame, skirt, q, bay=3.4, art=None, flute=None):
    """A hotel wall: timber skirting, raised mouldings, and every other bay ribbed."""
    w = -q; X = x0 * q; n = max(1, round((z1 - z0) / bay)); b = (z1 - z0) / n; R.quad("lit", *[(X, 0, z0), (X, 0, z1), (X, H, z1), (X, H, z0)][:: q], base); R.box("wood", (.08, .42, z1 - z0), (X + w * .04, .21, (z0 + z1) / 2), skirt); R.box("lit", (.16, .16, z1 - z0), (X + w * .08, H * .82, (z0 + z1) / 2), frame)
    for i in range(n):
        c = z0 + (i + .5) * b; R.box("lit", (.22, H * .82, .34), (X + w * .11, H * .41, z0 + i * b), frame)
        if flute and i % 2:
            for k in range(13): R.box("fine", (.09, H * .7, .1), (X + w * .045, H * .41, c + (k - 6) * (b - .7) / 13), flute, skip="l" if w > 0 else "r")
        else:
            for a in (-1, 1): R.box("fine", (.05, H * .66, .07), (X + w * .025, H * .43, c + a * (b / 2 - .5)), frame)
            for y in (H * .1, H * .76): R.box("fine", (.05, .07, b - .95), (X + w * .025, y, c), frame)
            if art: R.box("glow", (.1, .5, .12), (X + w * .12, 2.6, c), art); R.lamp("area", (X + w * .3, 2.9, c), (X + w * .3, 9, c), 14, "#ffcf92", .3); R.lamp("area", (X + w * .3, 2.3, c), (X + w * .3, 0, c), 7, "#ffcf92", .3)
def door(R, q, x, z, col="#6b4326"): R.box("wood", (.1, 2.9, 2.1), (q * (x - .05), 1.45, z), col); [R.box("fine", (.13, 2.3, .8), (q * (x - .07), 1.45, z + e * .5), mixc(col, "#000000", .25)) for e in (-1, 1)]; [R.box("fine", (.09, .5, .03), (q * (x - .16), 1.2, z + e * .09), "#c9a765") for e in (-1, 1)]
def plinths(R, trim, l="#14151c", r="#14151c"):
    for x, c in ((-2.5, l), (2.5, r)): R.box("lit", (.72, .94, .72), (x, DECK + .47, FRONT - 1.7), c); R.box("glow", (.76, .03, .76), (x, DECK + .955, FRONT - 1.7), trim)
def pools(R, w=260, col="#fff0da", h=9.6):
    for x, y, z, ry in spots(R.season): R.lamp("spot", (x * .92, h, z - 1.4), (x, y + .7, z), w, col, .25, 34, .7)

# ---------- the seven halls ----------
def goa(R):
    W, zf, zb, H = 16.6, -24.4, 11.4, 11.6; cream, pale = "#d8cbb4", "#efe9dd"; ground(R, W, zf, zb, [(11.9, 0, .36), (17.1, .36, .72)], 13.3, "#fff0d2", "#7d1734", "#17181d"); deck(R, "#3a0c1c", "square", "#fff0dc", front="#6d1330", tread="#5b1029")
    for q in (-1, 1): wallpanels(R, W, zf, zb, H, cream, pale, "#7b5030", q, 3.4, "#ffdca8", "#a87a50"); door(R, q, W, 8.4)
    R.quad("lit", (W, 0, zb), (-W, 0, zb), (-W, H, zb), (W, H, zb), cream); [R.box("lit", (.34, H, .2), (x, H / 2, zb - .1), pale) for x in np.linspace(-W, W, 11)]; R.box("wood", (2 * W, .42, .08), (0, .21, zb - .04), "#7b5030"); [R.box("wood", (2.6, 3, .1), (x, 1.5, zb - .05), "#6b4326") for x in (-8, 8)]
    # flat pale ceiling, a lowered edge with hidden light above it, rows of downlights
    R.quad("lit", (-W, H, zf), (W, H, zf), (W, H, zb), (-W, H, zb), "#efe8db")
    for q in (-1, 1): R.box("lit", (2.2, .3, zb - zf), (q * (W - 1.1), H - .75, (zf + zb) / 2), pale); R.box("glow", (.1, .06, zb - zf - .6), (q * (W - 2.05), H - .55, (zf + zb) / 2), "#ffd9a0"); R.lamp("strip", (q * (W - 1.7), H - .56, (zf + zb) / 2), (0, H + 1.5, (zf + zb) / 2), 1500, "#ffe0b4", zb - zf - 1)
    for x in (-10.4, -5.2, 0, 5.2, 10.4):
        for z in (-9.6, -4, 1.6, 7.2): R.disc_down(x, H - .015, z, .17, "#fff3de"); R.lamp("spot", (x, H - .1, z), (x, 0, z), 620, "#fff3e2", .3, 100, 1.)
        for z in (-12.4, -6.8, -1.2, 4.4): R.box("fine", (.5, .02, .5), (x + 2.6 if x < 10 else x - 13, H - .01, z), "#cfc7b8")
    # stage: a wall of maroon, slanted panels, the great disc ringed with gavels, ropes of teal
    R.quad("lit", (-W, 0, zf + .02), (W, 0, zf + .02), (W, H, zf + .02), (-W, H, zf + .02), "#4a0c22")
    for q in (-1, 1):
        for i, c in enumerate(("#b01f4c", "#7a1438", "#c9356a", "#0f8187", "#7a1438")): x = q * (3.6 + i * 2.75); R.poly("lit", [(x - q * .2, 0), (x + q * 1.75, 0), (x + q * 3.6, 10.4), (x + q * 1.65, 10.4)][:: q], .22, (0, .9, -23.9 + i * .12), c); [R.bar("tint" if i % 2 else "glow", (a, .9, -23.63 + i * .12), (b, 11.3, -23.63 + i * .12), .06, None, "#ffffff") for a, b in ((x - q * .2, x + q * 1.65),)]
        for i in range(5): R.tube("fine", [(q * (11 + i * .22 + 1.5 * sin(t * 2.4 + i * .28)), 1.2 + t * 2.9, -22.9 + .5 * cos(t * 3 + i * .5)) for t in np.linspace(0, 3.2, 40)], .055, "#1fa7a6" if i % 2 else "#0d6f75", 6)
    cy, cz = 7.0, -22.75
    for i, (r0, r1, c) in enumerate(((0, 1.5, "#7a1438"), (1.5, 2.1, "#e7c169"), (2.1, 2.9, "#0f8187"), (2.9, 3.3, "#f3e6cf"), (3.3, 4.15, "#a51c48"), (4.15, 4.4, "#e7c169"))): R.disc("lit", r0, r1, (0, cy, cz), c, .1 + (i % 2) * .08)
    for r in (2.12, 3.3, 4.42): R.disc("glow", r, r + .045, (0, cy, cz + .16), "#fff1d2", .04, 72)
    for i in range(18): a = i / 18 * 2 * pi; u = Vector((cos(a), sin(a), 0)); c = Vector((0, cy, cz + .3)) + u * 3.72; R.bar("fine", c - u * .32, c + u * .2, .07, None, "#d9a63a"); t = Vector((-u.y, u.x, 0)); R.bar("fine", c + u * .24 - t * .19, c + u * .24 + t * .19, .17, None, "#e9b94c")
    screens(R, "#a02850", 2., False); blinders(R, 6.7, False); desk(R, "#0f6a70", "#c0264e"); plinths(R, "#ffe6b0", "#5b2a7a", "#f0ece4"); rig(R, 0, (-13.5, -6.5), 13.6, 10.3)
    R.lamp("area", (0, H - .3, -3), (0, 0, -3), 1500, "#fff6ea", 12); R.lamp("area", (0, 5, -4), (0, H, -4), 900, "#fff4e6", 16); pools(R, 420, "#fff6ea"); [R.lamp("spot", (x, 10, -11.5), (x * .8, 1.4, -18.5), 420, "#fff1de", .3, 44) for x in (-7, 0, 7)]; [R.lamp("spot", (q * x, 1.3, -20.6), (q * x, 10, -24), 160, c, .3, 60) for q in (-1, 1) for x, c in ((4.5, "#ff4f8b"), (9, "#38d0d0"), (14, "#ff4f8b"))]
def coffers(R, W, zf, zb, H, nx, nz, beam, inner, glow, depth=.75, wash=None):
    X = np.linspace(-W, W, nx + 1); Z = np.linspace(zf, zb, nz + 1); R.quad("lit", (-W, H, zf), (W, H, zf), (W, H, zb), (-W, H, zb), inner)
    for x in X: R.box("lit", (.7, depth, zb - zf), (x, H - depth / 2, (zf + zb) / 2), beam, skip="t")
    for z in Z: R.box("lit", (2 * W, depth, .7), (0, H - depth / 2 - .01, z), beam, skip="t")
    for i in range(nx):
        for j in range(nz):
            x, z = (X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2; w, d = X[1] - X[0] - 1.1, Z[1] - Z[0] - 1.1
            for a, b, c, e in ((-w / 2, -d / 2, w / 2, -d / 2), (-w / 2, d / 2, w / 2, d / 2), (-w / 2, -d / 2, -w / 2, d / 2), (w / 2, -d / 2, w / 2, d / 2)): R.bar("glow", (x + a, H - depth + .1, z + b), (x + c, H - depth + .1, z + e), .07, None, glow)
            R.lamp("area", (x, H - depth, z), (x, H + 2, z), 46, wash or glow, min(w, d) * .8)
def chandelier(R, x, y, z, k=1.):
    R.bar("fine", (x, y + 1.6 * k, z), (x, y, z), .04, None, "#b8904a")
    for r, h, n in ((.95, 0, 14), (.6, .32, 10), (.32, .6, 6)):
        R.hoop("fine", r * k, .05, (x, y + h * k, z), "#c79c4e", .04, 24)
        for i in range(n): a = i / n * 2 * pi; px, pz = x + sin(a) * r * k, z + cos(a) * r * k; R.box("glow", (.05, .13, .05), (px, y + h * k + .1, pz), "#ffe2b0"); R.box("glow", (.03, .24 * k, .03), (px, y + h * k - .18, pz), "#fff4df", (0, a, .3))
    R.lamp("point", (x, y - .35, z), None, 170 * k, "#ffd9a2", .5)
def chola(R):
    W, zf, zb, H = 16.6, -24.4, 10.6, 12.8; wood = "#7a4a2a"; ground(R, W, zf, zb, [], 13, None, "#222222"); deck(R, "#161a4a", "round", "#dfe9ff", front="#10143c")
    for q in (-1, 1): wallpanels(R, W, zf, zb, H, "#b48a62", "#d9b88c", "#5a3218", q, 3.5, "#ffcf8c", "#6e4326"); door(R, q, W, 7.8)
    R.quad("lit", (W, 0, zb), (-W, 0, zb), (-W, H, zb), (W, H, zb), "#a97f58"); [R.box("lit", (.5, H, .3), (x, H / 2, zb - .15), "#d9b88c") for x in np.linspace(-W, W, 9)]; coffers(R, W, zf, zb, H, 5, 6, "#8a6242", "#e9d2ac", "#ffd193", .8)
    R.quad("lit", (-W, 0, zf + .02), (W, 0, zf + .02), (W, H, zf + .02), (-W, H, zf + .02), "#1a2f86")
    for q in (-1, 1): # the white and blue A-shaped towers, studded with bulbs
        for e, w in ((0, .46), (1, .5)):
            x0, x1, z = q * (2.2 + e * 8.5), q * (1.3 + e * 9.1), -21.1 + e * .2; R.poly("lit", [(x0 - w / 2, 0), (x0 + w / 2, 0), (x1 + w / 2, 8.9), (x1 - w / 2, 8.9)], .4, (0, DECK, z), "#e8edf8" if not e else "#3f63d6"); [R.bar("tint", (x0 + s_ * w / 2, DECK, z + .42), (x1 + s_ * w / 2, 9.9, z + .42), .05, None, "#ffffff") for s_ in (-1, 1)]
            for i in range(12 if not e else 0): t = (i + .6) / 12; R.disc("glow", 0, .12, (x0 + (x1 - x0) * t, DECK + 8.9 * t, z + .4), "#fff2d6", .06, 12)
        for i in range(4): R.box("lit", (1.1, 9.4 - i * .7, .2), (q * (12 + i * 1.25), DECK + 4.7 - i * .35, -23.6 + i * .3), ("#2747b4", "#16246c")[i % 2]); R.box("tint", (.05, 9.4 - i * .7, .05), (q * (12.55 + i * 1.25), DECK + 4.7 - i * .35, -23.46 + i * .3), "#ffffff")
    R.box("lit", (3.5, .7, .5), (0, 10.05, -21.1), "#e8edf8"); R.box("tint", (3.5, .05, .05), (0, 9.72, -20.84), "#ffffff"); screens(R, "#2b4bb4", 2.4); blinders(R); desk(R, "#141b56"); plinths(R, "#f3d9a4"); rig(R, 0, (-13.5,), 13.8, 10.7)
    [chandelier(R, x, 10.0, z, 1.15) for x in (-8.3, 8.3) for z in (-9, 1)]; pools(R, 190, "#ffe6c4", 11); [R.lamp("spot", (x, 10.4, -11), (x * .8, 1.4, -18.5), 480, "#fff3e2", .3, 44) for x in (-7, 0, 7)]
    [R.lamp("spot", (q * 12, 9.6, z), (q * 16.4, 6, z + .5), 330, c, .4, 90) for q in (-1, 1) for z, c in ((-14, "#4a5cff"), (-7, "#8a3cff"), (0, "#4a5cff"), (6, "#8a3cff"))]
def garden(R):
    W, zf, zb, H = 16.6, -24.4, 12.2, 12.8; cream, gilt = "#e4d3b8", "#c9a25c"; ground(R, W, zf, zb, [], 13, None, "#222222"); deck(R, "#1c1246", "round", "#e6dcff", front="#170e3c")
    for q in (-1, 1): # arches down both sides, washed from below
        n, b = 8, (zb - zf) / 8; X = q * W; R.quad("lit", *[(X, 0, zf), (X, 0, zb), (X, H, zb), (X, H, zf)][:: q], "#c8b190"); R.box("wood", (.1, .5, zb - zf), (X - q * .05, .25, (zf + zb) / 2), "#6a4527"); R.box("lit", (.4, .3, zb - zf), (X - q * .2, 9.6, (zf + zb) / 2), cream)
        for i in range(n):
            z0 = zf + i * b; c = z0 + b / 2; R.box("lit", (.55, 9.5, .62), (X - q * .27, 4.75, z0), cream); R.box("lit", (.7, .4, .8), (X - q * .35, 8.0, z0), gilt); r = b / 2 - .45; R.tube("lit", [(X - q * .22, 6.2 + sin(t) * r, c + cos(t) * r) for t in np.linspace(0, pi, 21)], .17, cream, 6); [R.box("lit", (.34, 6.2, .3), (X - q * .17, 3.1, c + e * r), cream) for e in (-1, 1)]
            R.quad("lit", *[(X - q * .02, .5, c - r), (X - q * .02, .5, c + r), (X - q * .02, 6.2, c + r), (X - q * .02, 6.2, c - r)][:: q], "#6f5a86"); R.lamp("area", (X - q * .8, .4, c), (X - q * .2, 9, c), 60, "#b06cff" if i % 2 else "#5a6cff", .5); R.box("glow", (.12, .6, .14), (X - q * .6, 5, z0), "#ffd9a0"); R.lamp("point", (X - q * .95, 5, z0), None, 22, "#ffcb8a", .1)
    R.quad("lit", (W, 0, zb), (-W, 0, zb), (-W, H, zb), (W, H, zb), "#c8b190"); [R.box("lit", (.6, H, .4), (x, H / 2, zb - .2), cream) for x in np.linspace(-W, W, 8)]
    # an ornate ceiling: three round domes with gilt rims and hidden light
    R.quad("lit", (-W, H, zf), (W, H, zf), (W, H, zb), (-W, H, zb), "#ead9bd")
    for z in (-12.5, -2.4, 7.4):
        for x, r in ((0, 4.3), (-10.8, 2.7), (10.8, 2.7)): R.hoop("lit", r + .55, .42, (x, H - .21, z), cream, .5, 48); R.hoop("fine", r + .62, .1, (x, H - .43, z), gilt, .12, 48); R.hoop("glow", r - .12, .05, (x, H - .3, z), "#ffd9a2", .07, 48); R.hoop("lit", r * .62, .16, (x, H - .08, z), gilt, .18, 40); R.lamp("area", (x, H - .5, z), (x, H + 1, z), 24 * r, "#ffd2a0", r * 1.3); R.lamp("area", (x, H - .55, z), (x, 0, z), 40 * r, "#ffe0ba", r)
    for z in (-7.4, 2.5): R.box("lit", (2 * W, .5, .7), (0, H - .25, z), cream); R.box("fine", (2 * W, .08, .86), (0, H - .5, z), gilt)
    R.quad("lit", (-W, 0, zf + .02), (W, 0, zf + .02), (W, H, zf + .02), (-W, H, zf + .02), "#2a1a72")
    for q in (-1, 1):
        for i in range(6): x = q * (10.7 + i * .95); R.box("lit", (.7, 9.6 - i * .4, .24), (x, DECK + 4.8 - i * .2, -23.4 + i * .36), ("#4b2fae", "#271768")[i % 2]); R.box("tint", (.05, 9.6 - i * .4, .05), (x - q * .37, DECK + 4.8 - i * .2, -23.25 + i * .36), "#ffffff")
        R.poly("lit", [(-.2, 0), (.2, 0), (.17, 8.2), (-.17, 8.2)], .4, (q * 2.05, DECK, -21.35), "#e9e4f8"); [R.bar("tint", (q * 2.05 + e * .2, DECK, -20.93), (q * 2.05 + e * .17, 9.2, -20.93), .04, None, "#ffffff") for e in (-1, 1)]
    for i in range(3): R.disc("glow", 1.05 + i * .28, 1.11 + i * .28, (0, 9.7, -21.7), "#cdbcff", .05, 48)
    screens(R, "#5b36b8", 2.4); blinders(R); desk(R, "#23165c"); plinths(R, "#f5d7a0"); rig(R, 0, (-13.5,), 13.8, 10.5); [chandelier(R, 0, 9.8, z, 1.5) for z in (-2.4, 7.4)]
    pools(R, 190, "#ffe4c2", 11); [R.lamp("spot", (x, 10.2, -11), (x * .8, 1.4, -18.5), 460, "#fff3e6", .3, 44) for x in (-7, 0, 7)]
def kochi(R):
    W, zf, zb, H = 16.6, -24.4, 11.4, 12.4; ground(R, W, zf, zb, [(13.7, 0, .3)], 14.3, "#bfe4ff", "#12275c", None); deck(R, "#0c2050", "round", "#e4f3ff", front="#0a1a44")
    for q in (-1, 1): # deep blue walls with tall lit fins
        X = q * W; R.quad("lit", *[(X, 0, zf), (X, 0, zb), (X, H, zb), (X, H, zf)][:: q], "#22407f"); R.box("wood", (.1, .5, zb - zf), (X - q * .05, .25, (zf + zb) / 2), "#3a2a20")
        for i in range(12): z = zf + 1.4 + i * 3.05; R.box("lit", (.5, 10.6, .24), (X - q * .25, 5.3, z), "#dfe6f2"); R.box("glow", (.06, 10.2, .05), (X - q * .1, 5.3, z + .17), "#4fb4ff"); R.lamp("strip_y", (X - q * .3, 5.3, z + .5), (X, 5.3, z + 1.4), 46, "#3f9bff", 9.6); [R.box("lit", (.08, 2.7, 2.1), (X - q * .04, 1.9 + k * 3.3, z + 1.55), ("#2f5cb4", "#1b3672", "#2a4f9c")[k]) for k in range(3)]
        door(R, q, W, 8.6, "#4a3424")
    R.quad("lit", (W, 0, zb), (-W, 0, zb), (-W, H, zb), (W, H, zb), "#22407f"); [R.box("lit", (.3, H, .4), (x, H / 2, zb - .2), "#dfe6f2") for x in np.linspace(-W, W, 11)]
    R.quad("lit", (-W, H, zf), (W, H, zf), (W, H, zb), (-W, H, zb), "#c4cde0")
    for r, y in ((13.5, .55), (9.4, .75), (5.2, .95)): R.hoop("lit", r, .5, (0, H - .25, -3), "#8e9cbd", .9, 72); R.hoop("glow", r - .95, .06, (0, H - .3, -3), "#9ad4ff", .06, 72); R.hoop("glow", r + .06, .06, (0, H - .3, -3), "#9ad4ff", .06, 72)
    for r in (13, 9, 4.8): R.lamp("disk", (0, H - .7, -3), (0, H + 1, -3), 26 * r, "#8cc4ff", r * 1.7)
    for i in range(22): a = i / 22 * 2 * pi; x, z = sin(a) * 11.4, -3 + cos(a) * 11.4; R.disc_down(x, H - .02, z, .13, "#fff4e0"); R.lamp("spot", (x, H - .1, z), (x, 0, z), 90, "#ffeed6", .2, 70, .9)
    R.quad("lit", (-W, 0, zf + .02), (W, 0, zf + .02), (W, H, zf + .02), (-W, H, zf + .02), "#123a8c")
    c = (0, 10.4, -17.6) # the round crown of light over the stage
    for r, y, h in ((5.3, 0, .62), (4.5, -.62, .4), (3.6, -1.05, .3)): R.hoop("lit", r, h, (0, c[1] + y, c[2]), "#e8eef8", .1, 72, inner="#7fb8ff"); [R.hoop("tint", r + .03, .05, (0, c[1] + y + e * h / 2, c[2]), "#ffffff", .05, 72) for e in (-1, 1)]
    for i in range(36): a = i / 36 * 2 * pi; R.box("glow" if i % 3 == 0 else "fine", (.09, .5, .05), (sin(a) * 5.36, c[1], c[2] + cos(a) * 5.36), "#7cc4ff" if i % 3 == 0 else "#2f6fd6", (0, a, 0))
    for i in range(12): a = i / 12 * 2 * pi; R.bar("fine", (sin(a) * 5.1, c[1] + .3, c[2] + cos(a) * 5.1), (sin(a) * 1.2, H, c[2] + cos(a) * 1.2), .035, None, "#c9d2e2")
    R.lamp("disk", (0, 9.5, -17.6), (0, 0, -17.6), 520, "#cfe6ff", 7)
    for q in (-1, 1):
        for i in range(5): x = q * (11 + i * 1.2); R.box("lit", (1., 9.8 - i, .24), (x, DECK + 4.9 - i * .5, -23.4 + i * .4), ("#1f62cc", "#0f2f78")[i % 2]); R.tube("glow", [(x + .32 * sin(t * 2 + i), DECK + .4 + t * (9 - i) / 6.3, -23.25 + i * .4) for t in np.linspace(0, 6.3, 30)], .025, "#8fdcff", 4)
        R.box("lit", (.36, 8.6, .4), (q * 2.05, DECK + 4.3, -21.2), "#e6edf8"); [R.box("tint", (.04, 8.6, .04), (q * 2.05 + e * .18, DECK + 4.3, -20.98), "#ffffff") for e in (-1, 1)]
    screens(R, "#1f62cc", 2.6); blinders(R); desk(R, "#0e2c70"); plinths(R, "#f1dcae"); pools(R, 200, "#fff2e0", 11.4); [R.lamp("spot", (x, 10.4, -11), (x * .8, 1.4, -18.5), 460, "#f2f7ff", .3, 44) for x in (-7, 0, 7)]
def arena(R, floor_wash, W=15., zb=11.4):
    [R.lamp("area", (x, 13, z), (x * .9, 0, z), 420, c, 2.4) for x, z, c in floor_wash]
def dubai(R):
    W = 15.; ground(R, W, -24.4, 11.4, [(13.7, 0, .4)], 13.5, "#ff5a6e", "#3a0a16", "#0c0d11"); deck(R, "#2a0914", "square", "#ffd9dc", W=15, front="#5a0d1e"); red, deep = "#c01a34", "#4a0a18"
    R.quad("lit", (-30, 0, -24.38), (30, 0, -24.38), (30, 15, -24.38), (-30, 15, -24.38), "#5a0f20")
    for q in (-1, 1): # big angled red beams fanning out from the stage
        for i in range(6): a, b, c = (q * (2.6 + i * 2.5), 8.6 + i * .12, -22.6 + i * .5), (q * (5.4 + i * 3.6), 14.6 - i * .5, -17.6 + i * .8), (q * (6.6 + i * 3.5), 13.2 - i * .5, -10.5 + i * .5); R.bar("lit", a, b, 1.05, .4, red if i % 2 == 0 else deep); R.bar("lit", b, c, 1.05, .4, red if i % 2 == 0 else deep, (0, 1, 0)); R.bar("tint", (a[0], a[1] - .1, a[2] + .3), (b[0], b[1] - .1, b[2] + .3), .09, None, "#ffffff"); R.bar("tint", (b[0], b[1] - .25, b[2]), (c[0], c[1] - .25, c[2]), .09, None, "#ffffff")
        for i in range(4): R.poly("lit", [(0, 0), (1.5, 0), (2.7, 7.4 - i * .7), (1.2, 7.4 - i * .7)] if q > 0 else [(0, 0), (-1.2, 7.4 - i * .7), (-2.7, 7.4 - i * .7), (-1.5, 0)], .3, (q * (10.4 + i * 1.75), DECK if i < 2 else 0, -23.4 + i * .7), (red, deep)[i % 2]); R.bar("glow", (q * (10.4 + i * 1.75), DECK, -23.05 + i * .7), (q * (11.6 + i * 1.75), DECK + 7.4 - i * .7, -23.05 + i * .7), .06, None, "#ff8a94")
        for i in range(9): R.tube("glow" if i % 3 == 0 else "fine", [(q * (2.4 + t * 1.95), 9.3 + .9 * sin(t * 1.35 + i * .16) + i * .1, -21.75 + .02 * i) for t in np.linspace(0, 5.2, 44)], .022, "#ffc46b" if i % 3 == 0 else "#d88a4a", 4)
    screens(R, "#b01b3c", 2.4); blinders(R); desk(R, "#4a0a18", "#e23a52"); plinths(R, "#ffc46b"); rig(R, 1.2, (-13.5, -6.5, .5), 14.6, 11.4)
    pools(R, 300, "#ffe9d4", 11.2); arena(R, [(-9, -4, "#ff3f6a"), (9, -4, "#ff3f6a"), (0, 6, "#a23cff"), (0, -12, "#ff6a5a")]); [R.lamp("spot", (x, 11, -11), (x * .8, 1.4, -18.5), 520, "#fff0e6", .3, 44) for x in (-7, 0, 7)]; [R.lamp("spot", (q * 8, .6, -12.5), (q * 12, 14, -19), 700, "#ff4a5a", .4, 80) for q in (-1, 1)]
def arch(w, h, n=14):
    r = h * .62; a = [(-w, 0.), (-w * .97, h - r)]; B = lambda p, c, q: [((1 - t) ** 2 * p[0] + 2 * t * (1 - t) * c[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * c[1] + t * t * q[1]) for t in np.linspace(0, 1, n)[1:]]; a += B(a[-1], (-w * .95, h), (-w + r * 1.2, h)); return a + [(-x, y) for x, y in reversed(a)]
def jeddah(R):
    W = 15.; ground(R, W, -24.4, 11.4, [(13.7, 0, .45)], 13.5, "#ffe9a8", "#07211f", "#0b0c0f"); deck(R, "#0a2a28", "round", "#ffeec0", W=15, front="#07201e"); gold = "#f0dc84"
    R.quad("lit", (-30, 0, -24.38), (30, 0, -24.38), (30, 15, -24.38), (-30, 15, -24.38), "#061a19")
    for (w, h, w2, h2, z, d) in ((24, 14.7, 21.4, 12.9, -16.6, .9), (19.6, 12.3, 17.2, 10.5, -18.8, .8)):
        a, b = arch(w, h), arch(w2, h2); R.poly("lit", a + list(reversed(b)), d, (0, DECK * .3, z), "#0d3330")
        for L in (a, b): R.tube("tint", [(x, y + DECK * .3, z + d + .03) for x, y in L], .045, "#ffffff", 5)
        m = [((p[0] + q_[0]) / 2, (p[1] + q_[1]) / 2) for p, q_ in zip(a, b)]; R.tube("fine", [(x, y + .3, z + d + .02) for x, y in m], .02, gold, 4)
        D = np.cumsum([0] + [math.dist(m[i], m[i + 1]) for i in range(len(m) - 1)])
        for t in np.arange(.6, D[-1] - .4, 1.15): i = min(np.searchsorted(D, t) - 1, len(m) - 2); k = (t - D[i]) / max(D[i + 1] - D[i], 1e-6); R.box("glow", (.24, .24, .08), (m[i][0] + (m[i + 1][0] - m[i][0]) * k, m[i][1] + (m[i + 1][1] - m[i][1]) * k + .3, z + d + .04), "#ffdf9a")
    for i in range(3): R.disc("tint", .82 + i * .16, .86 + i * .16, (0, 11.7, -17.95), "#ffffff", .05, 48)
    for i in range(16): a = i / 16 * 2 * pi; R.bar("glow", (cos(a) * .7, 11.7 + sin(a) * .7, -17.9), (cos(a) * .4, 11.7 + sin(a) * .4, -17.9), .05, None, gold)
    for q in (-1, 1): # the stepped lit shelves either side of the stage
        for i, (y, w, dx) in enumerate(((6.9, 3.2, 0), (5.1, 2.4, .5), (3.3, 2.9, .1))): x = q * (18.6 + dx); R.box("lit", (w, 1.1, .5), (x, y, -15.4 + i * .3), "#0d3330", (0, -q * .4, 0)); [R.box("tint", (w, .05, .05), (x + q * 0, y + e * .57, -15.1 + i * .3), "#ffffff", (0, -q * .4, 0)) for e in (-1, 1)]
    screens(R, "#0f6a60", 2.2); blinders(R); desk(R, "#0c3a36"); plinths(R, "#ffdf8a"); rig(R, 2.6, (-13.5, -6.5, .5), 14.6, 11.4)
    pools(R, 360, "#fff4dc", 11.2); arena(R, [(-9, -3, "#5affc8"), (9, -3, "#5affc8"), (0, 5, "#54d6ff"), (0, -12, "#ffe08a")]); [R.lamp("spot", (x, 11, -11), (x * .8, 1.4, -18.5), 440, "#fff6e0", .3, 44) for x in (-7, 0, 7)]; [R.lamp("spot", (q * 9, .6, -13), (q * 13, 13, -17.5), 500, "#ffe08a", .4, 80) for q in (-1, 1)]
def abudhabi(R):
    W = 15.; ground(R, W, -24.4, 11.4, [(13.7, 0, .5)], 13.5, "#ffffff", "#1c1746", "#0c0d12"); deck(R, "#17123c", "chevron", "#ffffff", W=15, front="#0f0c2a"); navy = "#16133f"
    R.quad("lit", (-30, 0, -24.38), (30, 0, -24.38), (30, 15, -24.38), (-30, 15, -24.38), "#0d0b26"); tilt, half = .32, 7.6
    for q in (-1, 1): # the gabled roof
        M = rotm((0, 0, -q * tilt)); o = Vector((q * half * cos(tilt), 12.4 - half * sin(tilt), -15)); T = lambda x, y, z: tuple(M @ Vector((x, y, z)) + o)
        R.box("lit", (half * 2, 1.5, .34), T(0, 0, 0), "#0c0b1e", (0, 0, -q * tilt)); R.box("lit", (half * 2, .14, 8.4), T(0, .55, -4.2), "#15122f", (0, 0, -q * tilt)); [R.box("tint", (half * 2, .07, .07), T(0, e * .76, .18), "#ffffff", (0, 0, -q * tilt)) for e in (-1, 1)]
        for i in range(6): R.box("fine", (.1, .34, 8.2), T((i - 2.5) * 2.5, .34, -4.2), "#23214a", (0, 0, -q * tilt))
        for i in range(4): R.box("tint", (half * 1.5 - i * 1.7, .06, .06), T(-q * (.7 + i * .35), -1.15 - i * .4, -.4 - i * 1.), "#ffffff", (0, 0, -q * tilt)); R.box("fine", (half * 1.5 - i * 1.7, .12, .1), T(-q * (.7 + i * .35), -1.07 - i * .4, -.46 - i * 1.), "#0b0b18", (0, 0, -q * tilt))
        for i in range(4): x, h = 11.1 + i * .42 + (6.1 if i > 1 else 0), 8.8 - i * .45; [R.bar("tint", a, b, .06, None, "#ffffff") for a, b in (((q * (x + 0), .3, -19 + i * .2), (q * (x + 0), h, -19 + i * .2)), ((q * x, h, -19 + i * .2), (q * (x + (1.4 if i < 2 else -1.6)), h, -19 + i * .2)))] if i > 1 else None
        R.box("lit", (6.6, 8.6, .4), (q * 13.9, 4.5, -20.9), navy, (0, -q * .36, 0)); R.box("lit", (8.6, 1.2, .5), (q * 6.25, 9.05, -22.2), navy)
        for i in range(5): R.disc("fine", .32 + i * .16, .35 + i * .16, (q * 10.55, 8.8, -21.6), "#8f86ff", .04, 28)
    screens(R, "#3c35b4", 2.4); blinders(R); desk(R, "#2c3a34"); plinths(R, "#ffb35c"); rig(R, 2.6, (-13.5, -6.5, .5), 14.6, 11.4)
    pools(R, 320, "#fff0e0", 11.2); arena(R, [(-9, -4, "#7a5cff"), (9, -4, "#7a5cff"), (0, 5, "#9a6cff"), (0, -12, "#8a7cff")]); [R.lamp("spot", (x, 11, -11), (x * .8, 1.4, -18.5), 560, "#ffffff", .3, 44) for x in (-7, 0, 7)]; [R.lamp("spot", (x, 12.4, -15.4), (x * 1.3, 0, -8), 260, "#eef0ff", .3, 50) for x in (-4, -1.4, 1.4, 4)]
def disc_down(s, x, y, z, r, col, n=14): s.add("glow", [(x + cos(k / n * 2 * pi) * r, y, z + sin(k / n * 2 * pi) * r) for k in range(n)], [tuple(range(n))], col)
Room.disc_down = disc_down
BUILD = {2021: chola, 2022: garden, 2023: kochi, 2024: dubai, 2025: jeddah, 2026: abudhabi, 2027: goa}

# ---------- into Blender ----------
B3 = lambda p: (p[0], -p[2], p[1])
def mat_(name, col=None, emit=0.):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new("ShaderNodeOutputMaterial"); a = t.nodes.new("ShaderNodeVertexColor"); a.layer_name = "Col"
    if emit: e = t.nodes.new("ShaderNodeEmission"); e.inputs[1].default_value = emit; t.links.new(a.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0])
    else: d = t.nodes.new("ShaderNodeBsdfDiffuse"); t.links.new(a.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], o.inputs[0])
    n = t.nodes.new("ShaderNodeTexImage"); n.name = "to"; t.nodes.active = n; n.select = True; return m
def obj_(name, G, mat, c):
    m = bpy.data.meshes.new(name); m.from_pydata([B3(p) for p in G[0]], [], G[1]); a = m.color_attributes.new("Col", "FLOAT_COLOR", "CORNER"); L = np.concatenate([np.tile([*col, 1.], (len(f), 1)) for f, col in zip(G[1], G[2])]).astype(F); a.data.foreach_set("color", L.ravel()); o = bpy.data.objects.new(name, m); c.objects.link(o); m.materials.append(mat); m.update(); return o
def build(season, carpet):
    R = Room(season); BUILD[season](R); c = coll("COL_Room_%d" % season); O = {}
    for g, G in R.g.items():
        if g == "floor": G = (G[0], G[1], [hexl(carpet)] * len(G[1]))
        O[g] = obj_("SM_%s" % g, G, mat_("MAT_" + g, emit={"glow": 5., "tint": 4., "blind": 6.}.get(g, 0.)), c)
        if g in ("lit", "wood", "fine"): bm = bmesh.new(); bm.from_mesh(O[g].data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(O[g].data); bm.free()
    for w, h, x, y, z, ry, led, k in R.screens: q = Room(0); q.box("s", (w, h, .02), (x, y, z), led, (0, ry, 0)); O.setdefault("scr", []).append(obj_("scr", q.g["s"], mat_("MAT_scr", emit=k), c))
    for i, (kind, p, to, w, col, size, ang, blend) in enumerate(R.lamps):
        kd = {"spot": "SPOT", "point": "POINT"}.get(kind, "AREA"); l = bpy.data.lights.new("LGT_%s_%d" % (kind, i), kd); l.energy = w; l.color = hexl(col)
        if kd == "SPOT": l.spot_size = math.radians(ang); l.spot_blend = blend; l.shadow_soft_size = size
        elif kd == "POINT": l.shadow_soft_size = size
        else:
            l.shape = {"strip": "RECTANGLE", "strip_y": "RECTANGLE", "disk": "DISK"}.get(kind, "SQUARE"); l.size = size
            if kind == "strip": l.size = .3; l.size_y = size
            if kind == "strip_y": l.size = .3; l.size_y = size
        o = bpy.data.objects.new(l.name, l); c.objects.link(o); o.location = B3(p)
        if to: d = Vector(B3(to)) - Vector(B3(p)); o.rotation_euler = d.to_track_quat("-Z", "Z" if kind == "strip_y" else "Y").to_euler()
    # stand-ins for tables, chairs and people, so the carpet gets their soft shadows
    st = PLAN[season][0]; sx = 1.25 if st == "goa" else 1.; q = Room(0)
    for x, y, z, ry in spots(season):
        ca, sa = cos(ry), sin(ry); T = lambda a, b: (x + a * ca + b * sa, z - a * sa + b * ca)
        if st == "ring":
            for i in range(14): a0, a1 = (-1.4 + 2.8 * i / 14), (-1.4 + 2.8 * (i + 1) / 14); m = (a0 + a1) / 2; p = T(sin(m) * 1.73, cos(m) * 1.73); q.box("s", (2.1 * 2.8 / 14 + .03, .76, .74), (p[0], y + .43, p[1]), "#777777", (0, ry + m, 0))
            S = [(sin(a) * .95, cos(a) * .95, a) for a in np.radians((-62, -31, 0, 31, 62))]
        else: n = 28; q.add("s", [(*[T(sin(k / n * 2 * pi) * .92 * sx, cos(k / n * 2 * pi) * .92)][0][:1], yy, T(sin(k / n * 2 * pi) * .92 * sx, cos(k / n * 2 * pi) * .92)[1]) for yy in (y + .05, y + .76) for k in range(n)], [(k, (k + 1) % n, (k + 1) % n + n, k + n) for k in range(n)] + [tuple(range(n, 2 * n))], "#777777"); S = [(sin(a) * (.95 * sx + .36), -cos(a) * 1.31, -a * .8) for a in np.radians((-80, -40, 0, 40, 80))]
        for a, b, t in S: p = T(a, b); q.box("s", (.42, .46, .42), (p[0], y + .29, p[1]), "#666666", (0, ry + t, 0)); q.box("s", (.44, .62, .24), (p[0], y + .82, p[1]), "#555555", (0, ry + t, 0))
    q.box("s", (1.5, 1.15, .6), (0, DECK + .58, FRONT - 1.4), "#444444"); obj_("standins", q.g["s"], mat_("MAT_stand"), c); O["floor"].data.uv_layers.new(name="LM"); W, zf, zb = R.bounds; u = O["floor"].data.uv_layers[0].uv
    for l in O["floor"].data.loops: p = O["floor"].data.vertices[l.vertex_index].co; u[l.index].vector = ((p.x + W) / (2 * W), 1 - (-p.y - zf) / (zb - zf))
    return R, O
def denoise(a):
    """Intel's denoiser through the compositor."""
    h, w = a.shape[:2]; im = K.image("noisy", (w, h)); im.colorspace_settings.name = "Linear Rec.709"; buf = np.ones((h, w, 4), F); buf[..., :3] = a[::-1]; im.pixels.foreach_set(buf.ravel()); im.update(); s = bpy.data.scenes.new("dn"); g = bpy.data.node_groups.new("dn", "CompositorNodeTree"); s.compositing_node_group = g; g.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    i, d, o = g.nodes.new("CompositorNodeImage"), g.nodes.new("CompositorNodeDenoise"), g.nodes.new("NodeGroupOutput"); i.image = im; g.links.new(i.outputs[0], d.inputs[0]); g.links.new(d.outputs[0], o.inputs[0]); s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100; s.render.engine = "CYCLES"; s.cycles.samples = 1; s.view_settings.view_transform = "Raw"; cam = bpy.data.objects.new("dncam", bpy.data.cameras.new("dncam")); s.collection.objects.link(cam); s.camera = cam; p = K.TMP + "/dn_%d_%s.exr" % (os.getpid(), s.name); s.render.image_settings.file_format = "OPEN_EXR"; s.render.filepath = p; bpy.ops.render.render(write_still=True, scene=s.name); r = bpy.data.images.load(p, check_existing=False); r.colorspace_settings.name = "Non-Color"; out = np.empty(w * h * r.channels, F); r.pixels.foreach_get(out); return out.reshape(h, w, r.channels)[::-1, :, :3].copy()
def bakelight(objs, name, res, samples):
    s = bpy.context.scene; im = K.image(name, (res, res)); im.colorspace_settings.name = "Linear Rec.709"
    for o in objs: n = o.data.materials[0].node_tree.nodes["to"]; n.image = im
    s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.samples = samples; s.cycles.max_bounces = 5; s.cycles.sample_clamp_indirect = 4; s.cycles.use_adaptive_sampling = False; b = s.render.bake; b.target = "IMAGE_TEXTURES"; b.use_selected_to_active = False; b.margin = 4; b.margin_type = "EXTEND"; b.use_clear = True; b.use_pass_direct = True; b.use_pass_indirect = True; b.use_pass_color = False
    for i, o in enumerate(objs): b.use_clear = i == 0; K.only(o); bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=i == 0, margin=4)
    return K.pixels(im).copy()
def finish(season, carpet, res=1024, samples=96):
    t = time.time(); scene(); w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); R, O = build(season, carpet); print("built", season, {k: len(o.data.polygons) for k, o in O.items() if k != "scr"}, round(time.time() - t, 1), flush=True)
    two = [O[k] for k in ("lit", "wood") if k in O]; [o.data.uv_layers.new(name="LM") for o in two]; K.only(*two); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.0015, area_weight=.2, scale_to_bounds=False); bpy.ops.object.mode_set(mode="OBJECT")
    A = np.concatenate([np.array([u.vector[:] for u in o.data.uv_layers[0].uv]) for o in two]); print("uv", A.min(0), A.max(0), round(time.time() - t, 1), flush=True)
    LF = denoise(bakelight([O["floor"]], "lm_floor", res, samples)); print("floor light", round(time.time() - t, 1), flush=True); raw = bakelight(two, "lm_lit", res, samples); LW = denoise(raw); LW = np.where(raw.sum(-1, keepdims=True) > 0, LW, raw); print("wall light", round(time.time() - t, 1), flush=True)
    f = O["fine"]; a = f.data.color_attributes.new("AO", "FLOAT_COLOR", "CORNER"); f.data.color_attributes.active_color = a; s = bpy.context.scene; s.render.bake.target = "VERTEX_COLORS"; s.cycles.samples = 48; K.only(f); s.render.bake.use_pass_color = True; bpy.ops.object.bake(type="DIFFUSE", target="VERTEX_COLORS", pass_filter={"DIRECT", "INDIRECT", "COLOR"}); s.render.bake.target = "IMAGE_TEXTURES"
    n = len(a.data); c = np.empty(n * 4, F); f.data.color_attributes["AO"].data.foreach_get("color", c); c = c.reshape(-1, 4); mf = float(np.percentile(c[:, :3], 99.7)); c[:, :3] = np.sqrt(np.clip(c[:, :3] / mf, 0, 1)); q = f.data.color_attributes["Col"]; q.data.foreach_set("color", c.ravel()); f.data.color_attributes.remove(f.data.color_attributes["AO"])
    ex = {"fine": mf}
    for tag, L in (("floor", LF), ("walls", LW)):
        m = float(np.percentile(L, 99.6)); ex[tag] = m; p = f"{K.TMP}/{season}_{tag}.png"; K.png(p, K.srgb(L / m)); subprocess.run(["/opt/homebrew/bin/cwebp", "-quiet", "-q", "82", "-m", "6", p, "-o", f"{PUB}/hall-{season}-{tag}.webp"], check=True); print(tag, "max", round(m, 2), "mean", L.mean((0, 1)).round(3), os.path.getsize(f"{PUB}/hall-{season}-{tag}.webp") // 1024, "KB")
    K.glb(f"{PUB}/hall-{season}.glb", [o for k, o in O.items() if k != "scr"], ex, True); bpy.ops.wm.save_as_mainfile(filepath=f"{K.TMP}/hall-{season}.blend", compress=True); print("HALL", season, round(time.time() - t, 1), flush=True)
CARPET = {2021: "#3a4080", 2022: "#46348a", 2023: "#1d4796", 2024: "#4a1a3c", 2025: "#12403c", 2026: "#43327e", 2027: "#1f3a58"}
if __name__ == "__main__" and "--" in sys.argv:
    a = sys.argv[sys.argv.index("--") + 1:]; res, smp = (int(x) for x in a[1].split("x")) if len(a) > 1 else (1024, 96); finish(int(a[0]), CARPET[int(a[0])], res, smp)
