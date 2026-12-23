"""Icons: the relics - the shard they are forged from, the five of them, the page's entry, the back
of their card.

What makes a relic one: a violet stone somewhere on it (amethyst, as the shard is). The five are told
apart by outline alone: a flag, a cup, a standing stone, a beam with a ram's head, a horn.
"""
import math

import iconkit
from form import _mesh, sweep
from icon_cards import CARD, back_face
from iconkit import MATS, at, coin, cut, disc, icon, jewel, star, torus
from iconstage import tone
from iconprops import chalice, claw_ring, crystal, cushion
from prim import _finish, ball, lathe, rod

RELIC = {'use': 'badge', 'elev': 12}


@icon('rw_shard', elev=10)
def rw_shard():
    with at((0.02, 0, -0.05), (0, 15, 0)):
        with at((0, 0, 0.12), (0, 0, 18)):
            crystal(0.30, 0.92, n=6, seed=4, foot=0.80)
        with at((-0.25, -0.05, 0.16), (0, -17, 0)):
            crystal(0.135, 0.44, n=5, seed=9, foot=0.8)
        # the clasp: a cup with claws, the ring it hangs by underneath
        lathe([(0, -0.02), (0.10, -0.02), (0.24, 0.07), (0.285, 0.18), (0.25, 0.20), (0, 0.17)], 'gold', seg=48)
        claw_ring(0.285, 0.19, n=5, up=0.20, w=0.040, phase=-62)
        torus(0.075, 0.028, 'golddark', (0, 0, -0.085), axis='y', seg=28)


@icon('rw_relic_1', **RELIC)
def rw_relic_1():
    rod(0.050, 1.34, 'beech', (-0.40, 0, 0.03), seg=24)
    lathe([(0, 0), (0.080, 0.02), (0.080, 0.07), (0.045, 0.10), (0.125, 0.19), (0, 0.42)], 'gold', (-0.40, 0, 0.68), seg=4)
    ball(0.075, 'gold', (-0.40, 0, -0.66))
    n, m = 26, 12
    w, h, z1 = 1.24, 0.90, 0.62

    def wave(u):
        return 0.085 * math.sin(u * 5.2 + 0.3) * (0.25 + u)
    # a wide field, a swallow tail cut into its last third
    vs, fs = [], []
    for i in range(n + 1):
        u = i / n
        for j in range(m + 1):
            v = j / m
            cutin = 0.30 * (1 - abs(2 * v - 1))
            x = u * (w - cutin * w)
            vs.append((-0.37 + x, wave(x / w) - 0.02, z1 - h * v + 0.035 * math.sin(x * 5.0)))
    for i in range(n):
        for j in range(m):
            a = i * (m + 1) + j
            fs.append((a, a + 1, a + m + 2, a + m + 1))
    ob = _mesh('flag', vs, fs)
    s = ob.modifiers.new('t', 'SOLIDIFY')
    s.thickness, s.offset = 0.04, 0
    _finish(ob, 'tile', bevel=0.0)
    for v in (0.055, 0.945):
        P = []
        for i in range(14):
            x = i / 13 * (w - 0.30 * (1 - abs(2 * v - 1)) * w) * 0.985
            P.append((-0.37 + x, wave(x / w) - 0.045, z1 - h * v + 0.035 * math.sin(x * 5.0)))
        sweep(P, (0.046, 0.024), 'gold', normal=(0, 1, 0), seg=10, steps=1)
    with at((0.05, -0.11, 0.21), (0, 0, 8)):
        star(0.29, 'gold', h=0.08, back=0.03)
        jewel(0.115, 0.115, 'amethyst', (0, -0.080, 0), h=0.055, w=0.022, rim='goldlite')
    for z in (0.60, -0.26):
        torus(0.062, 0.028, 'gold', (-0.40, 0, z), axis='z', seg=24)


