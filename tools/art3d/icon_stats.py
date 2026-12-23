"""Interface icons: what a level changes (`st_*`). They stand in rows of a table at 40 px, so each is
one thing with one silhouette. st_power is in icon_base.py."""
import math

from form import sweep
from iconkit import (at, coin, cut, disc, icon, line, lying, pennon, puff, round_off, rrect, stroke, torus)
from iconparts import nugget, sword, wing
from prim import ball, block, lathe, rod


def heart(r=0.5, n=48):
    out = []
    for i in range(n):
        t = 2 * math.pi * i / n
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        out.append((r * x / 16, r * z / 16))
    return out


@icon('st_hp')
def st_hp():
    puff(heart(0.5), 0.20, 'red', c=(0, 0.02), rings=12)
    sweep([(-0.355, -0.150, 0.10), (-0.345, -0.150, 0.20), (-0.285, -0.150, 0.275), (-0.20, -0.150, 0.31)],
          [(0.010, 0.012), (0.016, 0.032), (0.016, 0.032), (0.010, 0.012)], 'cream', normal=(0, 1, 0), seg=12, steps=8)


@icon('st_dmg', roll=0)
def st_dmg():
    with at((-0.22, 0, -0.22), (0, 45, 0)):
        sword(L=0.86, w=0.20, grip=0.20, guard=0.42, d=0.06)


@icon('st_speed', elev=8)
def st_speed():
    # a boot walking right: the shaft, the foot, a thick sole, a turned-down cuff, and a wing at the heel
    boot = [(-0.17, 0.42), (0.13, 0.42), (0.12, 0.16), (0.15, 0.04), (0.28, -0.03), (0.42, -0.10), (0.48, -0.19), (0.47, -0.27),
            (-0.20, -0.27), (-0.21, -0.12), (-0.17, 0.06)]
    cut(boot, 0.26, 'leatherp', bevel=0.075)
    cut([(-0.225, -0.35), (0.05, -0.35), (0.07, -0.31), (0.46, -0.32), (0.51, -0.28), (0.50, -0.235), (-0.225, -0.235)], 0.29, 'leatherdark', bevel=0.02)
    cut(rrect(0.40, 0.15, 0.05), 0.33, 'burlap', (-0.02, 0, 0.40), bevel=0.04)
    stroke([(-0.19, -0.02), (-0.02, -0.04), (0.17, 0.03)], 0.055, 0.03, 'gold', y=-0.135, steps=6)
    with at((-0.10, -0.16, 0.06), (0, 0, 0), s=(-1, 1, 1)):
        wing(0.52, 4, w=0.17, spread=(58, -6))


@icon('st_range', elev=6)
def st_range():
    with at((0, 0, 0), (0, 40, 0)):
        pts = [(0.02, 0, 0.60), (0.06, 0, 0.52), (-0.10, 0, 0.36), (-0.20, 0, 0.17), (-0.205, 0, 0), (-0.20, 0, -0.17), (-0.10, 0, -0.36), (0.06, 0, -0.52), (0.02, 0, -0.60)]
        with at(s=(-1, 1, 1)):
            sweep(pts, [(0.022, 0.024), (0.030, 0.032), (0.038, 0.046), (0.045, 0.055), (0.050, 0.055), (0.045, 0.055), (0.038, 0.046), (0.030, 0.032), (0.022, 0.024)],
                  'plank', normal=(0, 1, 0), seg=18)
            sweep([(-0.206, 0, 0.115), (-0.21, 0, 0), (-0.206, 0, -0.115)], (0.062, 0.068), 'red', normal=(0, 1, 0), seg=18)
            for s in (-1, 1):
                torus(0.058, 0.014, 'gold', (-0.206, 0, s * 0.125), axis='z', seg=24)
                sweep([(0.055, 0, s * 0.52), (0.30, 0, 0)], 0.013, 'cream', seg=8, steps=1)
        rod(0.022, 0.86, 'beech', (0.06, -0.03, 0), rot=(0, math.pi / 2, 0), seg=14)
        cut([(0.46, -0.085), (0.66, 0), (0.46, 0.085), (0.50, 0)], 0.05, 'edge', (0, -0.03, 0), bevel=0.01)
        for s in (-1, 1):
            cut([(-0.40, 0), (-0.28, s * 0.0), (-0.24, s * 0.012), (-0.33, s * 0.095), (-0.46, s * 0.095), (-0.42, 0)][::s], 0.03, 'red', (0, -0.03, 0), bevel=0.006)


