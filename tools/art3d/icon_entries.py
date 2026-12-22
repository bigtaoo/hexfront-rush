"""Interface icons: the entries (`in_*`) that lead somewhere from the home page's columns and from the
lists, the experience book, the expedition medal and the two slots."""
import math

from form import sweep
from iconkit import (at, cut, disc, gem, hollow, icon, laurel, line, pennon, puff, rrect, star, stroke, torus)
from iconparts import (book, bow, calendar, cup, gear, giftbox, helm_stamp, pawn, podium, scroll_sheet, slip,
                       sword, tick)
from prim import ball, block, lathe, rod


@icon('rw_xp', elev=24)
def rw_xp():
    with at((0, 0.05, -0.16), (-34, 0, 0)):
        book(0.52, 0.58)
        for s in (-1, 1):
            for i in range(2):
                block((0.31, 0.012, 0.045), 'leatherp', (s * 0.27, -0.106, -0.08 - 0.12 * i), bevel=0.0)
    with at((0, -0.20, 0.30), (0, 0, 0)):
        star(0.34, h=0.13)


@icon('rw_medal', elev=4)
def rw_medal():
    for s in (-1, 1):
        cut([(s * 0.02, 0.52), (s * 0.30, 0.52), (s * 0.17, 0.04), (s * -0.10, 0.04)][::s], 0.05, 'red' if s > 0 else 'reddark', (0, 0.05 + 0.02 * s, 0), bevel=0.01)
        cut([(s * 0.13, 0.52), (s * 0.19, 0.52), (s * 0.06, 0.04), (0, 0.04)][::s], 0.056, 'gold', (0, 0.048 + 0.02 * s, 0), bevel=0.004)
    block((0.66, 0.09, 0.085), 'gold', (0, 0.05, 0.53), bevel=0.02)
    torus(0.075, 0.026, 'gold', (0, 0, 0.10))
    with at((0, -0.02, -0.26)):
        disc(0.345, 0.09, 'bronze')
        torus(0.335, 0.042, 'copper', (0, -0.045, 0))
        disc(0.285, 0.02, 'bronzedark', (0, -0.045, 0))
        # the road up to its flag, struck in relief
        cut([(-0.19, -0.20), (0.05, -0.27), (0.13, -0.17), (0.02, -0.08), (0.10, -0.02), (0.05, 0.04), (-0.05, -0.02), (-0.09, -0.09), (-0.01, -0.15)], 0.03, 'goldlite', (0, -0.065, 0), bevel=0.006)
        rod(0.016, 0.25, 'goldlite', (0.06, -0.07, 0.12), seg=10)
        cut([(0.06, 0.24), (0.06, 0.09), (-0.14, 0.165)], 0.035, 'red', (0, -0.075, 0), bevel=0.006)


@icon('in_recruit', 'nav', elev=22)
def in_recruit():
    # a soldier's drum, the slip stuck behind its rim
    with at((0.06, 0.12, 0.60), (-10, 16, 0)):
        cut(slip(0.34, 0.21, 0.06), 0.05, 'parch', (0, 0, 0.05), bevel=0.014)
        for s in (-1, 1):
            line([(-0.28, 0.05 + s * 0.155), (0.28, 0.05 + s * 0.155)], 0.013, 'red', y=-0.027)
        star(0.115, 'red', (0, -0.028, 0.05), h=0.03)
    lathe([(0.42, 0.0), (0.43, 0.03), (0.43, 0.50), (0.42, 0.52), (0, 0.52)], 'red', seg=64)
    for z in (0.045, 0.475):
        torus(0.435, 0.052, 'gold', (0, 0, z), axis='z', seg=64)
    lathe([(0.39, 0.535), (0.38, 0.55), (0, 0.555)], 'paper', seg=64)
    n = 16
    zig = [(0.462 * math.cos(2 * math.pi * i / n), 0.462 * math.sin(2 * math.pi * i / n), 0.40 if i % 2 else 0.12) for i in range(n)]
    for i in range(n):
        sweep([zig[i], zig[(i + 1) % n]], 0.021, 'cream', steps=1, seg=10)
    for s in (-1, 1):
        with at((s * 0.10, -0.12, 0.60), (0, s * 74, -s * 24)):
            lathe([(0.0, -0.34), (0.026, -0.34), (0.020, 0.24), (0, 0.26)], 'oak', seg=16)
            ball(0.048, 'oak', (0, 0, 0.27), scale=(1, 1, 1.3))


