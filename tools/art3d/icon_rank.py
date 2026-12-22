"""Icons: the sixteen arena badges and the avatar frames they pay out.

A tier is read from its silhouette first (bare shield, small wings, laurel, crossed swords, large
wings, great crown) and its metal second; the step inside a tier is the number of studs on the shield.
"""
import math

from iconkit import MATS, _faceted, at, crown, cut, disc, hollow, icon, jewel, laurel, leaf, line, rrect, star, stroke, torus
from iconparts import heater, seal, sparkle, sword, wing
from prim import ball, block

# ---------------------------------------------------------------- the badges


def studs(n, mat, rim, y=-0.12, r=0.088, z=0.02):
    """One in the middle, two abreast, three in a triangle: the count has to survive 40 px."""
    P = {1: [(0, 0.0)], 2: [(-0.135, 0.0), (0.135, 0.0)], 3: [(-0.135, 0.095), (0.135, 0.095), (0, -0.135)]}[n]
    for x, dz in P:
        torus(r, 0.022, rim, (x, y, z + dz), seg=32)
        ball(r * 0.98, mat, (x, y, z + dz), scale=(1, 0.62, 1))


def shield(rim, field, fold, s=1.0):
    """The heater: a broad metal border, the field sunk inside it, its left half in the light."""
    P = heater()
    with at((0, 0, 0), s=s):
        cut(P, 0.10, rim, bevel=0.034, steps=0)
        q = [(x * 0.80, z * 0.80 - 0.004) for x, z in P]
        cut(q, 0.05, field, (0, -0.045, 0), bevel=0.012)
        right = [(x, z) for x, z in q if x >= 0]
        cut(right, 0.05, fold, (0, -0.047, 0), bevel=0.012)
        for x, z in ((-0.335, 0.375), (0.335, 0.375), (0, 0.405), (0, -0.445)):
            ball(0.020, rim, (x, -0.055, z))


def facet_shield(rim='silver'):
    """The diamond tier's shield: the same outline cut out of one violet stone."""
    P = [(0, 0.46), (0.345, 0.44), (0.385, 0.16), (0.355, -0.08), (0.24, -0.31), (0, -0.50),
         (-0.24, -0.31), (-0.355, -0.08), (-0.385, 0.16), (-0.345, 0.44)]
    n = len(P)
    vs = [(x * 0.93, -0.04, z * 0.93) for x, z in P] + [(x * 0.60, -0.15, z * 0.60 + 0.01) for x, z in P]
    fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n)), tuple(range(n - 1, -1, -1))]
    _faceted(vs, fs, 'amethyst', lo=0.20, hi=1.14)
    cut(heater(), 0.07, rim, (0, 0.0, 0), bevel=0.024)
    line([(x * 0.965, z * 0.965) for x, z in heater()], 0.030, rim, y=-0.055, closed=True, steps=1)


def _bronze(n):
    shield('bronze', 'bronzedark', 'bronzedark')
    studs(n, 'goldlite', 'bronze')


def _silver(n):
    for s in (1, -1):
        with at((s * 0.30, 0.07, 0.10), s=(s, 1, 1)):
            wing(0.44, 4, ('silver', 'edge'), w=0.135, spread=(52, -6), root=None)
    shield('silver', 'steel', 'steel')
    studs(n, 'goldlite', 'edge')


def _gold(n):
    laurel(0.560, 14, 142, 6, 0.215, 0.130, ('leaf', 'greenp'), y=0.05, stem='leafdark')
    shield('goldlite', 'gold', 'gold', 1.06)
    studs(n, 'ruby', 'goldlite')


def _platinum(n):
    for s in (1, -1):
        with at((-s * 0.40, 0.10, -0.46), (0, s * 41, 0)):
            sword(L=1.02, w=0.15, grip=0.16, guard=0.32, hilt='gold', wrap='reddark')
    shield('platinum', 'platinumdark', 'platinumdark')
    studs(n, 'white', 'platinum')


def _diamond(n):
    for s in (1, -1):
        with at((s * 0.33, 0.07, 0.06), s=(s, 1, 1)):
            wing(0.76, 6, ('edge', 'silver'), w=0.185, spread=(66, -14), root=None)
    with at(s=1.22):
        facet_shield('gold')
        studs(n, 'goldlite', 'gold', y=-0.165, r=0.082)


