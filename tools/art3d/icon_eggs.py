"""Icons: the mount eggs, the nest a reward one lies in, and the two entries that go with them.

Rank reads from the outline first: the common egg stands bare, the rare one sits in a cup of
leaves, the epic one in a gold claw stand.
"""
import math
import random

from form import sweep
from iconkit import at, cut, icon, leaf, puff, star, stroke
from iconparts import small_castle
from iconprops import claw_ring, loop
from iconstage import tone
from prim import ball, block, lathe, rod

EGG = {'elev': 10, 'frame': (1.30, 0.0, 0.455)}


def _r(t):
    """The egg's radius at height t (0..1), widest below the middle."""
    return 0.365 * math.sin(math.pi * t ** 0.86) ** 0.62 if 0 < t < 1 else 0.0


def egg(mat, h=1.0):
    n = 40
    T = [0.5 - 0.5 * math.cos(math.pi * i / n) for i in range(n + 1)]
    lathe([(_r(t), t * h) for t in T], mat, seg=72)


def on_egg(a, t, h=1.0, lift=0.0):
    """Where to stand a mark: azimuth a (degrees, 0 = the viewer's side), height t of the egg."""
    d = 0.01
    dr = (_r(min(t + d, 0.999)) - _r(max(t - d, 0.001))) / (2 * d * h)
    tilt = math.degrees(math.atan(-dr))
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    r = _r(t) + lift
    return at((r * s, -r * c, t * h), (-tilt, 0, a))


SPECKS = ((-38, .66, .075), (8, .80, .055), (24, .56, .090), (-12, .42, .080), (-52, .38, .060), (46, .34, .070), (16, .24, .055), (-28, .20, .050), (58, .62, .050), (-16, .62, .040))


def speckled(shell, spot):
    egg(shell)
    for a, t, r in SPECKS:
        with on_egg(a, t):
            ball(r, spot, (0, 0, 0), scale=(1, 0.18, 0.86))


@icon('egg_common', 'badge', **EGG)
def egg_common():
    speckled('cream', tone('#9a6236', 0.7))


@icon('egg_rare', 'badge', **EGG)
def egg_rare():
    egg(tone('#7dbb48', 0.5))
    for a, t, w, k in ((-30, .60, 40, 1.0), (24, .70, -35, .9), (4, .42, 20, 1.0), (52, .46, -60, .85), (-58, .40, 70, .8), (-4, .84, -10, .65)):
        with on_egg(a, t, lift=-0.012):
            leaf(0, -0.12 * k, w, 0.25 * k, 0.12 * k, 'greendark', y=0, d=0.05)
    # the cup of leaves it sits in
    for a in (-150, -100, 100, 150, -62, 62, -22, 22):
        with at((0, 0, 0), (0, 0, a)):
            with at((0, -0.24, 0.0), (32, 0, 0)):
                leaf(0, -0.05, 90, 0.46, 0.27, 'leaf' if abs(a) in (62, 150) else 'greenp', y=0, d=0.07)


@icon('egg_epic', 'badge', **EGG)
def egg_epic():
    egg(tone('#8347b5', 0.42))
    for a, t, r in ((-26, .66, .105), (26, .52, .120), (-14, .36, .085), (14, .82, .070), (-58, .48, .080), (60, .72, .070)):
        with on_egg(a, t, lift=0.004):
            star(r, 'goldlite', h=0.03, back=0.03)
    with at((0, 0, 0)):
        claw_ring(0.30, 0.10, 'gold', n=6, up=0.20, w=0.045, lean=1.12)
        lathe([(0, -0.09), (0.33, -0.09), (0.34, -0.05), (0.24, -0.01), (0.22, 0.05), (0, 0.06)], 'gold', seg=56)