@icon('in_road', 'nav', elev=10)
def in_road():
    hill = [(-0.56, -0.40), (0.56, -0.40), (0.55, -0.20), (0.40, 0.02), (0.26, 0.20), (0.12, 0.29), (-0.02, 0.30), (-0.16, 0.20), (-0.34, 0.0), (-0.52, -0.16)]
    puff(hill, 0.18, 'leaf', c=(0, -0.10), soft=2.6)
    road = [(-0.34, -0.40), (0.10, -0.40), (0.30, -0.27), (0.29, -0.13), (0.08, -0.04), (0.00, 0.03), (0.05, 0.09), (0.155, 0.13), (0.16, 0.20), (0.09, 0.28),
            (0.015, 0.28), (0.055, 0.19), (0.03, 0.155), (-0.10, 0.11), (-0.155, 0.02), (-0.09, -0.09), (0.05, -0.17), (0.06, -0.22), (-0.08, -0.28)]
    cut([(x, z) for x, z in road], 0.05, 'cream', (0, -0.185, 0), bevel=0.012)
    pennon(0.05, 0.80, 0.42, 0.26, 'red', pole=0.56, y=-0.10, r=0.024)
    for x, z, k in ((-0.32, -0.02, 0.9), (0.42, -0.02, 0.7), (-0.44, -0.20, 0.75)):
        with at((x, -0.12, z), s=k):
            lathe([(0.03, 0), (0.03, 0.06)], 'plank', seg=12)
            lathe([(0.0, 0.05), (0.13, 0.05), (0.075, 0.17), (0.095, 0.17), (0, 0.33)], 'greendark', seg=20)


@icon('in_codex', 'nav', elev=16)
def in_codex():
    with at(rot=(-14, 0, 0)):
        book(0.50, 0.70, cover='greenp')
        helm_stamp(0.31, (-0.265, -0.105, 0.03), 'reddark', d=0.03)
        for i, q in enumerate((0.21, 0.09, -0.03, -0.15)):
            block((0.26 - 0.07 * (i % 2), 0.012, 0.042), 'leatherp', (0.26 - 0.035 * (i % 2), -0.106, q), bevel=0.0)
        cut([(0.30, 0.30), (0.40, 0.30), (0.40, -0.54), (0.35, -0.47), (0.30, -0.54)], 0.022, 'red', (-0.33, -0.05, 0.02), bevel=0.004)


@icon('in_achievements', 'nav', elev=12)
def in_achievements():
    cup()


@icon('in_board', 'nav', elev=16)
def in_board():
    podium()
    for x, z, m in ((0, 0.55, 'red'), (-0.34, 0.39, 'greenp'), (0.34, 0.28, 'violet')):
        pawn(0.42, m, (x, 0, z))


@icon('in_record', 'nav', elev=8)
def in_record():
    scroll_sheet(0.84, 0.76, curl=0.085)
    for s in (-1, 1):
        with at((s * 0.20, -0.13 - 0.05 * (s > 0), -0.24), (0, -s * 40, 0)):
            sword(L=0.62, w=0.125, grip=0.13, guard=0.28)


@icon('in_settings', 'nav', elev=14, turn=16)
def in_settings():
    gear(0.5, 8, 0.18)


def dish():
    """The slot's round wooden dish: a rim turned proud of a darker bed, its edge worn pale."""
    disc(0.50, 0.12, 'plank', edge=0.04)
    torus(0.435, 0.062, 'oak', (0, -0.060, 0), seg=72, flat=0.8)
    disc(0.375, 0.02, 'walnutw', (0, -0.060, 0))
    torus(0.23, 0.007, 'leatherdark', (0, -0.071, 0), seg=48)
    for a0, a1 in ((20, 58), (118, 190), (236, 262), (300, 334)):
        sweep([(0.452 * math.cos(math.radians(a)), -0.106, 0.452 * math.sin(math.radians(a))) for a in range(a0, a1 + 1, 6)], (0.007, 0.017), 'beech', normal=(0, 1, 0), steps=1, seg=10)


@icon('slot_empty', elev=6)
def slot_empty():
    dish()


@icon('slot_locked', elev=6)
def slot_locked():
    dish()
    for s in (1, -1):
        with at((0, -0.17 - 0.035 * s, 0), (0, s * 38, 0)):
            block((1.08, 0.055, 0.205), 'oakx' if s > 0 else 'beechx', (0, 0, 0), bevel=0.016)
            for q in (-1, 1):
                ball(0.036, 'iron', (q * 0.44, -0.028, 0), scale=(1, 0.7, 1))


