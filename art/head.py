"""Heads. One recipe, many people: change the numbers and you get someone else. Nobody real is modelled."""
from sdf import *
BASE = dict(w=1., jaw=1., chin=1., nose=1., nosew=1., brow=1., lips=1., cheek=1., age=.3, eye=.86, long=1., fem=0., seed=1, neck=1., ear=1.)
EYE = (3.15, .75, 7.15); ER = 1.24

def head(P0, k):
    k = {**BASE, **k}; P = P0.copy(); P[:, 0] /= k["w"]; P[:, 1] = np.where(P[:, 1] < 0, P[:, 1] / k["long"], P[:, 1]); fem = k["fem"]
    # nobody is perfectly even
    P = P + np.stack([noise(P, .09, k["seed"]) * .16, noise(P, .1, k["seed"] + 7) * .14, noise(P, .1, k["seed"] + 13) * .14], -1)
    M = mir(P)
    d = ell(P, (0, 4.1, -1.7), (7.35, 7.5, 9.35)); d = smin(d, ell(P, (0, 4.6, 3.2), (6.2, 5.6, 5.3)), 2.6)                      # skull, forehead
    d = smin(d, ell(P, (0, -1.6, 2.4), (6.15, 6.6, 6.5)), 2.2)                                                                    # middle of the face
    jw = (5.1 - .55 * fem) * k["jaw"]
    d = smin(d, cap(M, (jw, -4.6, -.6), (2.0, -8.7 - .25 * k["chin"], 5.5), 1.55, 1.5), 2.2); d = smin(d, cap(M, (jw + .25, -1.2, -1.5), (jw, -4.8, -.7), 1.4, 1.5), 2.2)  # jaw line
    d = smin(d, ell(P, (0, -8.75, 6.35), (1.75 + .25 * k["jaw"], 1.5 * k["chin"], 1.7)), 2.0)                                       # chin
    d = smin(d, ell(P, (0, -5.7, 5.1), (3.9, 3.3, 3.95)), 1.8); d = smin(d, ell(M, (3.5, -4.1, 4.2), (2.7, 3.1, 3.2)), 2.0)                                                                     # muzzle, under the lips
    d = smin(d, ell(M, (4.35, -1.2, 5.1), (2.1, 1.6, 2.0), rot(0, 25, -20)), 2.6 * k["cheek"])                                    # cheekbone
    d = smax(d, -ell(M, (7.0, -5.0, 6.4), (1.5, 2.6, 1.8), rot(0, 30, 0)), 3.4 + .1 * k["cheek"])                                                    # hollow under it
    d = smax(d, -ell(M, (7.6, 3.3, 5.2), (1.3, 2.6, 2.6)), 2.4)                                                                   # temple
    br = .42 * k["brow"] * (1 - .55 * fem)
    d = smin(d, chain(M, [(.9, 2.05, 8.15), (2.9, 2.75, 7.95), (5.0, 2.35, 6.2)], [.55 + br, .58 + br, .5 + br * .6]), 1.3)          # brow ridge
    d = smax(d, -ell(M, (3.2, .75, 9.1), (2.35, 1.35, 1.75), rot(0, 18, 0)), 1.35)                                                 # eye socket
    # nose
    n = k["nose"]; w = k["nosew"]
    d = smin(d, chain(P, [(0, 1.9, 7.75), (0, .1, 8.75 + .15 * n), (0, -2.35, 9.65 + .45 * n)], [.62, .66 * (.9 + .1 * w), .78]), .95)
    d = smin(d, ell(P, (0, -2.75, 9.75 + .45 * n), (.95 * w, .82, .88)), .7); d = smin(d, ell(M, (1.32 * w, -3.05, 8.75), (.72 * w, .7, .95), rot(0, 18, 0)), .5)
    d = smax(d, -ell(M, (.62 * w, -3.75, 9.25), (.36 * w, .5, .56), rot(0, 20, 0)), .32); d = smin(d, cap(P, (0, -3.35, 9.5), (0, -3.75, 8.65), .32, .4), .35)
    # smile lines, philtrum
    d = smax(d, -chain(M, [(1.95 * w, -3.1, 8.75), (2.75, -4.6, 8.35), (3.05, -6.2, 7.55)], [.12, .1 + .16 * k["age"], .08]), .75)
    d = smax(d, -cap(P, (0, -4.2, 9.35), (0, -4.95, 9.3), .13, .2), .4)
    # mouth
    L = k["lips"]
    up = chain(M, [(0, -5.26, 8.86), (.62, -5.1, 8.85), (1.6, -5.38, 8.34), (2.5, -5.78, 7.42)], [.27 * L, .33 * L, .28 * L, .1], .3); lo = chain(M, [(0, -6.22, 8.62), (1.1, -6.14, 8.38), (2.35, -5.84, 7.45)], [.5 * L, .42 * L, .1], .35)
    d = smin(d, up, .5); d = smin(d, lo, .5); d = smax(d, -chain(M, [(0, -5.68, 9.22), (1.2, -5.63, 8.82), (2.65, -5.84, 7.6)], [.1, .085, .1], .2), .26)
    d = smax(d, -ell(P, (0, -7.25, 8.75), (1.7, .42, .55)), .8)                                                                   # dip above the chin
    # eyelids: a shell round the eyeball with an almond cut out of it
    E = v(*EYE); q = M - E; r = np.linalg.norm(q, axis=-1); shell = np.abs(r - (ER + .15)) - .17
    s = q[:, 0]; op = k["eye"]; hi = .5 * op * np.clip(1 - ((s - .08) / 1.52) ** 2, 0, 1) ** .62 + .02 * s; lw = -.4 * op * np.clip(1 - ((s + .02) / 1.5) ** 2, 0, 1) ** .7 + .06 * s
    slit = np.maximum(np.maximum(q[:, 1] - hi, lw - q[:, 1]), np.maximum(-q[:, 2] + .15, np.abs(s) - 1.5)); lid = smax(shell, -slit, .1)
    d = np.where(r < ER + .8, smax(d, -(r - (ER + .05)), .12), d); d = smin(d, lid, .4)
    d = smax(d, -np.where(r < 3, chain(M, [(1.95, 1.5, 8.3), (3.2, 1.98, 8.55), (4.6, 1.5, 7.55)], [.03, .05, .03]), 9), .24)          # upper lid crease
    if k["age"] > .3: d = smax(d, -chain(M, [(2.0, -.55, 8.4), (3.2, -.95, 8.35), (4.4, -.55, 7.5)], [.02, .05, .02]), .3 * k["age"] + .1)
    # ear
    R = rot(0, -24, 6); eo = (7.35, -.1, -1.1); e = k["ear"]; q = (M - v(*eo)) @ R / e
    ear = ell(q, (0, 0, 0), (.62, 3.15, 1.95)); ear = smax(ear, -ell(q, (.75, .1, .15), (.55, 2.55, 1.4)), .28); ear = smin(ear, chain(q, [(.25, -.9, 1.0), (.42, 1.1, .1), (.3, 1.9, -.2)], [.16, .2, .15], .2), .3)
    ear = smax(ear, -ell(q, (.4, -.45, .75), (.75, .8, .6)), .3); ear = smin(ear, ell(q, (.18, -.35, 1.55), (.32, .55, .32)), .3); ear = smin(ear, ell(q, (.1, -2.7, .55), (.42, .7, .7)), .5)
    d = np.where(M[:, 0] > 4.5, smin(d, ear * e, .5), d)
    # neck
    nk = (4.75 - .95 * fem) * k["neck"]; d = smin(d, cap(P, (0, -6., -2.6), (0, -19, -3.4), nk, nk + .75), 1.6); d = smin(d, cap(M, (6.1, -4.2, -2.6), (1.5, -16.5, 1.5), 1.0, 1.15), 2.2)
    if fem < .5: d = smin(d, ell(P, (0, -12.2, 1.75), (.95, 1.25, .95)), 1.1)
    if k.get("beard", 0): bd = step(0, 1.1, beard(P, k)); d = d - k["beard"] * bd * (.75 + .35 * noise(P * v(1.6, .45, 1.6), 1.7, 44) + .2 * noise(P * v(3, .8, 3), 1.7, 45))
    return (d + noise(P0, 2.4, 3) * .012 * k["age"]) * .92
