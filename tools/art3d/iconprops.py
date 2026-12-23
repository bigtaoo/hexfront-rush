"""Things the later icons share: a raw crystal, a chalice, a cushion, a hanging banner, a carved skull.

Same model space as iconkit: +z up, the front faces -y, a piece is about one unit across.
"""
import math
import random

from form import sweep
from iconkit import _faceted, at, cut, jewel, line, puff, stroke, torus
from prim import ball, lathe, rod


def loop(pts, n=4):
    """A closed outline through the given points, its corners rounded. (iconkit.round_off is for
    lathe profiles: it runs open, and folds everything left of x 0 onto the axis.)"""
    m, out = len(pts), []
    for k in range(m):
        a, b, c, d = (pts[(k + j) % m] for j in (-1, 0, 1, 2))
        for i in range(n):
            t = i / n
            out.append(tuple(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t
                                    + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    return out


def crystal(r, h, family='amethyst', n=6, lean=0.30, seed=1, foot=0.62, lo=0.20, hi=1.12):
    """A raw stone standing on z 0: a rough prism that widens to its shoulder and ends in a slanted,
    off-centre point - never the symmetrical brilliant that stands for gems (iconkit.gem)."""
    rnd = random.Random(seed)
    A = [2 * math.pi * (i + rnd.uniform(-.16, .16)) / n + 0.35 for i in range(n)]
    vs = []
    for q, z, tilt in ((foot, 0.0, 0.0), (1.0, h * 0.34, 0.0), (0.92, h * 0.66, lean)):
        for a in A:
            vs.append((q * r * math.cos(a), q * r * math.sin(a), z + tilt * r * math.cos(a) + rnd.uniform(-.03, .03) * h))
    vs.append((r * 0.22, -r * 0.10, h))
    fs = [tuple(range(n - 1, -1, -1))]
    for k in range(2):
        for i in range(n):
            j = (i + 1) % n
            fs.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    for i in range(n):
        fs.append((2 * n + i, 2 * n + (i + 1) % n, 3 * n))
    return _faceted(vs, fs, family, lo, hi)


def claw_ring(r, z, mat='gold', n=5, up=0.22, w=0.05, phase=-90.0, lean=0.80):
    """A setting round an upright stone: a band, and claws that bend in over it."""
    torus(r, w, mat, (0, 0, z), axis='z', seg=48)
    for i in range(n):
        a = math.radians(phase + 360 * i / n)
        c, s = math.cos(a), math.sin(a)
        sweep([(r * c, r * s, z), (r * 1.13 * c, r * 1.13 * s, z + up * 0.5), (r * 1.06 * c, r * 1.06 * s, z + up), (r * lean * c, r * lean * s, z + up * 1.32)],
              [(w * 1.15,) * 2, (w * 1.05,) * 2, (w * 0.8,) * 2, (w * 0.35,) * 2], mat, seg=12)


def chalice(mat='gold', dark='golddark', stone='amethyst'):
    """A drinking cup without handles, so that it is never the prize cup (iconparts.cup): a wide
    bowl on a knobbed stem, one big stone on its belly. 0.84 wide, 1.02 tall, foot at z 0."""
    lathe([(0.0, 0.0), (0.30, 0.0), (0.31, 0.045), (0.24, 0.09), (0.11, 0.15), (0.065, 0.22), (0.060, 0.27), (0.115, 0.30), (0.130, 0.34), (0.115, 0.38),
           (0.062, 0.41), (0.10, 0.45), (0.25, 0.52), (0.365, 0.64), (0.405, 0.80), (0.415, 0.97), (0.40, 1.00), (0.365, 0.98), (0.35, 0.86), (0, 0.80)], mat, seg=64)
    torus(0.412, 0.026, 'goldlite', (0, 0, 0.985), axis='z', seg=64)
    torus(0.300, 0.022, dark, (0, 0, 0.035), axis='z', seg=56)
    torus(0.385, 0.018, dark, (0, 0, 0.86), axis='z', seg=56)
    if stone:
        with at((0, -0.385, 0.70), (-14, 0, 0)):
            jewel(0.125, 0.125, stone, (0, 0, 0), h=0.06, w=0.026, rim='goldlite')
        for s in (-1, 1):
            with at((s * 0.275, -0.285, 0.70), (0, 0, s * 44)):
                ball(0.045, 'rubyg3', (0, 0, 0))


def cushion(w=0.98, d=0.74, h=0.26, mat='tile', cord='gold', tassel=True):
    """A square cushion lying on z 0, its corners pulled out, a cord round the seam."""
    n, m = 40, 12
    vs, fs = [], []

    def rim(t):
        c, s = math.cos(t), math.sin(t)
        q = (abs(c) ** 3.4 + abs(s) ** 3.4) ** (-1 / 3.4)
        q *= 1 + 0.055 * (abs(math.sin(2 * t)) ** 6)
        return w / 2 * q * c, d / 2 * q * s
    for j in range(m + 1):
        u = math.pi * j / m
        for i in range(n):
            x, y = rim(2 * math.pi * (i + 0.5) / n)
            k = math.sin(u) ** 0.55
            vs.append((x * k, y * k, h / 2 - h / 2 * math.cos(u)))
    for j in range(m):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            fs.append((a, b, b + n, a + n))
    from form import _mesh
    from prim import _finish
    _finish(_mesh('cushion', vs, fs), mat, bevel=0.0)
    sweep([(*rim(2 * math.pi * i / 64), h / 2) for i in range(64)], 0.024, cord, closed=True, steps=1, seg=10)
    if tassel:
        for sx in (-1, 1):
            x, y = w / 2 * 1.02, -d / 2 * 1.02
            ball(0.050, cord, (sx * x, y, h * 0.50))
            lathe([(0, 0), (0.060, 0.0), (0.036, 0.13), (0, 0.14)], cord, (sx * (x + 0.02), y - 0.02, h * 0.50 - 0.17), seg=16)


def gonfalon(field, w=0.74, h=0.98, trim='gold', pole='beech', cap='gold', tail=0.20, d=0.045):
    """A banner hanging from a cross bar, its middle at the origin: the flat field looks at the
    viewer, so whatever it carries stands on y = -d."""
    P = [(-w / 2, h / 2), (-w / 2, -h / 2 + tail), (0, -h / 2 - 0.02), (w / 2, -h / 2 + tail), (w / 2, h / 2)]
    cut(P, d, field, bevel=0.012)
    q = 0.055
    R = [(-w / 2 + q, h / 2 - 0.02), (-w / 2 + q, -h / 2 + tail + q * 0.55), (0, -h / 2 - 0.02 + q * 1.15), (w / 2 - q, -h / 2 + tail + q * 0.55), (w / 2 - q, h / 2 - 0.02)]
    stroke(R, 0.050, 0.030, trim, y=-d / 2 - 0.004)
    rod(0.040, w + 0.22, pole, (0, 0, h / 2 + 0.02), rot=(0, math.pi / 2, 0), seg=24)
    for s in (-1, 1):
        ball(0.066, cap, (s * (w / 2 + 0.12), 0, h / 2 + 0.02))
        rod(0.055, 0.10, field, (s * w * 0.30, 0, h / 2 + 0.02), rot=(0, math.pi / 2, 0), seg=24)


def skull(mat='beech', dark='opening', d=0.16):
    """A skull carved out of a board, facing the viewer: 0.70 wide, 0.80 tall, its middle at the
    origin. Eyes, nose and three gaps between the teeth are all it needs."""
    puff(loop([(-0.33, -0.03), (-0.345, 0.10), (-0.30, 0.28), (-0.17, 0.39), (0, 0.42), (0.17, 0.39), (0.30, 0.28), (0.345, 0.10), (0.33, -0.03), (0.24, -0.15), (0.0, -0.18), (-0.24, -0.15)], 3), d, mat, c=(0, 0.10))
    cut([(-0.20, -0.08), (0.20, -0.08), (0.185, -0.36), (0.13, -0.395), (-0.13, -0.395), (-0.185, -0.36)], d * 1.1, mat, (0, -0.02, 0), bevel=0.03)
    for s in (-1, 1):
        ball(0.100, dark, (s * 0.150, -d * 0.92, 0.035), scale=(1.0, 0.45, 0.96))
        line([(s * 0.065, -0.24), (s * 0.065, -0.38)], 0.013, dark, y=-d * 0.62 - 0.02)
    cut([(-0.042, -0.135), (0.0, -0.045), (0.042, -0.135)], 0.05, dark, (0, -d * 0.95, 0), bevel=0.006)
