"""A toy theatre for the pictures that fill their frame (banners and cards): a sky of painted
planks, hills sawn out of board, turf, hex fields. Nothing here is blue, the sky included."""
import math
import random

import bpy

from form import _mesh
from iconkit import MATS, at, cut, disc, ngon
from prim import _finish, ball, block, paint, srgb

MORNING = ('#e9a652', '#efb564', '#f5c57a', '#fad494', '#fde2b0')
EVENING = ('#4a2136', '#6d2b3b', '#9c3d38', '#cf5c33', '#ee8a3c', '#fcb95a')
ROOM = ('#8a5530', '#94603a', '#8a5530', '#9c683f')


def tone(col, rough=0.7):
    """A plain paint of any colour, made when first asked for."""
    k = 't_' + col
    if k not in MATS:
        MATS[k] = paint(k, srgb(col), rough=rough, coat=0.0, metal=0.0)
    return k


def sky(cols=MORNING, y=2.4, top=2.6, low=0.2, w=9.0):
    """Planks laid across, one tone each, darkest at the top."""
    h = (top - low) / len(cols)
    for i, c in enumerate(cols):
        block((w, 0.10, h - 0.012), tone(c), (0, y, top - h * (i + 0.5)), bevel=0.014)
    block((w, 0.05, 4), tone(cols[-1]), (0, y + 0.08, low - 1.5), bevel=0.0)


def sun(x, z, r=0.3, y=2.25, col='#fff3c4', rays=0):
    disc(r, 0.07, tone(col), (x, y, z), dome=0.0)
    disc(r * 1.32, 0.03, tone('#ffd873'), (x, y + 0.05, z), dome=0.0)
    for k in range(rays):
        a = 2 * math.pi * k / rays
        c, s = math.cos(a), math.sin(a)
        p = [(1.45, -0.10), (7.0, -0.52), (7.0, 0.52), (1.45, 0.10)]
        cut([(x + r * (u * c - v * s), z + r * (u * s + v * c)) for u, v in p], 0.02, tone('#ffd675'), (0, y + 0.07, 0), bevel=0.0)


def cloud(x, z, s=1.0, y=2.2, col='#fff8e6'):
    with at((x, y, z), s=s):
        for i, (dx, dz, r) in enumerate(((-0.26, 0.0, 0.12), (-0.09, 0.07, 0.17), (0.11, 0.05, 0.15), (0.28, 0.0, 0.11))):
            disc(r, 0.06, tone(col), (dx, 0.012 * i, dz), dome=0.0)       # never in one plane: they would flicker black
        block((0.62, 0.06, 0.12), tone(col), (0, -0.014, -0.055), bevel=0.03)


def hills(y, base, amp, mat, seed=1, w=9.0, freq=1.0, depth=0.10):
    rnd = random.Random(seed)
    P = [(rnd.uniform(0.7, 1.6) * freq, rnd.uniform(0, 6.3), rnd.uniform(0.5, 1.0)) for _ in range(3)]
    q = sum(p[2] for p in P)
    n = 90
    top = [(-w / 2 + w * i / n, base + amp * sum(a * math.sin(f * (-w / 2 + w * i / n) + t) for f, t, a in P) / q) for i in range(n + 1)]
    cut([(-w / 2, -2.0)] + [(w / 2, -2.0)] + top[::-1], depth, mat if mat in MATS else tone(mat), (0, y, 0), bevel=0.012)


def ground(mat='grassp', y0=-6.0, y1=2.0, w=9.0, z=0.0):
    block((w, y1 - y0, 0.3), mat if mat in MATS else tone(mat), (0, (y0 + y1) / 2, z - 0.15), bevel=0.0)


FIELD = ('#7c9f3b', '#6d9034', '#8aaa46', '#769838', '#d0ab48', '#b5813e')


def hexfield(x0, x1, y0, y1, r=0.42, cols=FIELD, weights=(5, 5, 4, 4, 2, 1), seed=2, skip=None, h=0.07, lift=0.02):
    """The board's hexes laid edge to edge, a groove between them. Returns their middles."""
    rnd = random.Random(seed)
    dx, dy = 1.5 * r, math.sqrt(3) * r
    out = []
    for i in range(math.floor(x0 / dx), math.ceil(x1 / dx) + 1):
        for j in range(math.floor(y0 / dy) - 1, math.ceil(y1 / dy) + 1):
            x, y = i * dx, (j + (0.5 if i % 2 else 0)) * dy
            if not (x0 - r <= x <= x1 + r and y0 - r <= y <= y1 + r) or (skip and skip(x, y)):
                continue
            up = rnd.uniform(0, lift)
            with at((x, y, -h / 2 + up), (90, 0, 0)):
                cut(ngon(6, r * 0.972, 0), h, tone(rnd.choices(cols, weights)[0]), bevel=0.016)
            out.append((x, y))
    return out


