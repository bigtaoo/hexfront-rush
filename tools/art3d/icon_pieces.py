"""Icons: the twelve pieces of the collection, four sets of three, and the case they stand in.

A set is told by its stuff as much as by its shapes: the mason's tools are steel and oak, the
kitchen is copper and dark iron, the stable is leather and horn-brown wood, the chapel is gold and
coloured glass. Within a set the three outlines share nothing: long, hanging, square, round.
"""
import math

from form import sweep
from iconkit import at, coin, cut, icon, line, stroke, torus
from iconparts import nugget
from iconprops import loop
from iconstage import flame, tone
from prim import ball, block, lathe, rod

TOOL = {'elev': 12}


def grip(z0, ln, r=0.062, mat='oak', cap='gold'):
    """A turned handle standing on z0, a ferrule at its foot and a rounded butt."""
    lathe([(r * 0.70, 0), (r * 1.05, ln * 0.18), (r * 0.86, ln * 0.45), (r * 1.18, ln * 0.80), (r * 1.10, ln * 0.96), (0, ln)], mat, (0, 0, z0), seg=28)
    rod(r * 0.92, 0.075, cap, (0, 0, z0 + 0.02), seg=28)


# ---------------------------------------------------------------- the mason

@icon('rw_piece_0', **TOOL)
def trowel():
    with at((0, 0, 0), (0, 42, 0)):
        cut([(0, -0.62), (0.235, -0.06), (0.20, 0.02), (-0.20, 0.02), (-0.235, -0.06)], 0.05, 'silver', bevel=0.014)
        cut([(0, -0.52), (0.0, -0.02), (-0.175, -0.05)], 0.03, 'edge', (0, -0.030, 0), bevel=0.006)
        sweep([(0, -0.02, -0.02), (0, -0.09, 0.10), (0, -0.05, 0.22), (0, 0, 0.27)], 0.044, 'steel', seg=16)
        grip(0.26, 0.42, 0.080)


@icon('rw_piece_1', **TOOL)
def plumb_line():
    # the brass bob on its cord, the cord wound on a flat wooden winder: the bob is most of it
    cut([(-0.33, 0.56), (0.33, 0.56), (0.27, 0.44), (0.33, 0.30), (-0.33, 0.30), (-0.27, 0.44)], 0.10, 'oak', bevel=0.022)
    for k in range(4):
        block((0.075, 0.17, 0.215), 'cream', (-0.135 + 0.09 * k, 0, 0.43), bevel=0.03)
    line([(0.0, 0.34), (0.0, 0.02)], 0.032, 'cream', y=-0.09)
    lathe([(0, 0.0), (0.028, 0.02), (0.205, 0.33), (0.225, 0.42), (0.205, 0.49), (0.105, 0.53), (0.090, 0.60), (0.062, 0.65), (0, 0.66)], 'gold', (0.0, -0.09, -0.62), seg=44)
    torus(0.215, 0.024, 'golddark', (0.0, -0.09, -0.20), axis='z', seg=44)


@icon('rw_piece_2', **TOOL, turn=-24)
def chisel():
    # driven into a block it has split: the block is what tells it from the trowel
    block((0.78, 0.50, 0.40), 'stonelite', (0, 0, -0.36), bevel=0.035)
    cut([(-0.06, 0.02), (0.07, 0.02), (0.035, -0.10), (0.075, -0.19), (0.0, -0.33), (0.015, -0.18), (-0.035, -0.09)], 0.03, 'opening', (0.05, -0.250, -0.18), bevel=0.0)
    for x, z, r in ((-0.47, -0.50, .075), (0.46, -0.52, .060)):
        nugget(r, (x, -0.30, z), 'stonelite', 3)
    with at((0.05, 0, -0.18), (0, 15, 0)):
        cut([(-0.105, 0.0), (0.105, 0.0), (0.105, 0.14), (0.050, 0.26), (0.050, 0.42), (-0.050, 0.42), (-0.050, 0.26), (-0.105, 0.14)], 0.085, 'silver', bevel=0.016)
        grip(0.40, 0.40, 0.092)
        rod(0.108, 0.05, 'steel', (0, 0, 0.785), seg=28)


# ---------------------------------------------------------------- the kitchen

@icon('rw_piece_3', elev=24)
def ladle():
    with at((0, 0, 0), (0, 34, 0)):
        sweep([(0, 0.10, -0.24), (0, 0.13, 0.05), (0, 0.10, 0.40), (0, 0.06, 0.60), (0, -0.05, 0.68), (0, -0.13, 0.60)], [(0.062, 0.036)] * 6, 'copper', normal=(0, 1, 0), seg=16)
    with at((-0.17, -0.02, -0.36)):
        lathe([(0, -0.20), (0.12, -0.18), (0.22, -0.10), (0.265, 0.02), (0.275, 0.07), (0.245, 0.07), (0.23, 0.02), (0, 0.0)], 'copper', seg=48)
        torus(0.260, 0.024, 'goldlite', (0, 0, 0.07), axis='z', seg=48)
        rod(0.236, 0.02, tone('#d9581c', 0.45), (0, 0, 0.040), seg=48)
        for x, y in ((-0.09, -0.07), (0.08, 0.02), (-0.02, 0.10)):
            ball(0.045, 'leaf', (x, y, 0.050), scale=(1, 1, 0.5))


