"""Seated bodies: a suit, a team polo and a woman's blazer, in the poses people hold at an auction table."""
from sdf import *
from head import step
TABLE = 76.
SH = (20.2, 102.3, -1.6)                                              # shoulder joint
def V(*a): return np.array(a, float)
# elbow, wrist, hand direction, back of the hand, curl; left is the person's left (positive x)
POSES = [
 dict(lean=.06, L=((27.5, 77.5, 13), (8.5, 80.2, 33), (-.93, -.1, .35), (.1, .8, .6), .55), R=((-27.5, 77.5, 13), (-8.8, 80.6, 33.5), (.9, -.05, .42), (-.1, .75, .65), .6)),      # hands together on the table
 dict(lean=.07, L=((28, 77.3, 14), (6, 79.8, 31.5), (-.9, -.08, .42), (0, .97, .22), .25), R=((-20.5, 79.5, 29), (-9.5, 101.5, 20.5), (.45, .82, -.32), (-.5, .15, .85), 1.0)),       # hand on chin
 dict(lean=-.07, L=((26.5, 77, 5), (-5, 84.5, 18), (-.97, .2, -.1), (.05, .35, .93), .25), R=((-26.5, 77.5, 5), (6, 88, 20.5), (.97, .12, -.2), (0, .4, .92), .25)),                    # arms folded, leaning back
 dict(lean=.06, L=((28, 77.5, 13), (7.5, 79.9, 33), (-.75, -.08, .65), (0, .97, .2), .2), R=None),                                                                                   # right arm free for the paddle
 dict(lean=.08, L=((27, 78.2, 13), (10.5, 80.6, 35), (-.3, -.12, .94), (.15, .97, .12), .42), R=((-27, 78.2, 13), (-10.5, 80.6, 35), (.3, -.12, .94), (-.15, .97, .12), .42)),        # typing
]
POSES.append(dict(lean=.015, L=None, R=None, stand=1))              # 5: standing, arms made separately
HEADZ = [.02 + p["lean"] * .77 for p in POSES]                        # where the neck ends up, in metres

def hand(P, W, D, N, curl, side, r=1.):
    """side: 1 left, -1 right. Thumb on the inside."""
    D = V(*D); D /= np.linalg.norm(D); N = V(*N); N -= D * (N @ D); N /= np.linalg.norm(N); X = np.cross(N, D) * -side; R = np.stack([X, N, D], 1).astype(F); q = (P - v(*W)) @ R / r
    d = smin(box(q, (0, 0, 5.2), (3.9, 1.35, 4.3), 1.3), cap(q, (0, 0, -1), (0, 0, 2.5), 2.45, 2.7), 1.6)
    for i, (x, L) in enumerate(((3.0, 7.0), (1.05, 7.9), (-.95, 7.3), (-2.85, 5.8))):
        a, p, pts_, rs = .12 + curl * .35, V(x, .1, 9.0), [], []; pts_.append(p); rs.append(1.0)
        for j, f in enumerate((.45, .32, .23)): p = p + L * f * V(x * .02 * (1 - curl), -math.sin(a), math.cos(a)); pts_.append(p); rs.append(.9 - .1 * j); a += curl * (1.35 if j == 0 else 1.0) + .08
        d = smin(d, chain(q, pts_, rs, .15), .55)
    t = curl * .6; d = smin(d, chain(q, [(2.6, -.4, 2.4), (5.0, -1.1 - t, 5.0), (5.3 - 1.8 * t, -1.6 - 2 * t, 8.2), (4.9 - 2.8 * t, -1.9 - 2.6 * t, 10.3)], [1.45, 1.15, .95, .78], .4), .9)
    return d * r
def crease(P, axis, f, s):
    """Cloth creases that run across `axis`."""
    A = V(*axis); A = (A / np.linalg.norm(A)).astype(F); q = P * .07 + (P @ A)[:, None] * A * f; q = q + noise(P, .13, s + 3)[:, None] * .35; return (1 - 2 * np.abs(noise(q, 1., s))) * .65 + (1 - 2 * np.abs(noise(q, 2.1, s + 1))) * .35

