"""Icons: the eight mounts, as heads in harness - a whole animal is a brown blot at 40 px.

Each is told by what stands on its head: the goat's sabre horns, the boar's tusks and bristles, the
ram's coils, the stag's antlers, the bear's round ears, the lizard's frill, the griffin's beak, the
turtle's shell. All wear the same green collar, the neutral cloth, with a gold bell.
"""
import math

from form import sweep
from iconkit import at, cut, icon, puff, torus
from iconprops import loop
from iconstage import tone
from prim import ball, lathe, rod

HEAD = {'elev': 10, 'turn': -32}


def eye(x, y, z, r=0.055, iris=None):
    """An eye on the side of a head: a dark bead with a light in it, or a coloured one with a slit."""
    s = 1 if x > 0 else -1
    if iris:
        ball(r * 1.15, iris, (x, y, z))
        ball(r * 0.62, 'inkline', (x + s * r * 0.45, y - r * 0.62, z), scale=(0.62, 1, 1.2))
    else:
        ball(r, 'inkline', (x, y, z))
        ball(r * 0.34, 'white', (x + s * r * 0.40, y - r * 0.72, z + r * 0.45))


def neck(mat, w=0.27, top=(0, 0.10, -0.12), foot=(0, 0.26, -0.68), collar=True):
    sweep([foot, ((foot[0] + top[0]) / 2, (foot[1] + top[1]) / 2 + 0.02, (foot[2] + top[2]) / 2), top], [(w * 1.25,) * 2, (w * 1.06,) * 2, (w * 0.95,) * 2], mat, seg=36, steps=6)
    if collar:
        with at((0, foot[1] - 0.02, foot[2] + 0.16), (-15, 0, 0)):
            sweep([(w * 1.24 * math.cos(2 * math.pi * i / 40), w * 1.24 * math.sin(2 * math.pi * i / 40), 0) for i in range(40)], (0.045, 0.085), 'greenp', normal=(0, 0, 1), shape=4, closed=True, steps=1, seg=16)
            for z in (-0.075, 0.075):
                torus(w * 1.27, 0.022, 'gold', (0, 0, z), axis='z', seg=40)
            ball(0.105, 'gold', (0, -w * 1.36, -0.10))
            ball(0.030, 'inkline', (0, -w * 1.36 - 0.095, -0.125))


def ear(x, y, z, ang, ln, w, mat, inner=None, lean=0):
    """A leaf-shaped ear from its root, `ang` degrees from straight up, outward."""
    s = 1 if x > 0 else -1
    with at((x, y, z), (lean, s * ang, 0)):
        P = loop([(0, 0), (w * 0.55, ln * 0.35), (w * 0.40, ln * 0.72), (0, ln), (-w * 0.40, ln * 0.72), (-w * 0.55, ln * 0.35)], 4)
        puff(P, 0.055, mat, c=(0, ln * 0.45), back=0.7)
        if inner:
            puff([(a * 0.60, b * 0.72 + ln * 0.12) for a, b in P], 0.030, inner, (0, -0.042, 0), c=(0, ln * 0.45))


def horn(P, R, mat, rings=None, ring_mat=None):
    """A horn along P, thick R at each point, on both sides of the head."""
    for s in (-1, 1):
        Q = [(s * x, y, z) for x, y, z in P]
        sweep(Q, [(r, r) for r in R], mat, seg=18, steps=5)
        for k in rings or ():
            ball(R[k] * 1.16, ring_mat or mat, Q[k], scale=(1, 1, 0.62))


# ---------------------------------------------------------------- the eight