@icon('rw_piece_4', elev=20)
def cauldron():
    lathe([(0, -0.40), (0.20, -0.385), (0.38, -0.26), (0.455, -0.06), (0.43, 0.12), (0.345, 0.22), (0.40, 0.29), (0.385, 0.32), (0.33, 0.30), (0.31, 0.22), (0, 0.20)], 'iron', seg=60)
    torus(0.392, 0.036, 'steel', (0, 0, 0.30), axis='z', seg=60)
    torus(0.448, 0.022, 'steel', (0, 0, 0.0), axis='z', seg=60)
    lathe([(0, 0.335), (0.20, 0.325), (0.335, 0.27), (0, 0.26)], tone('#e58a22', 0.45), seg=48)
    for x, y, r in ((-0.14, -0.10, .07), (0.10, -0.16, .055), (0.15, 0.04, .075), (-0.03, 0.10, .06)):
        ball(r, tone('#f5b04a', 0.45), (x, y, 0.325), scale=(1, 1, 0.75))
    for a in (-90, 30, 150):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        lathe([(0, -0.02), (0.050, 0.0), (0.075, 0.16), (0, 0.18)], 'steel', (0.30 * c, 0.30 * s, -0.51), seg=20)
    for s in (-1, 1):
        ball(0.058, 'steel', (s * 0.425, 0, 0.235))
    sweep([(-0.43, 0, 0.24), (-0.40, 0.05, 0.50), (-0.22, 0.08, 0.68), (0, 0.09, 0.73), (0.22, 0.08, 0.68), (0.40, 0.05, 0.50), (0.43, 0, 0.24)], 0.034, 'steel', seg=14)


@icon('rw_piece_5', elev=30)
def bread():
    with at((0, 0, 0), (0, -14, 0)):
        ball(0.50, tone('#c67a34', 0.75), (0, 0, 0), scale=(1.12, 0.80, 0.56))
        ball(0.485, tone('#8d4c1d', 0.8), (0, 0, -0.055), scale=(1.12, 0.80, 0.50))
        for k, x in enumerate((-0.27, 0.0, 0.27)):
            # three cuts across the loaf, the pale crumb showing in them
            P = []
            for i in range(9):
                t = -0.62 + 1.24 * i / 8
                X, Y = x + 0.10 * t, -0.03 + 0.40 * t * -1
                q = max(0.0, 1 - (X / 0.56) ** 2 - (Y / 0.40) ** 2)
                P.append((X, Y, 0.28 * math.sqrt(q) + 0.004))
            sweep(P, [(0.030, 0.018)] + [(0.085, 0.040)] * 7 + [(0.030, 0.018)], tone('#f3d597', 0.85), normal=(0, 0, 1), steps=3, seg=14)


# ---------------------------------------------------------------- the stable

@icon('rw_piece_6', **TOOL)
def horseshoe():
    P = [(-0.27, -0.42), (-0.365, -0.18), (-0.375, 0.08), (-0.27, 0.32), (0, 0.44), (0.27, 0.32), (0.375, 0.08), (0.365, -0.18), (0.27, -0.42)]
    sweep([(x, 0, z) for x, z in P], [(0.065, 0.118)] * 9, 'silver', normal=(0, 1, 0), shape=4, seg=20, steps=8)
    sweep([(x * 1.0, -0.045, z) for x, z in P[1:-1]], [(0.035, 0.034)] * 7, tone('#77756f', 0.45), normal=(0, 1, 0), shape=4, seg=12, steps=8)
    for s in (-1, 1):
        block((0.27, 0.15, 0.11), 'silver', (s * 0.262, -0.01, -0.43), rot=(0, s * 0.36, 0), bevel=0.022)
        for x, z in ((0.372, -0.07), (0.335, 0.20), (0.165, 0.395)):
            ball(0.044, 'gold', (s * x, -0.078, z))