def parts(P, pose, fit):
    """Distances to each layer: cloth, front (shirt or trim), skin, dark (tie, trousers), shoe."""
    p = POSES[pose]; fem = fit == "blazer"; polo = fit == "polo"; ln = p["lean"]; T = P.copy(); T[:, 2] -= (P[:, 1] - 50) * ln; M = mir(T); x, y, z = M[:, 0], T[:, 1], T[:, 2]; big = 1e3 + 0 * x
    sw = .9 if fem else 1.
    t = ell(T, (0, 50, -4), (17.8, 11.5, 13)); t = smin(t, ell(T, (0, 68, -2.2), (15.2 * (.92 if fem else 1), 17, 11.4)), 7); t = smin(t, ell(T, (0, 90, -1.8), (17.6 * sw, 17, 11.8)), 7); t = smin(t, cap(M, (0, 102.5, -2.8), (15.2 * sw, 102.2, -2.4), 5.6, 5.2), 6); t = smin(t, cap(M, (2, 110.5, -3.6), (15 * sw, 105, -2.8), 3.6, 4.0), 5)
    if fem: t = smin(t, ell(M, (6.8, 88, 6.8), (6.2, 6.4, 5.4)), 4)
    skin = cap(T, (0, 100, -2.4), (0, 114.5, -2.6), 5.5 if not fem else 4.4, 4.7 if not fem else 3.9); arms = big; sleeve = big; cuff = big; legs = big; shoe = big; fold = 0 * x
    for side, a in ((1, p["L"]), (-1, p["R"])):
        S = V(side * SH[0] * sw, SH[1], SH[2] + (SH[1] - 50) * ln)
        if a is None:
            sleeve = np.minimum(sleeve, ell(P, S + V(-side * 1.6, -.4, 0), (6.6, 6.6, 6.6))); continue
        E, W, D, N, c = a; E, W = V(*E), V(*W); E[0] *= sw if fem else 1; D = V(*D); bare = smin(cap(P, S, E, 5.0, 4.2), cap(P, E, W, 4.3, 2.75), 1.5); k = .86 if fem else 1.; bare = bare / 1 + (.7 if fem else 0); h = hand(P, W, D, N, c, side, k)
        arms = np.minimum(arms, h)
        u = np.clip(((P - S.astype(F)) @ (E - S).astype(F)) / ((E - S) @ (E - S)), 0, 1); f = np.clip(((P - E.astype(F)) @ (W - E).astype(F)) / ((W - E) @ (W - E)), 0, 1); el = np.exp(-(np.linalg.norm(P - E.astype(F), axis=-1) / 10) ** 2)
        if polo:
            end = S + (E - S) * .66; sl = cap(P, S, end, 6.9, 6.7); sl = smax(sl, ((P - end.astype(F)) @ ((E - S) / np.linalg.norm(E - S)).astype(F)), .5); sl = sl - .4 * crease(P, E - S, .2, 5) * step(0, .3, u); sleeve = np.minimum(sleeve, sl); trim = smax(cap(P, S, end, 7.05, 6.95), np.maximum(((end - (E - S) * .06).astype(F) - P) @ ((E - S) / np.linalg.norm(E - S)).astype(F), (P - (end + (E - S) * .012).astype(F)) @ ((E - S) / np.linalg.norm(E - S)).astype(F)), .2); cuff = np.minimum(cuff, trim); arms = np.minimum(arms, smin(bare, h, 1.2))
        else:
            e2 = E + (W - E) * .93; d2 = ((W - E) / np.linalg.norm(W - E)).astype(F); sl = smin(cap(P, S, E, 6.4 - fem * .6, 5.5 - fem * .5), smax(cap(P, E, W, 5.5 - fem * .5, 4.5 - fem * .5), (P - e2.astype(F)) @ d2, .5), 1.8); sl = sl - (.9 * el + .34) * crease(P, W - E, .2, 11) * np.where(f > 0, 1, .4) - (.6 * el + .34) * crease(P, E - S, .17, 17) * np.where(u < 1, 1, .2); sleeve = np.minimum(sleeve, sl)
            cuff = np.minimum(cuff, smax(cap(P, E, W, 4.6, 3.75 - fem * .5), (P - (W + (W - E) * .02).astype(F)) @ d2, .4)); arms = np.minimum(arms, cap(P, E + (W - E) * .8, W, 3., 2.7))
    for side in (1, -1):
        hip, kn, an = V(side * 9.5, 50, -2), V(side * 12, 51, 41), V(side * 12.5, 9, 38)
        if p.get("stand"): hip, kn, an = V(side * 8.6, 50, -3), V(side * 9.6, 8, -2), V(side * 10, -30, -4)
        lg = smin(cap(P, hip, kn, 8.9, 7.2), cap(P, kn, an, 7.0, 5.6), 2.5); legs = np.minimum(legs, lg - .45 * crease(P, (0, .5, 1), .14, 23)); shoe = np.minimum(shoe, smax(ell(P, (side * 12.8, 4.2, 45), (4.9, 4.8, 13.5)), .4 - P[:, 1], .6))
    # creases on the trunk: pulled from the armpits and gathered at the waist
    waist = np.exp(-((y - 68) / 11) ** 2); pit = np.exp(-(np.linalg.norm(M - v(15.5, 94, 3), axis=-1) / 11) ** 2); fold = (.62 * waist + .24) * crease(T, (.25, 1, 0), .16, 31) + .75 * pit * crease(M, (.7, -.7, 0), .17, 37)
    if polo:
        cloth = t - 1.1 - fold; cloth = smax(cloth, -(ell(T, (0, 113.8, 1.4), (6.3 if not fem else 5.6, 5.6, 6.6))), .6); cloth = smin(cloth, sleeve, 2.6)
        plk = smax(t - 1.42 - fold, np.maximum(np.maximum(x - 1.7, 91.5 - y), -z), .2); cloth = np.minimum(cloth, plk)
        col = np.abs(cap(T, (0, 104, -2.9), (0, 114, -3.4), 7.6, 6.2)) - .42; col = smax(col, np.maximum(108.2 - .42 * (z + 3) - y, y - (113.2 - .34 * (z + 3))), .5); col = smax(col, np.minimum(1.1 + (112 - y) * .3 - x, z), .4); front = np.minimum(col, cuff)
        side_ = smax(t - 1.24 - fold, np.maximum(np.abs(z + 1) - 2.0 - .1 * (90 - y).clip(0), np.maximum(y - 88, 54 - y)), .2); front = np.minimum(front, side_); dark = np.minimum(legs, smax(t - .9, y - 57, .5)); tie = big
    else:
        B = 71. if not fem else 73.; vw = np.interp(y, [B, 88, 101, 106, 112], [0, 4.2, 6.9, 7.6, 8.4]) * (.95 if fem else 1); jk = t - 1.5 - fold * .9; lw = np.interp(y, [B, B + 4, 88, 99, 100, 108, 112], [.2, 1.4, 4.0, 6.0, 3.6, 3.0, 2.2]); off = x - vw; lap = step(-.1, .25, off) * (1 - step(lw - .25, lw + .1, off)) * step(-2, 0, z) * (1 - .8 * np.exp(-((y - 99.6 - off * .15) / .55) ** 2) * (off > 2.2)); jk = jk - .62 * lap
        jk = smax(jk, np.minimum(vw - x, z + 1.5), .35); jk = smax(jk, -(cap(T, (0, 108, -2.7), (0, 118, -3.2), 6.9, 6.7)), .5); edge = np.exp(-((T[:, 0] + .4) / .16) ** 2) * (y < B) * (y > 56) * (z > 0); jk = jk + .45 * edge; cloth = smin(jk, sleeve, 2.2)
        for by in (B - 1.5, B - 10): cloth = np.minimum(cloth, np.maximum(np.linalg.norm(T[:, :2] - v(1.3, by), axis=-1) - .85, np.abs(t - 1.9) - .45) + (z < 0) * 50)
        fl = smax(t - 1.95 - fold, np.maximum(np.maximum(np.abs(x - 11.5) - 4.4, np.abs(y - 64 + (x - 11) * .1) - 1.5), -z), .25); cloth = np.minimum(cloth, fl)
        sh = t - .75 - .1 * crease(T, (.3, 1, 0), .3, 41)
        if fem: neck = np.interp(y, [84, 104, 112], [0, 5.6, 8]); sh = smax(sh, np.minimum(neck - x, z), .3); skin = smin(skin, smax(t - .55, np.maximum(84 - y, -z), .5), 1.5); col = big
        else:
            col = np.abs(cap(T, (0, 104, -2.9), (0, 115, -3.3), 6.9, 5.5)) - .36; col = smax(col, np.maximum(107.6 - .3 * (z + 3) - y, y - (114.2 - .33 * (z + 3))), .45); col = smax(col, np.minimum(.35 + (111 - y) * .42 - x, z), .35)
        front = np.minimum(np.minimum(smax(sh, 54 - y, .5), col), cuff); tw = np.interp(y, [60, 74, 104, 107], [4.2, 3.9, 2.1, 1.7]); tie = big
        if fit == "suit": tie = smin(smax(t - 1.35, np.maximum(np.maximum(x - tw, np.abs(y - 82) - 25.5), -z), .5), ell(T, (0, 108.1, 4.6), (1.9, 1.9, 1.3)), .5)
        dark = np.minimum(legs, smax(t - .9, y - 57, .5))
    return dict(cloth=cloth, front=front, skin=np.minimum(skin, arms), dark=dark, tie=tie, shoe=shoe)
