"""Icons: the troop cards - four empty fronts by rarity, the carved back, and "any troop".

A front fills its picture: the interface rounds the corners and strokes the edge itself, and lays the
troop, its number and a bar over the middle, so all that is drawn here is the frame (inside 8 % of the
width) and a quiet parchment field.
"""
import math

from iconkit import at, crown, cut, disc, hollow, icon, jewel, line, rrect, star, stroke, torus
from iconparts import card_frame
from prim import ball, block

W, H = 0.75, 1.0
CARD = {'use': 'card', 'elev': 0, 'frame': (W, 0, 0)}
RIM = 0.054


def corners(mat, a=0.15, t=0.030, y=-0.040, rivet=None):
    """A metal corner over each corner of the frame."""
    for sx in (-1, 1):
        for sz in (-1, 1):
            with at((sx * (W / 2 + 0.01), y, sz * (H / 2 + 0.01)), s=(1, 1, 1)):
                w = RIM + 0.016
                P = [(0, 0), (-sx * a, 0), (-sx * (a - 0.02), -sz * w), (-sx * (w + 0.03), -sz * w), (-sx * w, -sz * (w + 0.03)), (-sx * w, -sz * (a - 0.02)), (0, -sz * a)]
                cut(P, t, mat, bevel=0.007)
                ball(0.0125, rivet or mat, (-sx * 0.040, -t / 2, -sz * 0.040))


def quiet(col='parchdark'):
    """The field's own ornament: a thin line and a hint of a lozenge, low contrast."""
    line([(x, z) for x, z in rrect(W - 2 * RIM - 0.075, H - 2 * RIM - 0.075, 0.03)], 0.0032, col, y=0.014, closed=True, seg=6, steps=1)


@icon('card_common', **CARD)
def card_common():
    card_frame(W, H, RIM, 'oak', edge='walnut')
    quiet()
    for sx in (-1, 1):
        for sz in (-1, 1):
            ball(0.0165, 'iron', (sx * (W / 2 - 0.030), -0.026, sz * (H / 2 - 0.030)))


@icon('card_rare', **CARD)
def card_rare():
    card_frame(W, H, RIM, 'greenp', edge='copper')
    quiet()
    corners('copper', rivet='goldlite')


@icon('card_epic', **CARD)
def card_epic():
    card_frame(W, H, RIM, 'violet', edge='silver')
    quiet()
    corners('silver', a=0.18, rivet='white')
    for sz in (-1, 1):
        with at((0, -0.030, sz * (H / 2 - 0.028)), (0, 45, 0)):
            cut(rrect(0.040, 0.040, 0.004), 0.03, 'silver', bevel=0.006)


@icon('card_legendary', **CARD)
def card_legendary():
    card_frame(W, H, RIM, 'gold', edge='goldlite', field='cream')
    quiet('golddark')
    corners('goldlite', a=0.20, rivet='gold')
    for sx in (-1, 1):
        for sz in (-1, 1):
            jewel(0.021, 0.021, 'rubyg', (sx * (W / 2 - 0.030), -0.056, sz * (H / 2 - 0.030)), h=0.014, w=0.006, rim='golddark')
        jewel(0.017, 0.030, 'rubyg', (sx * (W / 2 - 0.028), -0.026, 0), h=0.014, w=0.006, rim='golddark')
    for sz in (-1, 1):
        jewel(0.030, 0.017, 'rubyg', (0, -0.026, sz * (H / 2 - 0.028)), h=0.014, w=0.006, rim='golddark')


def back_face(gold='gold', field='plank'):
    """The carved back: a board, a sunk lozenge pattern, a round plaque with the crown."""
    block((W + 0.1, 0.03, H + 0.1), field, (0, 0.03, 0), bevel=0.0)
    hollow(rrect(W + 0.06, H + 0.06, 0.04), rrect(W - 0.115, H - 0.115, 0.04), 0.06, 'walnutw', bevel=0.012)
    hollow(rrect(W - 0.105, H - 0.105, 0.04), rrect(W - 0.140, H - 0.140, 0.03), 0.075, gold, bevel=0.005)
    # diagonal laths across the board: a lattice, cut off by the frame
    s = 0.170
    for k in range(-5, 6):
        for d in (-1, 1):
            c = k * s
            P = []
            for x in (-0.34, 0.34):
                P.append((x, d * x + c))
            (x0, z0), (x1, z1) = P
            zmax = 0.44

            def clip(x, z):
                if abs(z) <= zmax:
                    return x, z
                zz = max(-zmax, min(zmax, z))
                return (zz - c) / d, zz
            a, b = clip(x0, z0), clip(x1, z1)
            if (b[0] - a[0]) < 0.05:
                continue
            stroke([a, b], 0.020, 0.024, 'walnut', y=0.012)
    for i in range(-2, 3):
        for j in range(-3, 4):
            x, z = i * s, j * s
            if abs(x) < 0.32 and abs(z) < 0.45 and math.hypot(x, z) > 0.27:
                ball(0.013, 'golddark', (x, -0.004, z))


@icon('card_back', **CARD)
def card_back():
    back_face()
    disc(0.245, 0.05, 'red', (0, 0.0, 0), dome=0.012)
    torus(0.245, 0.026, 'gold', (0, -0.022, 0))
    torus(0.200, 0.007, 'goldlite', (0, -0.040, 0))
    with at((0, -0.18, -0.100), (12, 0, 0)):
        crown(0.128, 0.170)


def small_card(w, h, mat, loc=(0, 0, 0), rot=0, front='paper', t=0.05):
    with at(loc, (0, rot, 0)):
        cut(rrect(w, h, 0.07), t, mat, bevel=0.016)
        cut(rrect(w - 0.10, h - 0.10, 0.05), 0.02, front, (0, -t / 2, 0), bevel=0.005)


@icon('card_any', elev=4)
def card_any():
    small_card(0.62, 0.86, 'plank', (-0.17, 0.05, 0.02), -13, 'red')
    with at((-0.17, 0.05, 0.02), (0, -13, 0)):
        hollow([(-0.17, 0), (0, -0.29), (0.17, 0), (0, 0.29)], [(-0.125, 0), (0, -0.215), (0.125, 0), (0, 0.215)], 0.03, 'gold', (-0.03, -0.035, 0), bevel=0.004)
        hollow([(-0.215, 0), (0, -0.36), (0.215, 0), (0, 0.36)], [(-0.20, 0), (0, -0.335), (0.20, 0), (0, 0.335)], 0.03, 'gold', (-0.03, -0.035, 0), bevel=0.002)
    small_card(0.62, 0.86, 'oak', (0.10, -0.03, 0), 9)
    with at((0.10, -0.075, 0.0), (0, 9, 0)):
        R = 0.135
        P = [(-R, 0.13)] + [(R * math.cos(math.radians(180 - a)), 0.145 + R * math.sin(math.radians(180 - a))) for a in range(20, 215, 20)]
        P += [(0.035, 0.0), (0.0, -0.055), (0.0, -0.13)]
        sweep_q(P)
        ball(0.052, 'walnut', (0, 0, -0.235), scale=(1, 0.6, 1))


def sweep_q(P):
    stroke(P, 0.085, 0.05, 'walnut', steps=5)