@icon('st_wreck', elev=6)
def st_wreck():
    # a ram's head of cast bronze, the end of a siege beam: a long brow, two curled horns
    face = [(0, 0.34), (0.15, 0.33), (0.215, 0.22), (0.20, 0.05), (0.15, -0.14), (0.135, -0.28), (0.10, -0.38), (0, -0.41)]
    puff(face + [(-x, z) for x, z in face[-2:0:-1]], 0.24, 'bronze', c=(0, 0.02), rings=10)
    puff([(0.115 * math.cos(math.tau * i / 20), 0.075 * math.sin(math.tau * i / 20)) for i in range(20)], 0.08, 'bronzedark', (0, -0.115, -0.305))
    for s in (-1, 1):
        ball(0.022, 'opening', (s * 0.045, -0.20, -0.30))
        ball(0.044, 'cream', (s * 0.130, -0.165, 0.09))
        ball(0.024, 'opening', (s * 0.138, -0.205, 0.085))
        sweep([(s * 0.06, -0.20, 0.155), (s * 0.15, -0.165, 0.175), (s * 0.20, -0.11, 0.13)], (0.024, 0.030), 'bronzedark', normal=(0, 1, 0), seg=10)
        pts, rad = [], []
        for i in range(19):
            t = i / 18
            a = math.radians(100 - 470 * t)
            q = 0.235 * (1 - 0.70 * t)
            pts.append((s * (0.30 + q * math.cos(a) * 1.0), 0.0 - 0.20 * t, 0.10 + q * math.sin(a) * 1.08))
            rad.append(0.108 * (1 - 0.72 * t))
        pts = [(s * 0.04, 0.02, 0.27), (s * 0.15, 0.01, 0.335)] + pts
        rad = [0.075, 0.105] + rad
        sweep(pts, rad, 'gold', seg=20, steps=3)
    stroke([(0, 0.24), (0, -0.12)], 0.075, 0.05, 'gold', y=-0.225, steps=1)


@icon('st_heal', elev=10)
def st_heal():
    lathe([(0, -0.44)] + round_off([(0.24, -0.44), (0.35, -0.39), (0.41, -0.22), (0.38, -0.05), (0.26, 0.07), (0.15, 0.13), (0.125, 0.19), (0.125, 0.30)]) + [(0.0, 0.30)], 'white', seg=56)
    lathe([(0, -0.43)] + round_off([(0.235, -0.43), (0.352, -0.385), (0.420, -0.22), (0.390, -0.05), (0.33, 0.015)]) + [(0, 0.02)], 'greenp', seg=56)
    torus(0.135, 0.034, 'gold', (0, 0, 0.30), axis='z', seg=36)
    torus(0.135, 0.024, 'gold', (0, 0, 0.145), axis='z', seg=36)
    lathe([(0.088, 0.30), (0.112, 0.44), (0.10, 0.47), (0, 0.475)], 'oak', seg=28)
    with at((0, -0.40, -0.20), (-6, 0, 0)):
        disc(0.215, 0.05, 'paper', edge=0.015)
        torus(0.215, 0.026, 'gold', (0, -0.02, 0), seg=48)
        for a, b in ((0.145, 0.052), (0.052, 0.145)):
            cut([(-a, -b), (a, -b), (a, b), (-a, b)], 0.06, 'greenp', (0, -0.035, 0), bevel=0.012)


