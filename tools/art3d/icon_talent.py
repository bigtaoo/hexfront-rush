"""Icons: the talent tree - its entry, the banner of each of its three branches - and the four kinds
of troop.

The three banners are one picture with three colours and three emblems; the colour goes first (red
strikes, green holds, gold earns), as on every other page. The four kinds are bare tools leaning the
same way, one big shape on a stick each: a blade, a point, a knob, a leaf.
"""
import math

from form import sweep
from iconkit import at, coin, cut, icon, leaf, line, torus
from iconparts import sword
from iconprops import gonfalon
from iconstage import tone
from prim import ball, block, lathe, rod


@icon('in_talent', 'nav', elev=12)
def in_talent():
    # a mound, a trunk that parts in three, a round crown on each arm, a gold fruit in each crown
    lathe([(0, 0), (0.44, 0), (0.43, 0.05), (0.30, 0.12), (0, 0.15)], 'greendark', seg=48)
    sweep([(0, 0, 0.06), (0.01, 0, 0.30), (0, 0, 0.62), (0, 0, 0.86)], [(0.125, 0.115), (0.082, 0.08), (0.075, 0.07), (0.05, 0.05)], 'oak', seg=20)
    for s in (-1, 1):
        sweep([(s * 0.01, 0, 0.30), (s * 0.14, -0.01, 0.42), (s * 0.31, -0.02, 0.50), (s * 0.36, -0.02, 0.60)], [(0.072, 0.07), (0.064, 0.06), (0.056, 0.05), (0.045, 0.04)], 'oak', seg=18)
        sweep([(s * 0.05, 0, 0.10), (s * 0.17, -0.06, 0.09), (s * 0.27, -0.10, 0.045)], [(0.06, 0.06), (0.045, 0.045), (0.02, 0.02)], 'oak', seg=14)
    for x, z, r in ((-0.37, 0.70, 0.235), (0.37, 0.70, 0.235), (0.0, 1.05, 0.285)):
        ball(r, 'leafdark', (x, 0.05, z), scale=(1.12, 0.8, 0.96))
        for k, a in enumerate((200, 250, 300, 345, 20, 65, 115, 160)):
            c, q = math.cos(math.radians(a)), math.sin(math.radians(a))
            ball(r * 0.46, 'leaf' if k % 2 else 'greenp', (x + c * r * 0.80, -0.06, z + q * r * 0.66), scale=(1.1, 0.8, 0.95))
        ball(r * 0.66, 'leaf', (x, -0.09, z), scale=(1.1, 0.7, 0.9))
        ball(r * 0.53, 'gold', (x, -0.27, z - 0.02))
        with at((x, -0.27, z - 0.02 + r * 0.50)):
            leaf(0, 0, 40, r * 0.55, r * 0.30, 'greendark')


def _tilted(fn):
    with at((0, 0, 0), (0, 40, 0)):
        fn()


KIND = {'elev': 4, 'like': None}


@icon('cls_melee', **KIND)
def cls_melee():
    def axe():
        sweep([(0.02, 0, -0.62), (0.0, 0, -0.2), (0, 0, 0.60)], [(0.060, 0.052), (0.046, 0.044), (0.052, 0.046)], 'oak', seg=20)
        torus(0.050, 0.026, 'gold', (0.02, 0, -0.58), axis='z', seg=24)
        for z in (-0.36, -0.29, -0.22):
            torus(0.044, 0.024, 'leatherp', (0.004, 0, z), axis='z', seg=20)
        A = [(-0.10, 0.52), (-0.10, 0.26), (0.10, 0.27), (0.22, 0.16), (0.31, 0.02), (0.44, 0.20), (0.475, 0.39), (0.44, 0.58), (0.31, 0.76), (0.22, 0.62), (0.10, 0.51)]
        cut(A, 0.13, 'steel', bevel=0.02, steps=4)
        E = [(0.31, 0.02), (0.44, 0.20), (0.475, 0.39), (0.44, 0.58), (0.31, 0.76), (0.33, 0.58), (0.345, 0.39), (0.33, 0.20)]
        cut(E, 0.14, 'edge', bevel=0.03, steps=4)
        ball(0.052, 'gold', (0, -0.07, 0.39), scale=(1, 0.6, 1))
    _tilted(axe)