@icon('mount_0', 'badge', **HEAD)
def goat():
    c = tone('#f1e4c6', 0.8)
    neck(c, 0.235)
    ball(0.27, c, (0, 0, 0.06), scale=(0.92, 1.05, 1.0))
    sweep([(0, -0.10, 0.03), (0, -0.33, -0.08), (0, -0.52, -0.18)], [(0.215, 0.22), (0.150, 0.155), (0.130, 0.120)], c, seg=28, steps=6)
    ball(0.128, tone('#e2b79a', 0.7), (0, -0.55, -0.19), scale=(0.98, 0.72, 0.85))
    for s in (-1, 1):
        ball(0.024, 'inkline', (s * 0.055, -0.635, -0.165))
        eye(s * 0.190, -0.185, 0.10, 0.052)
        ear(s * 0.215, 0.02, 0.10, 104, 0.34, 0.20, c, tone('#e2b79a', 0.7), lean=-6)
    # sabre horns, up and back
    horn([(0.095, -0.02, 0.26), (0.14, 0.04, 0.50), (0.19, 0.18, 0.70), (0.24, 0.36, 0.80), (0.28, 0.52, 0.78)], [0.088, 0.078, 0.064, 0.044, 0.016], 'oak', (1, 2), 'plank')
    # the beard
    sweep([(0, -0.44, -0.26), (0, -0.45, -0.42), (0, -0.40, -0.60)], [(0.095, 0.075), (0.085, 0.065), (0.012, 0.012)], 'white', seg=18, steps=6)
    ball(0.12, 'white', (0, -0.11, 0.285), scale=(1.1, 1, 0.62))


@icon('mount_1', 'badge', **HEAD)
def boar():
    c, d = tone('#80502e', 0.8), tone('#4f2f1b', 0.8)
    neck(c, 0.33, foot=(0, 0.34, -0.60))
    ball(0.36, c, (0, 0.04, 0.02), scale=(1.0, 1.10, 0.98))
    sweep([(0, -0.18, -0.02), (0, -0.42, -0.10), (0, -0.60, -0.13)], [(0.27, 0.25), (0.205, 0.180), (0.190, 0.165)], c, seg=28, steps=6)
    with at((0, -0.62, -0.13), (90, 0, 0)):
        lathe([(0, 0.05), (0.165, 0.05), (0.195, 0.02), (0.195, -0.03), (0, -0.04)], tone('#d99478', 0.65), scale=(1.1, 0.92, 1), seg=36)
    for s in (-1, 1):
        ball(0.040, 'inkline', (s * 0.072, -0.675, -0.125), scale=(0.8, 0.5, 1.2))
        eye(s * 0.225, -0.265, 0.12, 0.048)
        ear(s * 0.235, 0.05, 0.26, 32, 0.32, 0.24, c, tone('#d99478', 0.7), lean=14)
        # the tusks
        sweep([(s * 0.165, -0.46, -0.24), (s * 0.270, -0.53, -0.20), (s * 0.315, -0.56, -0.06), (s * 0.290, -0.55, 0.09)], [(0.058,) * 2, (0.056,) * 2, (0.042,) * 2, (0.010,) * 2], 'white', seg=14, steps=6)
    # bristles from the brow down the nape
    for i in range(7):
        t = i / 6
        with at((0, -0.20 + 0.62 * t, 0.32 + 0.09 * math.sin(math.pi * t) - 0.10 * t), (-24 - 46 * t, 0, 0)):
            lathe([(0.085, -0.05), (0.070, 0.09), (0, 0.27)], d, scale=(0.7, 1.2, 1), seg=12)


@icon('mount_2', 'badge', **HEAD)
def ram():
    wool, face, hrn = tone('#f6ead0', 0.95), tone('#6b4a35', 0.8), tone('#d79a3f', 0.55)
    neck(wool, 0.30, foot=(0, 0.30, -0.60))
    ball(0.32, wool, (0, 0.06, 0.08))
    for x, y, z, r in ((0, -0.15, .30, .13), (-.14, -.10, .30, .12), (.14, -.10, .30, .12), (-.07, .03, .39, .14), (.09, .05, .39, .14), (0, .22, .34, .15), (-.24, .18, .22, .14), (.24, .18, .22, .14),
                       (-.20, .10, -.20, .15), (.20, .10, -.20, .15), (-.10, -.02, -.28, .14), (.10, -.02, -.28, .14)):
        ball(r, wool, (x, y, z))
    sweep([(0, -0.10, 0.08), (0, -0.34, -0.05), (0, -0.50, -0.18)], [(0.215, 0.215), (0.165, 0.165), (0.120, 0.105)], face, seg=28, steps=6)
    ball(0.118, face, (0, -0.505, -0.185), scale=(1, 0.8, 0.9))
    for s in (-1, 1):
        ball(0.022, 'inkline', (s * 0.05, -0.595, -0.165))
        eye(s * 0.185, -0.235, 0.10, 0.052, tone('#f2c14a', 0.4))
        # one full coil, growing outwards from the head
        P, R = [], []
        for i in range(19):
            t = i / 18
            a = math.radians(70 + 470 * t)
            q = 0.285 * (1 - 0.62 * t)
            P.append((s * (0.215 + 0.20 * t), 0.10 - q * math.cos(a) * 1.0 + 0.02, 0.06 + q * math.sin(a) * 1.05))
            R.append((0.112 * (1 - 0.72 * t),) * 2)
        sweep(P, R, hrn, seg=18, steps=3)
        for k in range(1, 13, 2):
            a, b = P[k], P[k + 1]
            m = [(u + v) / 2 for u, v in zip(a, b)]
            sweep([a, m], [(R[k][0] * 1.10,) * 2] * 2, tone('#b87a2a', 0.6), seg=18, steps=1)