for _t, _fn in (('bronze', _bronze), ('silver', _silver), ('gold', _gold), ('platinum', _platinum), ('diamond', _diamond)):
    for _k in (3, 2, 1):
        icon(f'tier_{_t}_{_k}', use='badge', elev=5, like=f'tier_{_t}_1' if _k != 1 else None,
             pad=0.09 if _t == 'bronze' else 0.03)(lambda fn=_fn, n=4 - _k: fn(n))


@icon('tier_king', use='badge', elev=8)
def tier_king():
    for s in (1, -1):
        with at((-s * 0.36, 0.12, -0.44), (0, s * 40, 0)):
            sword(L=0.78, w=0.13, grip=0.14, guard=0.28, hilt='gold', wrap='reddark')
    laurel(0.56, 16, 104, 5, 0.215, 0.12, ('goldlite', 'gold'), y=0.05, stem='golddark')
    shield('gold', 'red', 'reddark')
    star(0.215, 'goldlite', (0, -0.085, -0.03), h=0.09)
    with at((0, -0.08, 0.37)):
        crown(0.33, 0.43)


# ---------------------------------------------------------------- the frames
# A frame lies over a square portrait: its window is the same in all of them, and what tells them
# apart sits on the border and outside it.
VIEW = {'use': 'badge', 'elev': 0, 'frame': (1.36, 0, 0.0)}
O, I = 0.555, 0.425


def border(mat, inlay=None, bead=None, edge=None, o=O, i=I, r=0.13):
    hollow(rrect(2 * o, 2 * o, r + 0.05), rrect(2 * i, 2 * i, r - 0.03), 0.10, mat, bevel=0.030)
    m = (o + i) / 2
    if inlay:
        line(rrect(2 * m, 2 * m, r), 0.022, inlay, y=-0.050, closed=True, seg=10, steps=1)
    line(rrect(2 * i + 0.012, 2 * i + 0.012, r - 0.02), 0.013, edge or mat, y=-0.048, closed=True, seg=10, steps=1)
    if bead:
        for sx in (-1, 1):
            for sz in (-1, 1):
                ball(0.030, bead, (sx * (m - 0.01), -0.06, sz * (m - 0.01)))


def corner(mat, a=0.27, t=0.05, y=-0.065, w=0.105):
    """Four metal corners over the border, a little proud of it."""
    for sx in (-1, 1):
        for sz in (-1, 1):
            e = O + 0.030
            P = [(0, -0.075), (-0.022, -0.022), (-0.075, 0), (-a, 0), (-a + 0.035, -w), (-w - 0.045, -w), (-w, -w - 0.045), (-w, -a + 0.035), (0, -a)]
            P = [(sx * (e + x), sz * (e + z)) for x, z in P]
            cut(P, t, mat, (0, y, 0), bevel=0.014)


@icon('rw_frame_0', **VIEW)
def frame_silver():
    border('silver', 'steel', edge='edge')
    corner('silver')
    for s in (1, -1):                       # two small wings over the upper corners, clear of the window
        with at((s * 0.385, -0.13, 0.475), s=(s, 1, 1)):
            wing(0.235, 3, ('white', 'edge'), w=0.085, spread=(38, -34), root='goldlite')
    studs_top('goldlite', 'silver')


def studs_top(mat, rim, z=0.0):
    for sz in (1, -1):
        torus(0.058, 0.018, rim, (0, -0.075, sz * 0.49 + z), seg=28)
        ball(0.056, mat, (0, -0.075, sz * 0.49 + z), scale=(1, 0.6, 1))


@icon('rw_frame_1', **VIEW)
def frame_gold():
    border('gold', 'golddark', edge='goldlite')
    laurel(0.595, 14, 150, 9, 0.150, 0.095, ('leaf', 'greenp'), y=-0.085, stem='leafdark')
    jewel(0.085, 0.085, 'rubyg', (0, -0.115, -0.53), h=0.05, w=0.020, rim='goldlite')


@icon('rw_frame_2', **VIEW)
def frame_platinum():
    border('platinum', 'platinumdark', edge='white')
    corner('platinum', a=0.26)
    for sx in (-1, 1):
        for sz in (-1, 1):
            torus(0.050, 0.016, 'platinum', (sx * 0.505, -0.095, sz * 0.505), seg=28)
            ball(0.048, 'white', (sx * 0.505, -0.095, sz * 0.505), scale=(1, 0.6, 1))
    for a in range(4):
        with at((0, 0, 0), (0, 90 * a, 0)):
            for x, q in ((0, 0.135), (-0.125, 0.075), (0.125, 0.075)):
                with at((x, -0.075, 0.49), (0, 45, 0)):
                    cut(rrect(q, q, 0.01), 0.06, 'goldlite', bevel=0.018)


