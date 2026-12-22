"""Icons: the hard road (elite levels) - its entry and its banner.

A skull on red, carved in the pale beech of the frames. The banner is the one stormy picture of the
interface; the storm is violet-brown and ember, never blue.
"""
import math
import random

from form import _mesh, sweep
from icon_scenes import BANNER, W, country
from iconkit import MATS, at, cut, icon, paint, srgb, torus
from iconplaces import castle, pine, rock, way
from iconprops import skull
from iconstage import cloud, flame, glow, hexfield, tone
from prim import _finish, ball, block, lathe, rod

STORM = ('#2c1a20', '#40252b', '#5b3234', '#7c4236', '#a75f3c')


def flag_board(w, h, x0, z1, mat, amp=0.05, bite=0.26, thick=0.045):
    """A flying flag with a swallow tail; returns the y of its middle, where an emblem sits."""
    n, m = 26, 12

    def wave(x):
        return -amp * math.sin(math.pi * x / w * 1.25)
    vs, fs = [], []
    for i in range(n + 1):
        for j in range(m + 1):
            v = j / m
            x = i / n * (w - bite * (1 - abs(2 * v - 1)))
            vs.append((x0 + x, wave(x), z1 - h * v + 0.03 * math.sin(x * 5.0)))
    for i in range(n):
        for j in range(m):
            a = i * (m + 1) + j
            fs.append((a, a + 1, a + m + 2, a + m + 1))
    ob = _mesh('flag', vs, fs)
    s = ob.modifiers.new('t', 'SOLIDIFY')
    s.thickness, s.offset = thick, 0
    _finish(ob, mat, bevel=0.0)
    return wave(w / 2)


@icon('in_elite', 'nav', elev=8)
def in_elite():
    x0 = -0.50
    rod(0.052, 1.26, 'beech', (x0, 0, 0.03), seg=24)
    lathe([(0, 0), (0.078, 0.02), (0.078, 0.06), (0.045, 0.09), (0.115, 0.17), (0, 0.36)], 'steel', (x0, 0, 0.64), seg=4)
    ball(0.072, 'iron', (x0, 0, -0.62))
    flag_board(1.18, 0.98, x0 + 0.03, 0.60, 'tile')
    for z in (0.56, -0.34):
        torus(0.060, 0.028, 'gold', (x0, 0, z), axis='z', seg=24)
    with at((x0 + 0.52, -0.10, 0.14), s=0.96):
        skull()


def bolt(x, z, s=1.0, y=2.0, flip=1, col='#ffe9a6'):
    """A flash: three steps down, thinning."""
    P = [(0.02, 0.62), (0.17, 0.60), (0.07, 0.30), (0.19, 0.31), (0.03, -0.02), (0.13, 0.0), (-0.09, -0.46), (-0.015, -0.12), (-0.11, -0.13), (-0.01, 0.17), (-0.13, 0.16)]
    with at((x, y, z), s=s):
        cut([(flip * a, b) for a, b in (P if flip > 0 else P[::-1])], 0.03, tone(col), bevel=0.0)


def crag(rows, mat='stonedark', seed=3):
    """A crag as steps of rough blocks: rows of (x, y, r, height)."""
    rnd = random.Random(seed)
    for x, y, r, h in rows:
        n = 7
        A = [2 * math.pi * (i + rnd.uniform(-.2, .2)) / n for i in range(n)]
        R = [r * rnd.uniform(0.88, 1.10) for _ in A]
        vs = [(x + q * 1.16 * math.cos(a), y + q * 1.16 * math.sin(a), 0) for a, q in zip(A, R)]
        vs += [(x + q * 0.86 * math.cos(a), y + q * 0.86 * math.sin(a), h + rnd.uniform(-.015, .015)) for a, q in zip(A, R)]
        fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))]
        _finish(_mesh('crag', vs, fs), mat, smooth=False, bevel=0.02)


@icon('bn_elite', 'banner', **{**BANNER, 'frame': (W, 0.0, 0.62), 'ambient': 0.44, 'key': 1.75})
def bn_elite():
    country(STORM, sunx=None, tiles='#3f3a22', hill=('#4d2f30', '#3c2628'), clouds=(), field=False)
    for x, z, s, c in ((-2.1, 0.86, 1.25, '#6d4a48'), (-1.15, 0.98, 1.0, '#59393b'), (-0.2, 0.92, 1.1, '#6d4a48'), (1.95, 0.88, 1.2, '#6d4a48'), (2.55, 0.62, .9, '#7d564d'), (-2.55, 0.52, .8, '#7d564d')):
        cloud(x, z - 0.32, s, y=2.05, col=c)
    bolt(-1.42, 0.28, 0.92)
    bolt(1.98, 0.26, 0.72, flip=-1)
    hexfield(-2.9, 2.9, -2.9, 1.35, r=0.40, cols=('#55552c', '#4b4c28', '#5e5a30', '#5a4229'), weights=(4, 4, 3, 3), seed=6)
    way([(-1.9, -2.4, 0.24), (-1.5, -1.5, 0.22), (-0.75, -1.12, 0.19), (-0.25, -0.80, 0.17), (0.28, -0.62, 0.15), (0.36, -0.30, 0.13)], mat=tone('#6b5140'), edge=tone('#33241c'), z=0.024)
    crag(((0.40, 0.48, 0.98, 0.20), (0.40, 0.52, 0.80, 0.38), (-0.50, 0.30, 0.34, 0.30), (1.30, 0.34, 0.32, 0.26), (1.02, -0.10, 0.22, 0.14)))
    for k, c in (('stonelite', '#8d7a6c'), ('stonep', '#6d5c52'), ('stonelite2', '#a08c7b')):
        MATS[k] = paint('dark' + k, srgb(c), rough=0.62)
    MATS['lamp'] = paint('fire', srgb('#ffb13c'), rough=0.5)
    b = MATS['lamp'].node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = srgb('#ff9a2a')
    b.inputs['Emission Strength'].default_value = 1.6
    with at((0.40, 0.48, 0.37), (0, 0, -14), 0.60):
        castle(roof='reddark', flag='red')
    for x, y, s in ((-0.52, 0.24, .50), (1.32, 0.28, .46)):                  # red flags on the outer rocks
        with at((x, y, 0.28), s=s):
            rod(0.036, 0.98, 'walnutw', (0, 0, 0.49), seg=14)
            ball(0.06, 'gold', (0, 0, 1.0))
            flag_board(0.60, 0.40, 0.02, 0.94, 'red', amp=0.06, bite=0.18)
    for x, y, s in ((0.02, -0.34, .42), (0.72, -0.40, .42)):
        flame(x, y, s, 0.06)
        glow(x, y - 0.12, 0.26, 7)
    glow(0.40, -0.10, 0.75, 5, (1, 0.62, 0.25))
    for x, y, s in ((-2.45, 0.3, .66), (-2.0, 0.75, .58), (-1.55, 0.35, .6), (-1.0, 0.95, .5), (2.05, 0.6, .60), (2.5, 0.2, .66), (1.95, -0.25, .52), (-2.2, -0.7, .62)):
        pine(x, y, s, (tone('#39431f'), tone('#2f381b')), z=0.01)
    for x, y, r in ((-1.75, -0.55, .14), (1.55, -0.75, .13), (1.75, -0.65, .08), (-0.9, -0.55, .10)):
        rock(r, (x, y, 0.04), 'stonedark', 5)