@icon('mount_3', 'badge', **HEAD)
def stag():
    c, l, h = tone('#b5692f', 0.75), tone('#f0d9b0', 0.8), tone('#ead3a4', 0.7)
    neck(c, 0.215, foot=(0, 0.28, -0.74))
    ball(0.245, c, (0, 0, 0.04), scale=(0.92, 1.1, 1.0))
    sweep([(0, -0.10, 0.02), (0, -0.34, -0.09), (0, -0.50, -0.17)], [(0.19, 0.195), (0.130, 0.130), (0.112, 0.100)], c, seg=28, steps=6)
    ball(0.108, l, (0, -0.47, -0.215), scale=(1.02, 0.95, 0.72))
    ball(0.075, 'inkline', (0, -0.585, -0.150), scale=(1.1, 0.7, 0.8))
    for s in (-1, 1):
        eye(s * 0.178, -0.170, 0.085, 0.056)
        ear(s * 0.185, 0.05, 0.13, 70, 0.33, 0.20, c, l, lean=-4)
        beam = [(s * 0.085, 0.02, 0.22), (s * 0.20, 0.07, 0.42), (s * 0.40, 0.12, 0.62), (s * 0.50, 0.10, 0.86), (s * 0.42, 0.04, 1.06)]
        sweep(beam, [(0.062,) * 2, (0.060,) * 2, (0.056,) * 2, (0.048,) * 2, (0.018,) * 2], h, seg=14, steps=6)
        for a, b, m in (((0.165, 0.05, 0.36), (0.20, -0.20, 0.60), (0.20, -0.12, 0.44)), ((0.40, 0.12, 0.62), (0.70, 0.08, 0.84), (0.60, 0.11, 0.68)), ((0.49, 0.10, 0.82), (0.70, 0.06, 1.06), (0.64, 0.09, 0.90)), ((0.30, 0.10, 0.53), (0.21, 0.05, 0.86), (0.23, 0.08, 0.70))):
            sweep([(s * p[0], p[1], p[2]) for p in (a, m, b)], [(0.052,) * 2, (0.046,) * 2, (0.014,) * 2], h, seg=12, steps=6)


@icon('mount_4', 'badge', **{**HEAD, 'turn': -26})
def bear():
    c, l = tone('#8a5530', 0.85), tone('#dcb17a', 0.85)
    neck(c, 0.36, foot=(0, 0.26, -0.58))
    ball(0.42, c, (0, 0, 0.06), scale=(1.06, 0.92, 0.95))
    ball(0.215, l, (0, -0.36, -0.08), scale=(1.05, 1.0, 0.82))
    ball(0.092, 'inkline', (0, -0.575, -0.005), scale=(1.15, 0.7, 0.8))
    sweep([(-0.105, -0.50, -0.175), (-0.03, -0.565, -0.155), (0, -0.580, -0.10), (0.03, -0.565, -0.155), (0.105, -0.50, -0.175)], 0.015, 'inkline', seg=8)
    for s in (-1, 1):
        eye(s * 0.175, -0.350, 0.150, 0.050)
        with at((s * 0.325, 0.04, 0.37), (0, s * 32, 0)):
            ball(0.160, c, (0, 0, 0), scale=(1, 0.55, 1))
            ball(0.100, l, (0, -0.055, -0.01), scale=(1, 0.5, 1))
        ball(0.16, c, (s * 0.30, -0.13, -0.16))