@icon('rw_frame_3', **VIEW)
def frame_diamond():
    for s in (1, -1):
        with at((s * 0.47, 0.05, 0.22), s=(s, 1, 1)):
            wing(0.205, 4, ('white', 'edge'), w=0.120, spread=(44, -50), root=None)
    border('gold', 'golddark', edge='goldlite')
    for a in range(4):
        with at((0, 0, 0), (0, 90 * a, 0)):
            jewel(0.115, 0.075, 'amethyst', (0, -0.075, 0.49), h=0.06, w=0.018, rim='goldlite', n=8)
    for sx in (-1, 1):
        for sz in (-1, 1):
            jewel(0.085, 0.085, 'amethyst', (sx * 0.475, -0.075, sz * 0.475), h=0.06, w=0.018, rim='goldlite')


@icon('rw_frame_4', **VIEW)
def frame_king():
    border('red', 'gold', edge='goldlite')
    line(rrect(2 * O - 0.02, 2 * O - 0.02, 0.16), 0.026, 'gold', y=-0.02, closed=True, seg=12, steps=1)
    corner('gold')
    for sx in (-1, 1):
        for sz in (-1, 1):
            ball(0.032, 'ruby', (sx * 0.520, -0.095, sz * 0.520), scale=(1, 0.6, 1))
    jewel(0.090, 0.070, 'rubyg', (0, -0.075, -0.49), h=0.06, w=0.020, rim='goldlite')
    with at((0, -0.12, 0.385), (6, 0, 0)):
        crown(0.165, 0.205)


@icon('rw_frame_5', **VIEW)
def frame_first():
    # the first purchase: a present's wrapping - red, a gold ribbon round each side, the bow on top
    from iconparts import bow
    border('red', edge='goldlite')
    for a in range(4):
        with at((0, 0, 0), (0, 90 * a, 0)):
            block((0.115, 0.13, 0.15), 'gold', (0, -0.01, 0.49), bevel=0.018)
    for sx in (-1, 1):
        for sz in (-1, 1):
            star(0.085, 'goldlite', (sx * 0.475, -0.065, sz * 0.475), h=0.05)
    bow(0.60, (0, -0.10, 0.475), 'gold')


@icon('rw_frame_6', **VIEW)
def frame_pass():
    # the season pass: green enamel, ticket bites at the sides, a gold castle top over it
    border('greenp', edge='goldlite')
    line(rrect(2 * O - 0.02, 2 * O - 0.02, 0.16), 0.024, 'gold', y=-0.02, closed=True, seg=12, steps=1)
    for i in range(-2, 3):
        block((0.082, 0.11, 0.10), 'gold', (i * 0.112, -0.02, 0.592), bevel=0.014)
    block((0.55, 0.13, 0.055), 'gold', (0, -0.02, 0.527), bevel=0.012)
    for s in (-1, 1):
        for z in (-0.20, 0.0, 0.20):
            with at((s * 0.49, -0.06, z), (0, 45, 0)):
                cut(rrect(0.070, 0.070, 0.008), 0.05, 'goldlite', bevel=0.014)
    seal(0.150, (0, -0.10, -0.50))


@icon('rw_frame_7', **VIEW)
def frame_commander():
    # commander thirty: a carved oak frame with iron corners, green oak leaves and a gold star
    border('oak', 'walnut', edge='gold')
    corner('iron')
    for sx in (-1, 1):
        for sz in (-1, 1):
            ball(0.026, 'goldlite', (sx * 0.525, -0.095, sz * 0.525), scale=(1, 0.6, 1))
    for s in (1, -1):
        for a, ln in ((8, 0.30), (38, 0.24), (-22, 0.24)):
            leaf(s * 0.03, 0.49, a if s > 0 else 180 - a, ln, 0.105, 'greenp' if a == 8 else 'leaf', y=-0.075 - 0.01 * (a == 8))
    star(0.165, 'goldlite', (0, -0.155, 0.50), h=0.09)