BOX = ((-10, -15, -13), (10, 14, 12.4)); HBOX = ((-12, -24, -16.5), (12, 16.5, 12.5))

# ---------- skin, brows, lips, stubble ----------
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hairline(P, k):
    """Above 0 where hair grows on the scalp (cm from the edge). recede moves it back."""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; rec = k.get("recede", 0); n = fbm(P, .9, 3, 5) * .35
    front = 6.9 + rec * 1.6 + rec * 1.4 * step(1, 4, x) * (1 - step(4, 7, x)) - .10 * x * x * (1 - step(5, 7, x))
    side = np.interp(z, [-12, -8, -5.5, -3.8, -2.6, -.4, 1.5, 2.1, 2.9, 4.6, 7], [-7.6, -7.2, -6.2, -4.4, -2.4, -2.2, -1.9 + rec, 1.2, 3.4 + rec * .6, 5.6 + rec, 6.9 + rec])   # temple, sideburn, behind the ear, nape
    a = step(3.4, 6.2, z) * (1 - step(4.6, 6.6, x)); edge = front * a + side * (1 - a); return y - edge + n
def earfree(M): return step(-.1, .55, ell(M, (7.6, -.35, -1.0), (2.4, 3.5, 2.2)))
def skin(P, k):
    """Albedo relative to the skin tone (rgb), and how much the skin tone tints it (a)."""
    k = {**BASE, **k}; M = mir(P); x, y, z = M[:, 0], P[:, 1], P[:, 2]; c = np.ones((len(P), 4), F); g = lambda a, r: np.exp(-np.sum((M - v(*a)) ** 2, -1) / (r * r))
    n = fbm(P, 1.1, 4, 21)[:, None]; c[:, :3] *= 1 + n * v(.05, .06, .06); n2 = fbm(P, .35, 2, 31)[:, None]; c[:, :3] *= 1 + n2 * v(.05, .07, .08)
    red = .5 * g((0, -2.8, 10), 1.7) + .35 * g((4.4, -2., 6), 2.6) + .5 * (x > 6.6) * step(-4, -1, y) + .25 * g((0, -9, 8), 1.6); c[:, :3] *= 1 + red[:, None] * v(.1, -.12, -.14)
    dark = .32 * g((3.1, -.6, 8), 1.35) + .2 * g((1.6, .9, 8), .9) + .28 * g((.65, -3.8, 9.4), .5); c[:, :3] *= 1 - dark[:, None] * v(.8, 1., .95)
    lid = np.exp(-((np.linalg.norm(M - v(*EYE), axis=-1) - ER) / .32) ** 2) * (z > 6.2); c[:, :3] *= 1 - .22 * lid[:, None]
    # lips
    L = k["lips"]; dl = np.minimum(chain(M, [(0, -5.3, 8.86), (.62, -5.16, 8.85), (1.6, -5.4, 8.34), (2.45, -5.78, 7.5)], [.3 * L, .32 * L, .28 * L, .08], .3), chain(M, [(0, -6.2, 8.62), (1.1, -6.12, 8.38), (2.3, -5.84, 7.5)], [.5 * L, .42 * L, .08], .3)); lp = (1 - step(-.02, .2, dl)) * (z > 6.8); lc = v(.86, .56, .56) if k["fem"] < .5 else v(.95, .45, .47); c[:, :3] = c[:, :3] * (1 - lp[:, None]) + lc * (1 + n * .12) * lp[:, None]
    mouth = np.exp(-(chain(M, [(0, -5.68, 9.0), (1.2, -5.63, 8.6), (2.65, -5.84, 7.5)], [.02] * 3) / .13) ** 2); c[:, :3] *= 1 - .62 * mouth[:, None]
    # brows: fine strokes that lean outwards
    fem = k["fem"]; dm = chain(M, [(.95, 2.2, 8.7), (2.2, 2.78, 8.75), (3.7, 3.0, 8.1), (5.3, 2.25, 6.6)], [.36 - .1 * fem, .42 - .16 * fem, .34 - .12 * fem, .1], .2) * 1.0; st = noise(np.stack([P[:, 0] * 5 + P[:, 1] * 4, P[:, 1] * 2, P[:, 2]], -1), 1.6, 9); b = (1 - step(-.12, .3, np.abs(np.minimum(dm, 9)) * (dm > 0) + (dm <= 0) * dm + st * .13)) * (z > 4.5) * (y > 1.2); b *= .97; c[:, :3] = c[:, :3] * (1 - b[:, None]) + v(.085, .062, .05) * b[:, None]; c[:, 3] = 1 - b * .6
    # scalp under the hair and the shadow of a shave
    h = step(-.5, .9, hairline(P, k)) * (0 if k.get("bald") else 1); h = h * earfree(M); c[:, :3] = c[:, :3] * (1 - .85 * h[:, None]) + v(.10, .085, .08) * .85 * h[:, None]; c[:, 3] = np.minimum(c[:, 3], 1 - .7 * h)
    bd = beard(P, k); s = k.get("stubble", .35) * step(-.5, 1.1, bd) * (.8 + .2 * noise(P, 5, 40)) * (1 - .45 * step(-9.5, -11.5, y) * (k.get("beard", 0) == 0)); full = min(1, k.get("beard", 0) * 2.2); c[:, :3] *= 1 - s[:, None] * v(.84, .78, .68) * (1 - full)
    if full: w = (step(-.35, .7, bd) * full)[:, None]; tone = v(*k.get("bcol", (.02, .014, .011))) * (1 + .7 * noise(P * v(2, .5, 2), 1.7, 44)[:, None]); c[:, :3] = c[:, :3] * (1 - w) + tone * w; c[:, 3] = np.minimum(c[:, 3], 1 - w[:, 0])
    return np.clip(c, .008, 1.35)