def body(P, pose, fit):
    d = None
    for e in parts(P, pose, fit).values(): d = e if d is None else np.minimum(d, e)
    return d * .85
KEY = dict(cloth=(0, 0, 1.), front=(1, 0, 1.), skin=(0, 1, 1.), dark=(0, 0, .16), tie=(0, 0, .32), shoe=(0, 0, .03))
def masks(P, pose, fit):
    """r: how much of the shirt colour, g: how much skin, b: how bright. The rest is cloth colour."""
    q = parts(P, pose, fit); names = list(q); D = np.stack([q[n] for n in names], -1); w = np.exp(-(D - D.min(-1, keepdims=True)) / .05); w /= w.sum(-1, keepdims=True); C = w @ np.array([KEY[n] for n in names], F)
    weave = noise(P, 1.3, 51) * .03 + noise(P, .22, 52) * .05; C[:, 2] *= 1 + weave * (1 - C[:, 1]); 
    if fit == "polo":
        p = POSES[pose]; Tz = P[:, 2] - (P[:, 1] - 50) * p["lean"]; f = (Tz > 2) * (1 - C[:, 0]) * (1 - C[:, 1]) * (P[:, 1] > 80); u = np.hypot(P[:, 0] - 8.2, P[:, 1] - 95.5); crest = ((u < 2.5) & ~((u > 1.75) & (u < 2.05))) | ((np.abs(P[:, 0] + 8.2) < 2.6) & (np.abs(P[:, 1] - 95.8) < .55)) | ((np.abs(P[:, 0]) < 9.5) & (np.abs(P[:, 1] - 87.2) < 1.5) & (np.abs(np.mod(P[:, 0], 2.4) - 1.2) < .85)); C[:, 0] = np.where(crest * f > .5, .92, C[:, 0])
    C[:, 2] *= 1 + C[:, 1] * (noise(P, .5, 53) * .08); return np.clip(C, 0, 1)