@icon('cls_ranged', **KIND)
def cls_ranged():
    def arrow():
        rod(0.042, 1.14, 'beech', (0, 0, -0.06), seg=20)
        cut([(0, 0.80), (0.175, 0.42), (0.055, 0.48), (-0.055, 0.48), (-0.175, 0.42)], 0.11, 'steel', bevel=0.022)
        cut([(0, 0.76), (0.028, 0.52), (-0.028, 0.52)], 0.14, 'edge', bevel=0.010)
        torus(0.052, 0.026, 'gold', (0, 0, 0.42), axis='z', seg=24)
        for s in (-1, 1):
            cut([(s * 0.02, -0.18), (s * 0.19, -0.34), (s * 0.19, -0.70), (s * 0.02, -0.56)], 0.06, 'red', bevel=0.012)
            for k in (0, 1):
                line([(s * 0.03, -0.32 - k * 0.12), (s * 0.18, -0.455 - k * 0.12)], 0.008, 'reddark', y=-0.032)
        ball(0.052, 'gold', (0, 0, -0.65))
    _tilted(arrow)


@icon('cls_heavy', **KIND)
def cls_heavy():
    def big():
        lathe([(0, -0.62), (0.055, -0.62), (0.062, -0.58), (0.050, -0.52), (0.055, -0.20), (0.130, 0.12), (0.205, 0.42), (0.200, 0.58), (0.13, 0.69), (0, 0.72)], 'oak', seg=40)
        for z, r in ((0.12, 0.135), (0.55, 0.205)):
            torus(r, 0.030, 'iron', (0, 0, z), axis='z', seg=36)
        for z, r, ph in ((0.26, 0.170, 0.3), (0.42, 0.205, 0.8)):
            for k in range(6):
                a = k * math.pi / 3 + ph
                with at((r * math.cos(a), r * math.sin(a), z), (0, 90, math.degrees(a))):
                    lathe([(0.058, 0), (0.045, 0.035), (0, 0.125)], 'edge', seg=16)
        for z in (-0.42, -0.35, -0.28):
            torus(0.050, 0.024, 'leatherp', (0, 0, z), axis='z', seg=20)
        torus(0.055, 0.026, 'gold', (0, 0, -0.58), axis='z', seg=24)
    _tilted(big)


@icon('cls_support', **KIND)
def cls_support():
    def staff():
        P = [(0.0, 0, -0.66), (0.012, 0, -0.25), (0.0, 0, 0.12)]
        sweep(P, [(0.044, 0.044), (0.044, 0.044), (0.052, 0.050)], 'oak', seg=20)
        torus(0.055, 0.028, 'gold', (0, 0, 0.06), axis='z', seg=24)
        torus(0.048, 0.024, 'gold', (0, 0, -0.58), axis='z', seg=24)
        # one great leaf, and a small one that opens beside it
        for x, z, a, ln, w, m, d in ((0, 0.06, 93, 0.72, 0.42, 'leaf', 0.10), (0.02, -0.06, 28, 0.36, 0.22, 'greenp', 0.07), (-0.02, -0.16, 158, 0.30, 0.19, 'greenp', 0.07)):
            leaf(x, z, a, ln, w, m, y=-0.02, d=d)
        line([(0, 0.10), (-0.022, 0.62)], 0.016, 'greendark', y=-0.115)
    _tilted(staff)


BRANCH = {'use': 'badge', 'elev': 6}


@icon('tl_attack', **BRANCH)
def tl_attack():
    gonfalon('tile')
    with at((0, -0.075, -0.15), s=0.92):
        sword(0.60, 0.200, 0.20, 0.46)


@icon('tl_defense', **BRANCH)
def tl_defense():
    gonfalon('greenp')
    w, h = 0.50, 0.32
    with at((0, -0.075, -0.20)):
        P = [(-w / 2, 0), (w / 2, 0)]
        m = 0.125
        top = [(w / 2, h + m), (w / 2 - m, h + m), (w / 2 - m, h), (m / 2, h), (m / 2, h + m), (-m / 2, h + m), (-m / 2, h), (-w / 2 + m, h), (-w / 2 + m, h + m), (-w / 2, h + m)]
        cut(P + top, 0.11, 'stonelite', bevel=0.018)
        block((w + 0.05, 0.13, 0.05), 'stonep', (0, 0, h - 0.01), bevel=0.012)
        block((w + 0.05, 0.13, 0.05), 'stonep', (0, 0, 0.0), bevel=0.012)
        for z in (0.12, 0.21):
            line([(-w / 2 + 0.01, z), (w / 2 - 0.01, z)], 0.009, 'walnut', y=-0.058, steps=1)
        for x, a, b in ((-0.08, 0.03, 0.12), (0.12, 0.03, 0.12), (-0.15, 0.12, 0.21), (0.03, 0.12, 0.21), (0.18, 0.12, 0.21), (-0.08, 0.21, 0.28), (0.12, 0.21, 0.28)):
            line([(x, a), (x, b)], 0.009, 'walnut', y=-0.058, steps=1)


@icon('tl_economy', **BRANCH)
def tl_economy():
    gonfalon(tone('#c67a12', 0.6), trim='goldlite')
    coin(0.245, 0.10, 'gold', (0, -0.085, 0.045))