def bricks(w, z0, z1, y, rows, cols, mat='inkline', r=0.008):
    """The joints of a wall's face, drawn."""
    h = (z1 - z0) / rows
    for i in range(rows + 1):
        if 0 < i:
            line([(-w / 2, z0 + i * h), (w / 2, z0 + i * h)], r, mat, y=y, seg=6, steps=1)
        if i < rows:
            for c in range(cols + 1):
                x = -w / 2 + w * (c + (0.5 if i % 2 else 0.0)) / cols
                if abs(x) < w / 2 - 0.02:
                    line([(x, z0 + i * h), (x, z0 + (i + 1) * h)], r, mat, y=y, seg=6, steps=1)


@icon('st_castle', elev=18, turn=0)
def st_castle():
    # a stretch of the wall itself: courses of stone, three merlons, a red shield hung on it
    block((0.98, 0.26, 0.56), 'stonelite', (0, 0, 0.28), bevel=0.02)
    block((1.06, 0.34, 0.075), 'stonep', (0, 0, 0.585), bevel=0.016)
    block((1.06, 0.33, 0.09), 'stonep', (0, 0, 0.035), bevel=0.016)
    for x in (-0.405, 0, 0.405):
        block((0.25, 0.34, 0.22), 'stonelite', (x, 0, 0.725), bevel=0.02)
    bricks(0.98, 0.08, 0.545, -0.132, 3, 3)
    P = [(0, 0.17), (0.155, 0.15), (0.155, -0.02), (0.10, -0.145), (0, -0.21)]
    P = [(x * 1.25, z * 1.25) for x, z in P]
    out = P + [(-x, z) for x, z in P[-2:0:-1]]
    cut([(x * 1.18, z * 1.16) for x, z in out], 0.05, 'gold', (0, -0.155, 0.33), bevel=0.012)
    cut(out, 0.07, 'red', (0, -0.165, 0.33), bevel=0.014)


@icon('st_guard', elev=10, turn=24)
def st_guard():
    # a closed helm, not the soldiers' open one: a flat crown, a slit, a gold cross, a plume
    lathe([(0.335, -0.40), (0.345, -0.38), (0.335, 0.02), (0.335, 0.14), (0.30, 0.26), (0.17, 0.33), (0, 0.345)], 'silver', seg=56)
    torus(0.340, 0.034, 'gold', (0, 0, -0.385), axis='z', seg=56)
    torus(0.338, 0.024, 'steel', (0, 0, 0.145), axis='z', seg=56)
    arc = [(0.348 * math.sin(math.radians(a)), -0.348 * math.cos(math.radians(a)), 0.02) for a in range(-66, 67, 6)]
    sweep(arc, (0.080, 0.022), 'gold', normal=(0, 0, 1), shape=5, seg=20, steps=1)
    sweep([(x * 1.035, y * 1.035, z) for x, y, z in arc[2:-2]], (0.026, 0.016), 'opening', normal=(0, 0, 1), shape=5, seg=16, steps=1)
    sweep([(0, -0.352, -0.37), (0, -0.358, 0.0), (0, -0.345, 0.16), (0, -0.22, 0.315)], (0.024, 0.052), 'gold', normal=(0, 1, 0), shape=5, seg=20)
    for s in (-1, 1):
        for i in range(3):
            a = math.radians(s * 26)
            ball(0.022, 'opening', (0.345 * math.sin(a), -0.345 * math.cos(a), -0.12 - 0.085 * i))
    ball(0.055, 'gold', (0, 0.04, 0.35))
    sweep([(0, 0.05, 0.36), (0, 0.10, 0.52), (0, 0.27, 0.58), (0, 0.42, 0.44), (0, 0.47, 0.22), (0, 0.45, 0.06)],
          [0.035, 0.085, 0.115, 0.105, 0.075, 0.020], 'red', seg=24, steps=6)