@icon('in_arena', 'nav', elev=36)
def in_arena():
    lathe([(0.27, 0.05), (0.27, 0.10), (0.35, 0.10), (0.35, 0.19), (0.43, 0.19), (0.43, 0.29), (0.50, 0.29), (0.50, 0.35), (0.56, 0.35), (0.56, 0.0)], 'stonelite', seg=72, scale=(1.05, 1, 1))
    lathe([(0.275, 0.06), (0, 0.065)], 'sand', seg=56)
    torus(0.555, 0.030, 'stonep', (0, 0, 0.345), axis='z', seg=72)
    for i in range(13):
        a = math.radians(-168 + 26 * i)
        with at((0.575 * math.cos(a), 0.555 * math.sin(a), 0.06), (0, 0, math.degrees(a) + 90)):
            cut([(-0.065, 0), (0.065, 0), (0.065, 0.12), (0.045, 0.175), (0, 0.195), (-0.045, 0.175), (-0.065, 0.12)], 0.05, 'opening', bevel=0.0)
    for i in range(22):
        a = 2 * math.pi * i / 22
        for q, z, m in ((0.39, 0.20, 1), (0.465, 0.30, 0)):
            ball(0.028, ('red', 'cream', 'greenp', 'gold')[(i * 3 + m) % 4], (q * 1.04 * math.cos(a + m * 0.14), q * math.sin(a + m * 0.14), z + 0.02))
    for s in (-1, 1):
        pennon(s * 0.47, 1.00, 0.34, 0.24, 'red' if s < 0 else 'greenp', pole=0.68, flip=s, y=0.12, r=0.022)


@icon('in_tasks', 'nav', elev=8, roll=-6)
def in_tasks():
    cut(rrect(0.80, 1.02, 0.06), 0.07, 'plank', bevel=0.018)
    cut(rrect(0.67, 0.84, 0.02), 0.03, 'paper', (0, -0.045, -0.04), bevel=0.008)
    cut(rrect(0.34, 0.12, 0.03), 0.10, 'gold', (0, -0.05, 0.44), bevel=0.02)
    torus(0.062, 0.026, 'gold', (0, -0.04, 0.53))
    for i in range(3):
        z = 0.205 - 0.245 * i
        tick(0.26, (-0.19, -0.085, z), 'greenp', w=0.26, d=0.22)
        block((0.24, 0.012, 0.062), 'leatherp', (0.14, -0.063, z - 0.01), bevel=0.0)


@icon('in_checkin', 'nav', elev=10)
def in_checkin():
    calendar()
    for r in range(2):
        for c in range(3):
            if (r, c) != (1, 2):
                cut(rrect(0.165, 0.135, 0.02), 0.03, 'parchdark', (-0.245 + 0.245 * c, -0.035, 0.09 - 0.22 * r), bevel=0.006)
    tick(0.60, (0.16, -0.12, -0.16), 'greenp', w=0.22, d=0.16)


@icon('in_season', 'nav', elev=6)
def in_season():
    laurel(0.43, 12, 152, 7, 0.23, 0.13)
    star(0.33, 'gold', (0, -0.02, 0.03), h=0.13)
    ball(0.06, 'red', (0, -0.05, -0.43))
    for s in (-1, 1):
        cut([(0, -0.43), (s * 0.06, -0.40), (s * 0.24, -0.56), (s * 0.13, -0.58), (s * 0.10, -0.66), (0, -0.50)][::s], 0.05, 'red', (0, -0.01, 0), bevel=0.01)


@icon('in_first', 'nav', elev=20, turn=-28)
def in_first():
    giftbox()
    with at(rot=(0, 0, 28)):
        bow(1.05, (0, 0, 0.57))


@icon('in_month', 'nav', elev=10)
def in_month():
    cut(rrect(0.84, 0.92, 0.06), 0.08, 'gold', bevel=0.018)
    cut(rrect(0.68, 0.62, 0.03), 0.03, 'cream', (0, -0.04, -0.09), bevel=0.006)
    for i in range(3):
        x = (i - 1) * 0.24
        sweep([(x, 0.09, 0.44), (x, 0.05, 0.545), (x, -0.04, 0.545), (x, -0.085, 0.44), (x, -0.06, 0.37)], 0.032, 'red', seg=14)
    with at((0, -0.18, -0.045), (10, 0, 0)):
        gem(0.29, crown=0.46, table=0.56, deep=1.0)