@icon('rw_relic_2', **RELIC)
def rw_relic_2():
    chalice()
    # it never runs dry: coins over the brim
    for i, (x, y, z, a, b) in enumerate(((-0.17, -0.10, 1.05, 62, -14), (0.16, -0.12, 1.06, 58, 18), (0.0, 0.06, 1.13, 50, 4), (-0.20, 0.12, 1.10, 40, -24), (0.23, 0.12, 1.12, 42, 20))):
        with at((x, y, z), (-a, b, 0)):
            coin(0.165, 0.055, mark='')


@icon('rw_relic_3', **RELIC)
def rw_relic_3():
    lathe([(0, 0), (0.50, 0), (0.52, 0.05), (0.46, 0.12), (0, 0.14)], 'stonedark', seg=9)
    P = [(-0.37, 0.06), (0.37, 0.06), (0.42, 0.45), (0.405, 0.80)] + [(0.405 * math.cos(t), 0.80 + 0.38 * math.sin(t)) for t in [math.pi * i / 14 for i in range(1, 14)]] + [(-0.405, 0.80), (-0.42, 0.45)]
    cut(P, 0.50, tone('#a8977c', 0.62), bevel=0.11)
    jewel(0.085, 0.085, 'amethyst', (0, -0.27, 0.985), h=0.05, w=0.024, rim='golddark')
    # the face cut into it: one brow running into the nose, two eyes that glow, a straight mouth
    with at((0, -0.245, 0)):
        cut([(-0.31, 0.80), (-0.27, 0.90), (0, 0.83), (0.27, 0.90), (0.31, 0.80), (0.085, 0.71), (0.10, 0.44), (-0.10, 0.44), (-0.085, 0.71)], 0.13, tone('#c9b795', 0.62), bevel=0.030)
        for s in (-1, 1):
            cut([(s * 0.10, 0.70), (s * 0.27, 0.755), (s * 0.27, 0.60), (s * 0.12, 0.58)], 0.06, 'opening', (0, -0.005, 0), bevel=0.01)
            ball(0.062, 'amethyst3', (s * 0.188, -0.045, 0.655), scale=(1.15, 0.6, 0.85))
        cut([(-0.17, 0.35), (0.17, 0.35), (0.14, 0.27), (-0.14, 0.27)], 0.06, 'opening', bevel=0.012)
    # moss on its crown and at its foot
    for x, y, z, r in ((-0.20, -0.06, 1.10, .13), (0.02, -0.09, 1.165, .15), (0.21, -0.02, 1.09, .11)):
        ball(r, 'greenp', (x, y, z), scale=(1.25, 1.0, 0.52))
    for x, y, r in ((-0.42, -0.22, .12), (0.40, -0.25, .10)):
        ball(r, 'greenp', (x, y, 0.13), scale=(1.2, 1.0, 0.8))


def ram_head(mat='bronze', horn='goldlite'):
    """The metal head of a ram, looking along -y: a wedge of a face between two curled horns."""
    sweep([(0, 0.18, 0.05), (0, -0.05, 0.06), (0, -0.27, -0.06), (0, -0.44, -0.18)], [(0.27, 0.28), (0.265, 0.28), (0.180, 0.185), (0.135, 0.120)], mat, normal=(1, 0, 0), seg=24, steps=6)
    ball(0.140, mat, (0, -0.44, -0.185), scale=(1.0, 0.62, 0.82))
    for s in (-1, 1):
        ball(0.046, 'opening', (s * 0.190, -0.215, 0.085))
        ball(0.022, 'opening', (s * 0.058, -0.525, -0.165))
        P, R = [], []
        for i in range(15):
            t = i / 14
            a = math.radians(105 - 395 * t)
            q = 0.34 * (1 - 0.60 * t)
            P.append((s * (0.10 + 0.27 * min(1, t * 2.0) ** 0.8 + 0.06 * t), 0.02 - 0.04 * t - q * 0.95 * math.cos(a) * -1, -0.005 + q * math.sin(a)))
            R.append((0.128 * (1 - 0.66 * t),) * 2)
        sweep(P, R, horn, seg=14, steps=3)
        ball(R[-1][0], horn, P[-1])
    # the wool between the horns, in five curls
    for x, y, z, r in ((0, -0.17, 0.235, .085), (-0.10, -0.12, 0.25, .08), (0.10, -0.12, 0.25, .08), (-0.05, -0.02, 0.28, .09), (0.06, -0.02, 0.28, .09)):
        ball(r, 'cream', (x, y, z))