BOX = ((-37, 0, -21), (37, 119, 62)); STANDBOX = ((-32, -34, -22), (32, 119, 24))
# The auctioneer's arms: upper arm from the shoulder, forearm from the elbow, both hanging straight down.
def sleeve_(P, a, b, L, s): return cap(P, (0, 0, 0), (0, -L, 0), a, b) - (.5 * np.exp(-((P[:, 1] + (L if s else 0)) / 8) ** 2) + .25) * crease(P, (0, 1, 0), .19, 61 + s)
def upper(P): return dict(cloth=sleeve_(P, 6.3, 5.6, 27, 1))
def fore(P, side, curl, D, N): return dict(cloth=smax(sleeve_(P, 5.6, 4.4, 24, 0), -22.6 - P[:, 1], .5), front=smax(cap(P, (0, 0, 0), (0, -24, 0), 4.6, 3.6), -24.4 - P[:, 1], .4), skin=np.minimum(cap(P, (0, -18, 0), (0, -24.5, 0), 3., 2.7), hand(P, (0, -24.5, 0), D, N, curl, side)))
ARMS_ = dict(upper=(upper, ((-9, -36, -9), (9, 8, 9)), 700), foreR=(lambda P: fore(P, -1, 1.3, (0, -1, .1), (-1, 0, .1)), ((-10, -44, -9), (10, 8, 11)), 1300), foreL=(lambda P: fore(P, 1, .16, (0, -1, .06), (.95, 0, -.3)), ((-10, -47, -11), (10, 8, 11)), 1500))
def weigh(q): names = list(q); D = np.stack([q[n] for n in names], -1); w = np.exp(-(D - D.min(-1, keepdims=True)) / .05); w /= w.sum(-1, keepdims=True); return np.clip(w @ np.array([KEY[n] for n in names], F), 0, 1)
def floor_(q): return np.minimum.reduce(list(q.values())) * .85