@icon('rw_piece_7', elev=8)
def bridle():
    # loose straps on a peg read as a harness of anything: a carved horse's head wears them
    H = [(0.10, 0.40), (0.155, 0.62), (0.005, 0.46), (-0.08, 0.36), (-0.25, 0.08), (-0.42, -0.17), (-0.485, -0.30), (-0.45, -0.41), (-0.33, -0.44), (-0.21, -0.35), (-0.05, -0.25), (0.055, -0.22), (0.075, -0.34), (0.03, -0.56), (0.47, -0.56), (0.49, -0.22), (0.43, 0.08), (0.31, 0.30)]
    cut(H, 0.17, 'beech', bevel=0.045)
    sweep([(0.24, 0.02, 0.44), (0.40, 0.02, 0.23), (0.49, 0.02, -0.06), (0.52, 0.02, -0.42)], [(0.09, 0.05), (0.10, 0.075), (0.10, 0.08), (0.06, 0.06)], 'walnutx', normal=(0, 1, 0), seg=14, steps=6)
    ball(0.042, 'opening', (-0.075, -0.092, 0.155), scale=(1.2, 0.5, 1))
    ball(0.028, 'opening', (-0.405, -0.092, -0.265), scale=(1, 0.5, 1.2))
    flat = dict(normal=(0, 1, 0), shape=5, seg=16, steps=6)
    y = -0.105
    bit = (-0.255, -0.285)
    for P in ([(0.215, 0.43), (0.105, 0.20), (-0.06, -0.06), bit],          # cheek strap, from behind the ear to the bit
              [(-0.115, 0.32), (0.02, 0.27), (0.155, 0.31)],                # brow band
              [(-0.365, -0.085), (-0.25, -0.13), (-0.125, -0.27)],          # nose band
              [bit, (0.02, -0.40), (0.26, -0.33), (0.47, -0.16)]):          # the rein
        sweep([(x, y, z) for x, z in P], [(0.030, 0.043)] * len(P), 'tile', **flat)
    torus(0.078, 0.027, 'gold', (bit[0], y - 0.03, bit[1]), seg=36)
    for x, z in ((0.118, 0.265), (-0.165, -0.195)):
        ball(0.056, 'gold', (x, y - 0.03, z), scale=(1, 0.55, 1))


@icon('rw_piece_8', elev=22)
def bucket():
    # a stable bucket of staves, full of apples: a horse's bucket, not a well's
    lathe([(0, -0.44), (0.285, -0.44), (0.385, 0.16), (0.345, 0.16), (0.32, 0.08), (0, 0.06)], 'oakx', seg=14)
    for z, r in ((-0.33, 0.312), (0.03, 0.372)):
        rod(r, 0.085, 'steel', (0, 0, z), seg=48)
    for x, y, r in ((-0.17, -0.12, .150), (0.15, -0.14, .150), (0.0, 0.14, .150), (0.02, -0.03, .150)):
        z = 0.20 + (0.11 if abs(x) < 0.05 and y < 0.1 else 0)
        ball(r, 'tile', (x, y, z), scale=(1, 1, 0.92))
        rod(0.018, 0.075, 'walnut', (x, y, z + r * 0.95), rot=(0, 0.3, 0), seg=10)
    for s in (-1, 1):
        ball(0.050, 'steel', (s * 0.385, 0, 0.10))
    sweep([(-0.39, 0, 0.10), (-0.36, 0.05, 0.38), (-0.20, 0.09, 0.56), (0, 0.10, 0.61), (0.20, 0.09, 0.56), (0.36, 0.05, 0.38), (0.39, 0, 0.10)], 0.028, 'steel', seg=14)
    rod(0.050, 0.24, 'beech', (0, 0.10, 0.605), rot=(0, math.pi / 2, 0), seg=20)


# ---------------------------------------------------------------- the chapel

@icon('rw_piece_9', elev=8)
def bell():
    lathe([(0, 0.34), (0.10, 0.335), (0.175, 0.28), (0.215, 0.16), (0.245, -0.02), (0.31, -0.19), (0.405, -0.295), (0.41, -0.34), (0.36, -0.35), (0, -0.30)], 'gold', seg=60)
    torus(0.392, 0.030, 'goldlite', (0, 0, -0.315), axis='z', seg=60)
    torus(0.236, 0.022, 'golddark', (0, 0, 0.09), axis='z', seg=56)
    ball(0.095, 'golddark', (0, -0.03, -0.395))
    # the yoke it swings from
    block((0.62, 0.17, 0.15), 'oak', (0, 0, 0.445), bevel=0.035)
    for x in (-0.16, 0.16):
        block((0.060, 0.19, 0.19), 'iron', (x, 0, 0.43), bevel=0.014)
    for s in (-1, 1):
        rod(0.045, 0.10, 'iron', (s * 0.345, 0, 0.445), rot=(0, math.pi / 2, 0), seg=20)