def arc(r0, r1, z0, z1, a0, a1, mat, ky=0.6, n=60, loc=(0, 0, 0)):
    """A step of a round stand: a bar bent from angle a0 to a1 (degrees), squashed to an oval."""
    vs, fs = [], []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        c, s = math.cos(a), math.sin(a) * ky
        vs += [(loc[0] + r * c, loc[1] + r * s, loc[2] + z) for r, z in ((r0, z0), (r1, z0), (r1, z1), (r0, z1))]
    for i in range(n):
        for k in range(4):
            q = (k + 1) % 4
            fs.append((4 * i + k, 4 * i + q, 4 * (i + 1) + q, 4 * (i + 1) + k))
    fs += [(0, 3, 2, 1), (4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3)]
    _finish(_mesh('arc', vs, fs), mat if mat in MATS else tone(mat), smooth=False)


def flame(x, y, s=1.0, z=0.0, turn=0):
    """A carved flame: three tongues, one inside the other."""
    T = [(0.0, 0.0), (0.13, 0.02), (0.19, 0.12), (0.175, 0.22), (0.12, 0.31), (0.13, 0.41), (0.05, 0.36), (0.02, 0.47), (-0.02, 0.62),
         (-0.09, 0.47), (-0.10, 0.36), (-0.155, 0.40), (-0.165, 0.28), (-0.20, 0.17), (-0.15, 0.03)]
    with at((x, y, z), (0, 0, turn), s):
        for k, (q, m) in enumerate((('1', '#e8541c'), ('.70', '#ff9a26'), ('.42', '#ffe07a'))):
            q = float(q)
            cut([(a * q, b * q) for a, b in T], 0.07 + 0.035 * k, tone(m, 0.5), (0, -0.01 * k, 0.005), bevel=0.012)


def glow(x, y, z, power=18, col=(1, 0.50, 0.16), r=0.12):
    """Real light where a fire or a lamp is."""
    li = bpy.data.lights.new('glow', 'POINT')
    li.energy, li.color, li.shadow_soft_size = power, col, r
    ob = bpy.data.objects.new('glow', li)
    ob.location = (x, y, z)
    bpy.context.collection.objects.link(ob)


def tent(x, y, s=1.0, turn=0, cloth='#ecd3a0', trim='#b3301c', lit=True):
    """A ridge tent, its door to the front."""
    with at((x, y, 0), (0, 0, turn), s):
        d = 0.62
        for sx in (-1, 1):
            _finish(_mesh('side', [(sx * 0.40, -d / 2, 0), (sx * 0.40, d / 2, 0), (0, d / 2, 0.62), (0, -d / 2, 0.62)], [(0, 1, 2, 3)]), tone(cloth), smooth=False)
            for t in (0.22, 0.62):
                _finish(_mesh('stripe', [(sx * 0.405, -d / 2 + d * t, 0), (sx * 0.405, -d / 2 + d * (t + 0.18), 0), (0, -d / 2 + d * (t + 0.18), 0.632), (0, -d / 2 + d * t, 0.632)], [(0, 1, 2, 3)]), tone(trim), smooth=False)
        cut([(-0.40, 0), (0.40, 0), (0, 0.62)], 0.03, tone('#c08a54'), (0, -d / 2, 0), bevel=0.0)
        cut([(-0.17, 0), (0.17, 0), (0, 0.44)], 0.066, tone('#ffd873' if lit else '#3a2418', 0.5), (0, -d / 2 - 0.01, 0), bevel=0.0)
        for sx in (-1, 1):
            cut([(sx * 0.43, -0.01), (sx * 0.36, -0.01), (-sx * 0.035, 0.665), (sx * 0.03, 0.70)], 0.055, 'plank', (0, -d / 2 - 0.02, 0), bevel=0.006)
        ball(0.045, 'gold', (0, -d / 2 - 0.02, 0.70))