@icon('in_offer', 'nav', elev=6, roll=-20)
def in_offer():
    P = [(-0.43, -0.52), (0.43, -0.52), (0.43, 0.20), (0.18, 0.45), (-0.18, 0.45), (-0.43, 0.20)]
    cut(P, 0.09, 'gold', bevel=0.022)
    cut([(x * 0.84, z * 0.88 - 0.01) for x, z in P], 0.03, 'cream', (0, -0.045, 0), bevel=0.008)
    torus(0.075, 0.028, 'gold', (0, -0.05, 0.28))
    disc(0.06, 0.02, 'opening', (0, -0.055, 0.28), edge=0.004)
    sweep([(0, -0.09, 0.28), (0.02, -0.12, 0.38), (0.09, -0.06, 0.50), (0.20, 0, 0.53), (0.25, 0.04, 0.43)], 0.028, 'red', seg=12)
    star(0.31, 'red', (0, -0.06, -0.14), h=0.11)


@icon('in_noads', 'nav', elev=6)
def in_noads():
    w, h = 1.0, 0.80
    hollow(rrect(w, h, 0.05), rrect(w - 0.24, h - 0.24, 0.02), 0.10, 'gold', bevel=0.022)
    cut(rrect(w - 0.2, h - 0.2, 0.02), 0.03, 'cream', (0, 0.02, 0), bevel=0)
    cut([(-0.40, -0.28), (0.40, -0.28), (0.40, -0.12), (0.22, 0.05), (0.06, -0.10), (-0.14, 0.12), (-0.40, -0.14)], 0.03, 'leaf', (0, 0.0, 0), bevel=0.004)
    disc(0.075, 0.03, 'orange', (0.17, 0.0, 0.17))
    with at((0, -0.12, 0), (0, -40, 0)):
        block((1.24, 0.09, 0.15), 'red', (0, 0, 0), bevel=0.03)


@icon('in_pass', 'nav', elev=8, roll=12)
def in_pass():
    cut(slip(0.58, 0.36, 0.10), 0.09, 'gold', bevel=0.022)
    for s in (-1, 1):
        line([(-0.46, s * 0.285), (0.46, s * 0.285)], 0.014, 'golddark', y=-0.047)
    crown_flat(0.33, (0, -0.05, -0.02))


def crown_flat(s, loc, mat='red', stones='goldlite'):
    """A crown cut out of a board, for what is stamped with one: s = half its width."""
    P = [(-0.80, -0.62), (0.80, -0.62), (1.0, 0.45), (0.50, -0.02), (0.0, 0.74), (-0.50, -0.02), (-1.0, 0.45)]
    with at(loc):
        cut([(x * s, z * s) for x, z in P], 0.06, mat, bevel=0.014)
        for x, z in ((-1.0, 0.52), (0, 0.82), (1.0, 0.52)):
            ball(0.13 * s, mat, (x * s, -0.01, z * s))
        stroke([(-0.72 * s, -0.40 * s), (0.72 * s, -0.40 * s)], 0.17 * s, 0.03, stones, y=-0.034)


@icon('in_fund', 'nav', elev=14)
def in_fund():
    lathe([(0.20, 0), (0.22, 0.02), (0.29, 0.30), (0.34, 0.31), (0.35, 0.40), (0.30, 0.415), (0.28, 0.37), (0, 0.37)], 'orange', seg=48)
    torus(0.335, 0.020, 'reddark', (0, 0, 0.31), axis='z', seg=48)
    lathe([(0.29, 0.375), (0, 0.40)], 'leatherdark', seg=32)
    sweep([(0, 0, 0.36), (0.015, 0, 0.50), (0, 0, 0.62)], 0.032, 'leafdark', seg=12)
    from iconkit import leaf
    for s in (-1, 1):
        leaf(0.0, 0.41, 90 - s * 60, 0.42, 0.23, 'leaf', y=-0.05, d=0.05)
    gem(0.29, loc=(0, -0.05, 0.93), crown=0.46, table=0.56, deep=1.0)


@icon('in_rankfund', 'nav', elev=16)
def in_rankfund():
    podium()
    gem(0.25, loc=(0, -0.02, 0.83), crown=0.46, table=0.56, deep=0.98)
    for x, z in ((-0.34, 0.505), (0.34, 0.395)):
        gem(0.115, loc=(x, 0, z), crown=0.46, table=0.56, deep=0.98)