@icon('rw_piece_10', elev=18)
def candle():
    lathe([(0, -0.46), (0.37, -0.46), (0.43, -0.40), (0.41, -0.375), (0.33, -0.405), (0.16, -0.40), (0.15, -0.30), (0.19, -0.265), (0.19, -0.24), (0, -0.24)], 'gold', seg=56)
    torus(0.130, 0.036, 'gold', (0.50, 0, -0.37), seg=36)
    lathe([(0.135, -0.26), (0.135, 0.17), (0.115, 0.205), (0, 0.185)], 'cream', seg=40)
    # wax run down the side
    for a, z0, ln in ((-120, 0.17, 0.24), (-70, 0.17, 0.15), (-28, 0.17, 0.30)):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        sweep([(0.118 * c, 0.118 * s, z0), (0.140 * c, 0.140 * s, z0 - ln * 0.5), (0.142 * c, 0.142 * s, z0 - ln)], [(0.05, 0.05), (0.055, 0.055), (0.075, 0.075)], 'white', seg=12, steps=5)
        ball(0.038, 'white', (0.142 * c, 0.142 * s, z0 - ln))
    rod(0.014, 0.09, 'walnut', (0, 0, 0.22), seg=10)
    flame(0, 0, 0.42, 0.21)


def lancet(w, h, n=8):
    """A pointed arch: its foot on z 0, w wide, h tall."""
    R = w * 1.05
    z = h - math.sqrt(R * R - (R - w / 2) ** 2)
    a1 = math.acos((R - w / 2) / R)
    right = [(w / 2 - R + R * math.cos(a1 * i / n), z + R * math.sin(a1 * i / n)) for i in range(n + 1)]
    return [(w / 2, 0)] + right + [(-x, y) for x, y in right[:-1][::-1]] + [(-w / 2, 0)]


@icon('rw_piece_11', elev=8)
def window():
    up = lambda P, z: [(x, y + z) for x, y in P]
    cut(up(lancet(0.80, 1.14), -0.56), 0.14, 'stonelite', bevel=0.030)
    cut(up(lancet(0.62, 0.95), -0.475), 0.03, 'inkline', (0, -0.075, 0), bevel=0.0)
    # panes, each a clean colour, the dark lead between them
    glass = {'a': tone('#f2a21e', 0.35), 'r': tone('#cf3520', 0.35), 'g': tone('#4f9c3a', 0.35), 'v': tone('#8a4fb0', 0.35)}
    for s in (-1, 1):
        for z0, z1, c in ((-0.45, -0.24, 'r' if s < 0 else 'g'), (-0.205, 0.005, 'g' if s < 0 else 'r')):
            x0, x1 = sorted((s * 0.020, s * 0.285))
            cut([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], 0.03, glass[c], (0, -0.095, 0), bevel=0.008)
    P = [(x, y) for x, y in up(lancet(0.57, 0.90), -0.45) if y > 0.03]
    P = [(0.285, 0.04)] + P + [(-0.285, 0.04)]
    cut(P, 0.03, glass['v'], (0, -0.095, 0), bevel=0.008)
    rod(0.150, 0.04, 'inkline', (0, -0.105, 0.155), rot=(math.pi / 2, 0, 0), seg=40)
    rod(0.125, 0.05, glass['a'], (0, -0.110, 0.155), rot=(math.pi / 2, 0, 0), seg=40)
    block((0.92, 0.22, 0.11), 'stonep', (0, -0.02, -0.585), bevel=0.025)


# ---------------------------------------------------------------- the case

@icon('in_sets', 'nav', elev=12)
def in_sets():
    block((1.16, 0.44, 0.14), 'oak', (0, 0, -0.46), bevel=0.03)
    block((1.06, 0.38, 0.05), 'gold', (0, 0, -0.375), bevel=0.012)
    cut([(-0.50, -0.36), (0.50, -0.36), (0.50, 0.44), (-0.50, 0.44)], 0.03, 'tile', (0, 0.16, 0), bevel=0.0)
    for s in (-1, 1):
        for y in (-0.16, 0.16):
            block((0.060, 0.060, 0.82), 'gold', (s * 0.50, y, 0.04), bevel=0.014)
    block((1.12, 0.42, 0.10), 'gold', (0, 0, 0.47), bevel=0.028)
    lathe([(0, 0), (0.11, 0), (0.12, 0.04), (0.06, 0.08), (0.075, 0.13), (0, 0.17)], 'gold', (0, 0, 0.51), seg=28)
    # three exhibits, each on its own step: a coin, a chalice, a gem
    for x, z in ((-0.31, -0.27), (0, -0.20), (0.31, -0.27)):
        block((0.27, 0.22, (z + 0.36)), 'cream', (x, 0.0, (z - 0.36) / 2), bevel=0.014)
    with at((-0.31, -0.03, -0.27)):
        coin(0.135, 0.05, 'gold', (0, 0, 0.14), mark='crown')
    with at((0, -0.02, -0.20), s=0.50):
        from iconprops import chalice
        chalice(stone=None)
    with at((0.31, -0.02, -0.27), s=0.42):
        from iconprops import crystal
        crystal(0.26, 0.74, 'amethyst', seed=3)