@icon('mount_5', 'badge', **HEAD)
def lizard():
    c, d, f = tone('#6aa336', 0.55), tone('#487a23', 0.6), tone('#e8752a', 0.6)
    neck(c, 0.225, foot=(0, 0.32, -0.62))
    ball(0.27, c, (0, 0.04, 0.05), scale=(1.0, 1.1, 0.82))
    # a flat wedge of a snout, the lower jaw a shade lighter
    sweep([(0, -0.05, 0.05), (0, -0.36, 0.0), (0, -0.66, -0.05)], [(0.255, 0.165), (0.205, 0.115), (0.115, 0.070)], c, normal=(0, 0, 1), seg=28, steps=6)
    sweep([(0, 0.0, -0.10), (0, -0.34, -0.115), (0, -0.60, -0.125)], [(0.220, 0.085), (0.175, 0.060), (0.095, 0.045)], tone('#d9d08a', 0.7), normal=(0, 0, 1), seg=24, steps=6)
    # the frill behind the jaws: a fan of spines with the skin between them
    for s in (-1, 1):
        n = 5
        tips = []
        for i in range(n):
            a = math.radians(-38 + 34 * i)
            q = 0.56 - 0.05 * abs(i - 2)
            tips.append((s * (0.17 + q * math.cos(a)), 0.20 + 0.03 * i, 0.04 + q * math.sin(a)))
        P = [(0.10, -0.16)]
        for i in range(n):
            P.append((abs(tips[i][0]), tips[i][2]))
            if i < n - 1:
                P.append(((abs(tips[i][0]) + abs(tips[i + 1][0])) / 2 * 0.86, (tips[i][2] + tips[i + 1][2]) / 2 * 0.86))
        P.append((0.04, 0.24))
        cut([(s * x, z) for x, z in (P if s > 0 else P[::-1])], 0.045, f, (0, 0.22, 0), bevel=0.012)
        for t in tips:
            sweep([(s * 0.14, 0.15, 0.04), (t[0] * 1.02, 0.18, t[2] * 1.02)], [(0.036,) * 2, (0.016,) * 2], d, seg=10, steps=2)
        eye(s * 0.200, -0.110, 0.185, 0.078, tone('#ffd23c', 0.35))
        ball(0.024, 'inkline', (s * 0.060, -0.700, -0.005))
        ball(0.105, c, (s * 0.170, -0.06, 0.205), scale=(1, 1.1, 0.75))
    for i in range(4):
        with at((0, -0.02 + 0.13 * i, 0.255 - 0.035 * i * i * 0.6), (-18 - 14 * i, 0, 0)):
            lathe([(0.060, -0.04), (0.045, 0.06), (0, 0.17)], f, scale=(0.6, 1.1, 1), seg=12)


@icon('mount_6', 'badge', **HEAD)
def griffin():
    w, b, y = tone('#f7ecd2', 0.8), tone('#a8682f', 0.8), tone('#f0a51e', 0.45)
    neck(b, 0.255, foot=(0, 0.28, -0.70))
    ball(0.29, w, (0, 0.02, 0.08), scale=(0.96, 1.08, 1.0))
    # the ruff: two rows of feathers where the white meets the brown
    for z, r, n, mat, q in ((-0.14, 0.215, 11, w, 0.30), (-0.03, 0.245, 11, w, 0.26)):
        for i in range(n):
            a = 360 * (i + (0.5 if z > -0.1 else 0)) / n
            with at((0, 0.10, z), (0, 0, a)):
                with at((0, -r, 0.02), (-20, 0, 0)):
                    puff(loop([(-0.085, 0.03), (0.085, 0.03), (0.075, -q * 0.62), (0, -q), (-0.075, -q * 0.62)], 3), 0.035, mat, c=(0, -q * 0.4))
    # the hooked beak
    sweep([(0, -0.17, 0.05), (0, -0.37, 0.045), (0, -0.53, -0.04), (0, -0.565, -0.20)], [(0.155, 0.165), (0.120, 0.135), (0.078, 0.090), (0.008, 0.010)], y, seg=24, steps=8)
    sweep([(0, -0.17, -0.055), (0, -0.34, -0.085), (0, -0.44, -0.125)], [(0.120, 0.065), (0.090, 0.050), (0.030, 0.024)], tone('#c97a12', 0.5), seg=20, steps=6)
    for s in (-1, 1):
        ball(0.022, 'inkline', (s * 0.090, -0.375, 0.095))
        eye(s * 0.205, -0.170, 0.130, 0.056, tone('#ffd23c', 0.35))
        # a stern brow, and the tufted ears
        with at((s * 0.185, -0.175, 0.215), (0, s * -4, s * 34)):
            ball(0.12, w, (0, 0, 0), scale=(1.0, 0.55, 0.36))
        ear(s * 0.145, 0.08, 0.28, 20, 0.44, 0.23, b, w, lean=14)
    for i in range(4):
        with at((0, 0.02 + 0.10 * i, 0.345 - 0.03 * i), (-38 - 14 * i, 0, 0)):
            puff(loop([(-0.06, 0), (-0.055, 0.16), (0, 0.26), (0.055, 0.16), (0.06, 0)], 3), 0.045, w, c=(0, 0.1), back=0.8)