@icon('st_train', elev=8)
def st_train():
    lathe([(0.0, -0.36), (0.205, -0.36), (0.215, -0.24), (0.16, -0.10), (0.035, 0.0), (0.16, 0.10), (0.215, 0.24), (0.205, 0.36), (0, 0.36)], 'white', seg=48)
    lathe([(0.0, -0.36), (0.212, -0.36), (0.222, -0.25), (0.19, -0.155), (0.06, -0.075), (0, -0.07)], 'gold', seg=48)
    lathe([(0.0, 0.02), (0.045, 0.02), (0.168, 0.10), (0.204, 0.165), (0, 0.17)], 'gold', seg=48)
    for z in (-0.41, 0.41):
        lathe([(0.27, -0.045), (0.295, -0.02), (0.295, 0.025), (0.27, 0.05), (0, 0.05)], 'plank', loc=(0, 0, z), seg=48)
        torus(0.290, 0.020, 'gold', (0, 0, z), axis='z', seg=48)
    for a in (-145, -35, 90):
        x, y = 0.245 * math.cos(math.radians(a)), 0.245 * math.sin(math.radians(a))
        lathe([(0.030, -0.38), (0.038, -0.2), (0.026, 0), (0.038, 0.2), (0.030, 0.38)], 'oak', loc=(x, y, 0), seg=18)
    pennon(0.10, 0.80, 0.40, 0.24, 'red', pole=0.42, r=0.022)


@icon('st_gold', elev=6)
def st_gold():
    coin(0.46, 0.11, mark='crownlet')
    with at((0.27, -0.12, -0.25)):
        for g, m, d in ((0.045, 'paper', 0.05), (0.0, 'greenp', 0.10)):
            a, b = 0.215 + g, 0.075 + g
            P = [(-a, -b), (-b, -b), (-b, -a), (b, -a), (b, -b), (a, -b), (a, b), (b, b), (b, a), (-b, a), (-b, b), (-a, b)]
            cut(P, d, m, (0, 0, 0), bevel=0.014)


@icon('st_income', elev=24)
def st_income():
    for (x, y), n in zip(((-0.29, 0.02), (0.02, 0.14), (0.30, -0.03)), (4, 6, 2)):
        for i in range(n):
            lying(0.235, 0.105, (x + 0.012 * ((i * 7) % 3 - 1), y + 0.010 * ((i * 5) % 3 - 1), 0.105 * i), 'gold' if (i + n) % 2 else 'goldlite')


@icon('st_store', elev=16)
def st_store():
    # a fat sack, open at the neck, gold heaped in it
    lathe([(0.0, -0.44)] + round_off([(0.28, -0.435), (0.41, -0.34), (0.445, -0.16), (0.375, 0.04), (0.27, 0.15), (0.235, 0.20), (0.26, 0.25), (0.345, 0.32)]) + [(0.325, 0.335), (0.24, 0.27), (0, 0.24)], 'burlap', seg=48)
    torus(0.250, 0.032, 'red', (0, 0, 0.195), axis='z', seg=40)
    ball(0.055, 'red', (0.05, -0.265, 0.19))
    for a in (-1, 1):
        sweep([(0.05, -0.275, 0.18), (0.05 + a * 0.075, -0.33, 0.10), (0.05 + a * 0.10, -0.345, -0.02)], (0.018, 0.034), 'red', normal=(0, 1, 0), seg=12)
    k = 0
    for q, m, z in ((0.225, 9, 0.325), (0.11, 5, 0.40), (0.0, 1, 0.46)):
        for i in range(m):
            a = 2 * math.pi * i / m + q
            nugget(0.095, (q * math.cos(a), q * math.sin(a), z), 'goldlite' if k % 3 == 0 else 'gold', seed=k)
            k += 1
    coin(0.135, 0.05, loc=(0.0, -0.425, -0.17), rot=(-8, 0, 0))