def nest(r=0.46, seed=3):
    """A ring of straw: a solid bowl, and stalks wound round it, each its own shade."""
    rnd = random.Random(seed)
    lathe([(0, -0.16), (r * 0.72, -0.16), (r * 1.02, -0.02), (r * 1.05, 0.08), (r * 0.85, 0.12), (r * 0.6, 0.02), (0, 0.0)], tone('#a8702c', 0.9), seg=48)
    cols = [tone(c, 0.85) for c in ('#e6b552', '#d49a3a', '#f2cf78', '#bd8130')]
    for i in range(34):
        a0, span = rnd.uniform(0, 2 * math.pi), rnd.uniform(0.9, 1.5)
        z0, z1 = rnd.uniform(-0.12, 0.13), rnd.uniform(-0.12, 0.13)
        P = []
        for k in range(7):
            a, u = a0 + span * k / 6, k / 6
            z = z0 + (z1 - z0) * u
            q = r * (0.93 + 0.17 * math.sin(math.pi * min(1, max(0, (z + 0.16) / 0.32))) + (0.14 * max(0, abs(u - 0.5) * 2 - 0.75)))
            P.append((q * math.cos(a), q * math.sin(a), z))
        sweep(P, 0.030, cols[i % 4], seg=8, steps=3)


@icon('rw_egg', elev=20)
def rw_egg():
    with at((0, 0, -0.02), (0, 7, 0)):
        speckled('cream', tone('#9a6236', 0.7))
    nest()


# ---------------------------------------------------------------- the two entries

@icon('in_mounts', 'nav', elev=14)
def in_mounts():
    # a saddle from the side: the cloth, the seat between a high cantle and the pommel, the flap,
    # the stirrup hanging clear below it. The dip of the seat is the whole of its outline
    cut(loop([(-0.50, 0.10), (-0.50, -0.16), (-0.40, -0.25), (0.36, -0.25), (0.46, -0.16), (0.46, 0.10), (0, 0.06)], 3), 0.09, 'greenp', (0, 0.06, 0), bevel=0.03)
    stroke([(-0.445, 0.06), (-0.445, -0.14), (-0.375, -0.195), (0.335, -0.195), (0.405, -0.14), (0.405, 0.06)], 0.045, 0.03, 'gold', y=0.0, steps=2)
    seat = [(-0.50, 0.50), (-0.40, 0.53), (-0.33, 0.36), (-0.18, 0.225), (0.02, 0.19), (0.20, 0.25), (0.28, 0.40), (0.31, 0.56), (0.41, 0.58), (0.46, 0.46), (0.47, 0.20), (0.40, 0.03), (0.0, -0.03), (-0.42, 0.03), (-0.51, 0.22)]
    puff(loop(seat, 4), 0.21, 'leatherp', (0, 0, 0), c=(0, 0.12))
    stroke([(-0.45, 0.505), (-0.375, 0.415), (-0.23, 0.262), (0.02, 0.205), (0.215, 0.27), (0.285, 0.42), (0.345, 0.555)], 0.055, 0.26, 'leatherdark', y=-0.05, steps=5)
    ball(0.095, 'gold', (0.375, -0.03, 0.62))
    puff(loop([(-0.23, 0.13), (-0.25, -0.10), (-0.15, -0.31), (0.12, -0.31), (0.22, -0.10), (0.21, 0.13), (0, 0.16)], 4), 0.09, 'leatherdark', (0, -0.17, 0), c=(0, -0.08))
    # strap and stirrup
    block((0.095, 0.04, 0.30), 'leatherp', (0.0, -0.285, -0.10), bevel=0.012)
    block((0.15, 0.05, 0.11), 'gold', (0.0, -0.30, 0.0), bevel=0.018)
    sweep([(-0.15, -0.29, -0.55), (-0.135, -0.29, -0.40), (0, -0.29, -0.28), (0.135, -0.29, -0.40), (0.15, -0.29, -0.55)], 0.042, 'gold', seg=12)
    block((0.37, 0.12, 0.072), 'gold', (0, -0.29, -0.565), bevel=0.018)


@icon('in_skins', 'nav', elev=14)
def in_skins():
    with at((-0.08, 0.10, -0.12), s=0.92):
        small_castle(flag=False, roof='red')
    # the brush across its corner, loaded with the red it has just used
    with at((0.30, -0.52, -0.02), (0, 38, 0)):
        rod(0.052, 0.54, 'beech', (0, 0, 0.36), seg=24)
        ball(0.062, 'beech', (0, 0, 0.63))
        lathe([(0.100, -0.02), (0.105, 0.05), (0.060, 0.16), (0, 0.16)], 'gold', seg=36)
        lathe([(0, -0.36), (0.035, -0.31), (0.110, -0.20), (0.125, -0.10), (0.095, 0.0), (0, 0.0)], 'tile', seg=36)
