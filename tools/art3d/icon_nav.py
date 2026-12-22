"""Icons: the five pages of the bottom bar. One family: each fills its square, each has one gold and
one red part, each is seen from a little above."""
import math

from form import _mesh, sweep
from iconkit import at, cut, disc, icon, line, star, stroke, torus
from iconparts import club, helmet, round_shield, small_castle, sword
from prim import _finish, ball, block, lathe, rod


@icon('nav_shop', 'nav', elev=14)
def nav_shop():
    # the counter
    block((0.90, 0.40, 0.32), 'plank', (0, 0, 0.16), bevel=0.015)
    for x in (-0.3, 0.0, 0.3):
        line([(x - 0.15, 0.02), (x - 0.15, 0.30)], 0.008, 'walnut', y=-0.201)
    block((1.00, 0.50, 0.065), 'oakx', (0, -0.01, 0.345), bevel=0.018)
    # goods: a melon, apples, a sack
    ball(0.105, 'leaf', (-0.27, -0.06, 0.46))
    for x, y, m in ((-0.06, -0.10, 'red'), (0.075, -0.08, 'orange'), (0.01, 0.02, 'red')):
        ball(0.080, m, (x, y, 0.44))
    lathe([(0.0, 0), (0.11, 0.01), (0.125, 0.08), (0.09, 0.15), (0.045, 0.185), (0.075, 0.225), (0, 0.22)], 'burlap', loc=(0.29, -0.06, 0.375), seg=28)
    # the dark inside, and the posts
    block((0.84, 0.03, 0.46), 'walnut', (0, 0.19, 0.60), bevel=0.0)
    for x in (-0.45, 0.45):
        rod(0.034, 0.84, 'beech', (x, -0.20, 0.44), seg=20)
    # the awning: seven stripes over a slope, each ending in a scallop
    n = 7
    W = 1.18
    w = W / n
    for i in range(n):
        x0 = -W / 2 + i * w
        m = 'red' if i % 2 == 0 else 'cream'
        prof = [(0.20, 1.075), (0.02, 1.045), (-0.18, 0.955), (-0.335, 0.825)]
        vs, fs = [], []
        k = 6
        for j in range(k + 1):
            x = x0 + w * j / k
            for y, z in prof:
                vs.append((x, y, z))
            u = 2 * j / k - 1
            vs.append((x, -0.345, 0.825 - 0.075 - 0.080 * math.sqrt(max(0.0, 1 - u * u))))
        q = len(prof) + 1
        for j in range(k):
            for a in range(q - 1):
                fs.append((j * q + a, j * q + a + 1, (j + 1) * q + a + 1, (j + 1) * q + a))
        ob = _mesh('stripe', vs, fs)
        s = ob.modifiers.new('t', 'SOLIDIFY')
        s.thickness, s.offset = 0.035, 0
        _finish(ob, m, bevel=0.0)
    rod(0.036, W + 0.04, 'gold', (0, 0.19, 1.085), rot=(0, math.pi / 2, 0), seg=20)
    for s in (-1, 1):
        ball(0.052, 'gold', (s * (W / 2 + 0.03), 0.19, 1.085))


@icon('nav_units', 'nav', elev=10)
def nav_units():
    for s in (-1, 1):
        with at((s * -0.50, 0.30, -0.58), (0, s * 44, 0)):
            club(1.46, 0.150)
    with at((0, -0.05, -0.06), s=0.92):
        helmet()


@icon('nav_battle', 'nav', elev=0)
def nav_battle():
    with at((0, 0.12, 0), s=1.0):
        round_shield(0.46, boss=None)
    for s in (-1, 1):
        with at((s * -0.285, -0.10 - 0.05 * (s > 0), -0.285), (0, s * 45, 0)):
            sword(0.86, 0.165, grip=0.17, guard=0.38, d=0.05)


@icon('nav_city', 'nav', elev=14)
def nav_city():
    small_castle()


@icon('nav_adventure', 'nav', elev=14, roll=4)
def nav_adventure():
    # the map: three folds of parchment, lying back a little
    P = [(-0.60, 0.03), (-0.20, -0.05), (0.20, 0.03), (0.60, -0.05)]
    vs, fs = [], []
    rows = 8
    for x, y in P:
        for j in range(rows + 1):
            z = -0.42 + 0.84 * j / rows
            vs.append((x, y, z))
    for i in range(3):
        for j in range(rows):
            a = i * (rows + 1) + j
            fs.append((a, a + rows + 1, a + rows + 2, a + 1))
    with at(rot=(-8, 0, 0)):
        ob = _mesh('map', vs, fs)
        s = ob.modifiers.new('t', 'SOLIDIFY')
        s.thickness, s.offset = 0.032, 0
        _finish(ob, 'parch', smooth=False, bevel=0.006)

        def on(x):
            for (x0, y0), (x1, y1) in zip(P, P[1:]):
                if x0 <= x <= x1:
                    return y0 + (y1 - y0) * (x - x0) / (x1 - x0) - 0.026
            return -0.03

        def lie(cut_fn, x):
            with at((x, on(x), 0)):
                cut_fn()
        # land and wood, in two flat greens; the road to the cross in red dashes
        for x, z, a, b, m in ((-0.40, 0.22, 0.15, 0.12, 'grassp'), (0.40, 0.24, 0.13, 0.10, 'grassp')):
            sl = math.degrees(math.atan2(0.08, 0.40)) * (-1 if x < 0 else -1)
            with at((x, on(x), z), (0, 0, sl)):
                cut([(a * math.cos(t) * (1 + 0.12 * math.sin(3 * t)), b * math.sin(t)) for t in [2 * math.pi * i / 24 for i in range(24)]], 0.012, m, bevel=0.0)
        road = [(-0.50, -0.26), (-0.36, -0.10), (-0.20, -0.02), (-0.06, 0.04), (0.06, 0.12)]
        for (x0, z0), (x1, z1) in zip(road, road[1:]):
            q0, q1 = 0.12, 0.72
            a = (x0 + (x1 - x0) * q0, z0 + (z1 - z0) * q0)
            b = (x0 + (x1 - x0) * q1, z0 + (z1 - z0) * q1)
            sweep([(a[0], on(a[0]), a[1]), (b[0], on(b[0]), b[1])], (0.012, 0.024), 'inkline', normal=(0, 1, 0), steps=1, seg=10)
        with at((0.20, -0.02, 0.21), (0, 0, 0)):
            for r in (45, -45):
                with at(rot=(0, r, 0)):
                    cut([(-0.036, -0.165), (0.036, -0.165), (0.036, 0.165), (-0.036, 0.165)], 0.05, 'red', bevel=0.012)
    # the compass: brass, a cream dial, a red and dark needle
    with at((0.33, -0.17, -0.25), (-10, 0, 0)):
        disc(0.275, 0.11, 'gold', edge=0.02)
        torus(0.245, 0.040, 'gold', (0, -0.055, 0), seg=56)
        disc(0.215, 0.02, 'paper', (0, -0.055, 0))
        for k in range(4):
            a = math.pi / 2 * k
            ball(0.020, 'inkline', (0.165 * math.cos(a), -0.068, 0.165 * math.sin(a)))
        with at((0, -0.085, 0), (0, 35, 0)):
            cut([(-0.055, 0), (0.055, 0), (0, 0.185)], 0.03, 'red', bevel=0.004)
            cut([(-0.055, 0), (0, -0.185), (0.055, 0)], 0.03, 'iron', bevel=0.004)
        ball(0.034, 'goldlite', (0, -0.105, 0))
        torus(0.055, 0.020, 'gold', (0, 0, 0.315), seg=24)