@icon('mount_7', 'badge', elev=18, turn=-34)
def dragon_turtle():
    # here the shell is the animal, so the whole of it is shown: shell, head, two feet
    sh, pl, sk, g = tone('#3f6b2c', 0.6), tone('#6f9b3c', 0.5), tone('#d08a3c', 0.7), 'gold'
    lathe([(0, 0.0), (0.50, 0.0), (0.60, 0.04), (0.60, 0.10), (0.55, 0.17), (0, 0.16)], g, (0, 0.20, 0.0), scale=(1, 1.12, 1), seg=56)
    lathe([(0.555, 0.14), (0.53, 0.28), (0.43, 0.44), (0.25, 0.55), (0, 0.59)], sh, (0, 0.20, 0.0), scale=(1, 1.12, 1), seg=56)

    def plate(a, el, r, spike):
        ca, sa, ce, se = math.cos(math.radians(a)), math.sin(math.radians(a)), math.cos(math.radians(el)), math.sin(math.radians(el))
        with at((0.525 * ce * sa, 0.20 - 0.585 * ce * ca, 0.115 + 0.46 * se), (90 - el, 0, a)):
            lathe([(0, 0.055), (r * 0.80, 0.045), (r, 0.0), (r * 0.98, -0.05), (0, -0.05)], pl, seg=6)
            if spike:
                lathe([(r * 0.46, 0.03), (r * 0.30, 0.13), (0, 0.13 + r * 0.95)], 'cream', seg=18)
    plate(0, 88, 0.185, True)
    for i in range(6):
        plate(60 * i, 46, 0.170, True)
    for i in range(9):
        plate(40 * i + 20, 14, 0.120, False)
    # the feet
    for x, y in ((-0.50, -0.34), (0.50, -0.34), (0.54, 0.62)):
        ball(0.165, sk, (x, y, -0.04), scale=(1, 1.15, 0.85))
        for k in (-1, 0, 1):
            ball(0.045, 'cream', (x + 0.085 * k, y - 0.175, -0.10))
    # the head, a small dragon's
    sweep([(0, -0.28, 0.08), (0, -0.52, 0.14), (0, -0.70, 0.30)], [(0.17,) * 2, (0.150,) * 2, (0.150,) * 2], sk, seg=24, steps=6)
    ball(0.205, sk, (0, -0.76, 0.40), scale=(1, 1.05, 0.95))
    sweep([(0, -0.80, 0.38), (0, -0.98, 0.33), (0, -1.08, 0.31)], [(0.165, 0.135), (0.130, 0.105), (0.110, 0.085)], sk, seg=24, steps=5)
    for s in (-1, 1):
        ball(0.024, 'inkline', (s * 0.055, -1.17, 0.355))
        eye(s * 0.150, -0.900, 0.460, 0.050, tone('#ffd23c', 0.35))
        sweep([(s * 0.10, -0.70, 0.54), (s * 0.16, -0.60, 0.70), (s * 0.19, -0.42, 0.80)], [(0.060,) * 2, (0.046,) * 2, (0.010,) * 2], 'cream', seg=14, steps=6)
        with at((s * 0.185, -0.68, 0.42), (0, s * 62, 0)):
            lathe([(0.055, 0), (0.040, 0.09), (0, 0.22)], tone('#b3521f', 0.6), scale=(1, 0.5, 1), seg=12)