def beard(P, k):
    """Above 0 where a beard grows."""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; n = fbm(P, 1.1, 3, 15) * .3; line = -3.1 - .55 * np.clip(6.4 - x, 0, 6) * (1 - step(2.6, 4.2, x)) * 0 - 1.55 * (1 - step(3.0, 6.2, x)) + .0; cheek = line - y; cheek = np.where(x > 6.2, 1.5 - np.abs(y + 2.5) * .1, cheek)
    lips = chain(mir(P), [(0, -5.7, 8.8), (2.3, -5.8, 7.6)], [.8, .5], .3); tash = -4.15 - .02 * x - y + .15; cut = np.minimum(cheek, lips * 1.6 - .1); m = np.where(x < 2.9, np.minimum(tash, lips * 1.6 - .1), cut); neck = (y + 11.8 + .25 * np.clip(z, -3, 6)) * .8; back = (z + 2.0) * .7; return np.minimum(np.minimum(m, neck), back) + n

# ---------- hair ----------
HAIR = dict(sleek=dict(top=1.6, side=1.0, back=1.3, lift=.15, part=.4), short=dict(top=1.5, side=.5, back=.65, lift=.5), part=dict(top=2.3, side=.75, back=.9, lift=.9, part=2.4), crop=dict(top=.75, side=.35, back=.4, lift=0.), wave=dict(top=2.7, side=1.0, back=1.3, lift=.8, curl=.55))
def strands(P, h, s=0):
    """Fine grooves that follow the comb: front to back on top, downwards on the sides."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; up = step(5, 9, y); swirl = noise(P, .28, 60 + s) * 1.6; a = x + swirl; b = z + swirl
    topc = np.stack([a * 1.0 + (z * .25 if h.get("part") else 0), y * .3, z * .16], -1); sidec = np.stack([x * .2, y * .16, b * 1.0], -1); out = 0
    for f, w in ((1.1, .5), (2.6, .3), (5.5, .2)): out = out + w * (noise(topc, f, 61 + s) * up + noise(sidec, f, 71 + s) * (1 - up))
    return out
def hair(P, k, style):
    """The hair as a layer that grows out of the head."""
    h = HAIR[style]; x, y, z = P[:, 0], P[:, 1], P[:, 2]; hl = hairline(P, k); up = step(4.5, 9.2, y); back = step(-2, -7, z); T = h["side"] * (1 - up) + h["top"] * up; T = T * (1 - back) + (h["back"] * (1 - up) + h["top"] * .8 * up) * back
    T = T + h["lift"] * up * step(1, 6, z)
    if h.get("part"): p = x - h["part"]; T = T * (1 - .55 * np.exp(-(p / .35) ** 2) * up) + .35 * up * step(0, -5, p)
    if h.get("curl"): T = T + h["curl"] * fbm(P + noise(P, .5, 3)[:, None] * .8, .55, 2, 90) * (up + .5)
    fade = np.where(z > 3.5, 5. if style == "sleek" else 1.9, 4.5); T = T * (.12 + .88 * step(0, 1, hl / fade)); T = T * step(-.15, .25, hl) - .35 * (1 - step(-.15, .25, hl)); ef = earfree(mir(P)); T = T * ef - .4 * (1 - ef)
    return T + strands(P, h) * (.1 + .13 * np.clip(T, 0, 1.6))
LONG = dict(long=dict(a=((0, -9, -5.2), (8.7, 15.5, 5.6)), end=-22), bob=dict(a=((0, -4.5, -4.2), (8.6, 9.5, 6.0)), end=-12.5), bun=None)
def hairfield(P, k, style):
    d = head(P, k) - hair(P, k, style); f = k.get("fall"); x, y, z = P[:, 0], P[:, 1], P[:, 2]
    if f == "bun": return smin(d, ell(P, (0, 1.5, -12.3), (3.6, 3.4, 3.0)) - .25 * noise(P * v(1, .5, 1) + noise(P, .6, 2)[:, None], 1.6, 81), 1.2)
    if f:
        g = LONG[f]; Q = P + np.stack([noise(P * v(.2, 1, .2), .16, 82) * 1.5, 0 * y, noise(P * v(.2, 1, .2), .17, 83) * 1.2], -1); c = ell(Q, *g["a"]); c = smin(c, cap(mir(Q), (7.6, 1.5, -1.2), (7.9, g["end"] + 5, .4), 1.25, 1.7), 2.2)
        n = noise(Q * v(1, .07, 1), 1.0, 84) * .45 + noise(Q * v(1, .07, 1), 2.4, 85) * .22; c = smax(c - n, g["end"] + 1.2 * noise(P, .5, 86) - y, .8); c = smax(c, -(cap(P, (0, 0, 7.5), (0, -26, 6.5), 7.2, 8.6) * 1. if True else ell(P, (0, -3, 6.2), (6.9, 14, 7.6))), 1.); d = smin(d, c, 1.2)
    return d