@icon('rw_relic_4', **{**RELIC, 'elev': 16})
def rw_relic_4():
    with at((0, 0, 0), (0, 0, 30)):
        with at((0, 0.10, 0), (90, 0, 0)):
            lathe([(0, 0), (0.225, 0), (0.225, -1.05), (0, -1.05)][::-1], 'oakx', seg=40)
        for y in (0.22, 0.62, 1.00):
            torus(0.232, 0.038, 'iron', (0, y, 0), axis='y', seg=40)
        torus(0.255, 0.050, 'gold', (0, 0.12, 0), axis='y', seg=40)
        ram_head()
        with at((0, -0.285, 0.150), (-52, 0, 0)):
            jewel(0.082, 0.082, 'amethyst', (0, 0, 0), h=0.05, w=0.024, rim='gold')


@icon('rw_relic_5', **RELIC)
def rw_relic_5():
    n = 18
    P, R = [], []
    for i in range(n + 1):
        t = i / n
        a = math.radians(205 + 172 * t)
        q = 0.50 + 0.06 * t
        P.append((q * math.cos(a) * 1.02, 0.0, q * math.sin(a) * 0.92))
        r = 0.050 + 0.175 * t ** 1.25
        R.append((r, r))

    def tube(i0, i1, mat, grow=1.0):
        sweep(P[i0:i1 + 1], [(a * grow, b * grow) for a, b in R[i0:i1 + 1]], mat, seg=32, steps=2)
    tube(0, n, 'cream')
    tube(0, 2, 'gold', 1.18)                      # mouthpiece
    tube(6, 7, 'gold', 1.13)
    tube(12, 13, 'gold', 1.10)
    tube(16, n, 'gold', 1.10)
    ball(0.075, 'goldlite', P[0])
    # the bell, open towards the upper right
    d = [P[-1][k] - P[-2][k] for k in (0, 2)]
    ang = math.degrees(math.atan2(d[0], d[1]))
    with at(P[-1], (0, ang, 0)):
        lathe([(0.24, -0.03), (0.285, 0.05), (0.295, 0.09), (0.265, 0.095), (0.21, 0.02), (0, -0.05)], 'gold', seg=48)
        lathe([(0.245, 0.07), (0.20, 0.01), (0, -0.03)], 'opening', seg=40)
    x, _, z = P[9]
    with at((x + 0.0, -0.128, z)):
        jewel(0.090, 0.090, 'amethyst', (0, 0, 0), h=0.055, w=0.026, rim='gold')
    # the cord
    sweep([(P[6][0], -0.02, P[6][2] + 0.09), (-0.20, 0.02, 0.10), (0.02, 0.03, 0.22), (0.24, 0.02, 0.06), (P[12][0], -0.02, P[12][2] + 0.13)], 0.034, 'tile', seg=12, steps=8)


@icon('in_relics', 'nav', elev=16)
def in_relics():
    cushion(1.16, 0.80, 0.34)
    with at((0, 0, 0.27), s=0.90):
        chalice()


@icon('card_back_relic', **CARD)
def card_back_relic():
    MATS['plank'] = iconkit.grain('violetwood', '#5c3580', '#3f2160', 2)
    MATS['walnut'] = iconkit.paint('violetlath', iconkit.srgb('#7d4fa6'), rough=0.5, coat=0.2)
    back_face()
    disc(0.245, 0.05, 'violetdark', (0, 0.0, 0), dome=0.012)
    torus(0.245, 0.026, 'gold', (0, -0.022, 0))
    torus(0.200, 0.007, 'goldlite', (0, -0.040, 0))
    with at((0, -0.20, -0.165), (10, 0, 0), 0.325):
        chalice()