def arm(P, fit):
    """The free right arm, hanging from the shoulder at the origin, with a fist round the paddle handle."""
    S, E, W = V(0, 0, 0), V(-.6, -26, 1.0), V(0, -49, 3.2); bare = smin(cap(P, S, E, 5.0, 4.2), cap(P, E, W, 4.3, 2.75), 1.5); h = hand(P, W, (0, -1, .1), (-1, 0, .1), 1.25, -1); out = {}
    if fit == "polo":
        end = S + (E - S) * .66; ax = ((E - S) / np.linalg.norm(E - S)).astype(F); sl = smax(cap(P, S, end, 6.9, 6.7), (P - end.astype(F)) @ ax, .5) - .25 * crease(P, E, .2, 5); tr = smax(cap(P, S, end, 7.05, 6.95), np.maximum(((end - E * .06).astype(F) - P) @ ax, (P - (end + E * .012).astype(F)) @ ax), .2); return dict(cloth=sl, front=tr, skin=smin(bare, h, 1.2))
    ax = ((W - E) / np.linalg.norm(W - E)).astype(F); el = np.exp(-(np.linalg.norm(P - E.astype(F), axis=-1) / 10) ** 2); sl = smin(cap(P, S, E, 6.4, 5.5), cap(P, E, W, 5.5, 4.5), 1.8); sl = smax(sl, (P - (E + (W - E) * .93).astype(F)) @ ax, .5) - (.6 * el + .2) * crease(P, (0, 1, 0), .18, 11); return dict(cloth=sl, front=smax(cap(P, E, W, 4.6, 3.75), (P - (W + (W - E) * .02).astype(F)) @ ax, .4), skin=np.minimum(h, cap(P, E + (W - E) * .8, W, 3., 2.7)))
def armfield(P, fit): return np.minimum.reduce(list(arm(P, fit).values())) * .85
def armmasks(P, fit): return weigh(arm(P, fit))
ARMBOX = ((-9, -66, -9), (9, 8, 13))
def preview(C, cloth, front, skin): c, f, s = hexlin(cloth), hexlin(front), hexlin(skin); a, b = C[:, :1], C[:, 1:2]; return (c * (1 - a - b).clip(0) + f * a + s * b) * C[:, 2:]
def chair(P):
    """A banquet chair under a fitted fabric cover, as at the team tables."""
    M = mir(P); y = P[:, 1]; R = rot(6, 0, 0); drop = np.clip((40 - y) / 40, 0, 1)
    back = box(P, (0, 72, -21.5), (22.2, 31, 3.0), 2.8, R); back = back - 1.1 * np.exp(-(M[:, 0] / 17) ** 2) * np.exp(-((y - 74) / 24) ** 2) * (P[:, 2] < -21) * .6
    ang = np.arctan2(P[:, 0], P[:, 2]); rip = (np.sin(ang * 13 + 1.7 * noise(P, .05, 7)) * .5 + noise(np.stack([ang * 6, y * .012, 0 * y], -1), 1., 9) * .8) * drop
    seat = smin(box(P, (0, 42, .5), (22.6, 4.2, 21.5), 3.4), box(P, (0, 21, .5), (21.6, 21, 20.6), 3.) - 1.5 * drop - 1.1 * rip, 4)
    d = smin(seat, back, 4.5); return smax(d - .22 * crease(P, (.2, 1, 0), .1, 71) * np.exp(-((y - 48) / 10) ** 2), .3 - y, .4)
def chairmask(P): C = np.zeros((len(P), 3), F); C[:, 2] = np.clip(1 + noise(P, 1.3, 51) * .03 + noise(P, .15, 52) * .05, 0, 1); return C
CHAIRBOX = ((-29, 0, -34), (29, 108, 29))
def drape(P):
    """A round table under a floor-length cloth. The folds open towards the floor."""
    y = P[:, 1]; r = np.hypot(P[:, 0], P[:, 2]); ang = np.arctan2(P[:, 0], P[:, 2]); drop = np.clip((74 - y) / 74, 0, 1); a2 = ang + .06 * noise(np.stack([np.cos(ang) * 3, np.sin(ang) * 3, y * .01], -1), 1., 5)
    n = noise(np.stack([np.cos(ang) * 4.2, np.sin(ang) * 4.2, y * .006], -1), 1., 12); f = np.sin(a2 * 24) * .6 + np.sin(a2 * 41 + 2.) * .25 + n * .6; R = 95.5 + (drop ** .75) * (2.6 + 3.4 * f); d = r - R; top = y - 76.; return smax(smax(d * .8, top, 1.6), .3 - y, .3)
def drapemask(P): C = chairmask(P); C[:, 0] = step(.2, -.3, 75.2 - P[:, 1]) * (np.hypot(P[:, 0], P[:, 2]) < 94); return C
DRAPEBOX = ((-106, 0, -106), (106, 79, 106))
