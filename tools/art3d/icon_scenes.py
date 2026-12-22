"""Pictures that fill their frame: the expedition's bonus cards (`buff_*`) and the adventure
page's banners (`bn_*`). Built on the toy theatre of iconstage.py.

What the page covers: a card's lower two fifths carry its text; a banner's lower corners carry
its title and its price, and in landscape only the middle half of its height is seen. So the
subject stands in the upper half of a card, and in the middle band of a banner."""
import math
import random

import pose
import troops
from form import sweep
from icon_packs import sack
from iconfolk import figure
from iconkit import at, coin, cut, icon, line, ngon, paints, pennon, star, torus
from iconparts import calendar, gate, nugget, pawn, round_shield, sword
from iconplaces import ashlar, battlement, castle, oak_tree, pine, rock, tuft, watchtower, way
from iconstage import EVENING, FIELD, MORNING, ROOM, arc, cloud, flame, glow, ground, hexfield, hills, sky, sun, tent, tone
from prim import ball, block, lathe, rod

# ---------------------------------------------------------------- the expedition's bonus cards

CARD = {'elev': 14, 'frame': (1.90, 0.0, 0.04), 'deep': 1.4, 'key': 2.35, 'ambient': 0.62}


def yard(sunx=-0.56, sunz=0.56, rays=0, board=True):
    """The common ground of the six: a morning sky, two hills, the board's hexes in front."""
    sky(MORNING, y=2.0, top=1.35, low=0.0, w=5)
    sun(sunx, sunz, 0.17, y=1.86, rays=rays)
    cloud(-0.62 if sunx > 0 else 0.62, 0.60, 0.62, y=1.85)
    hills(1.55, 0.10, 0.12, '#a5b552', 3, w=5, freq=1.6)
    hills(1.25, -0.02, 0.10, '#84a13f', 8, w=5, freq=1.9)
    ground('#6d9034', y1=1.3 if board else -0.36, w=5, z=-0.04)
    if board:
        hexfield(-1.2, 1.2, -5.4, 1.1, r=0.42, cols=FIELD[:4], weights=(1, 1, 1, 1), seed=7)


@icon('buff_gold', 'card', **CARD)
def buff_gold():
    yard()
    with at((0, 0.10, 0), (0, 0, 10)):
        sack('burlap', s=0.98)
        for i, (x, y, z, r) in enumerate(((-0.2, -0.12, 0.72, 60), (0.02, -0.2, 0.76, 74), (0.21, -0.08, 0.74, 58), (-0.08, 0.1, 0.82, 66), (0.13, 0.12, 0.84, 70), (0, -0.02, 0.88, 78))):
            coin(0.17, 0.05, 'gold', (x, y, z), rot=(r - 90, 14 * (-1) ** i, 20 * i))
    for i, (x, y) in enumerate(((-0.56, -0.30), (0.60, -0.26), (-0.36, -0.52), (0.36, -0.56), (0.02, -0.66), (0.74, -0.52), (-0.76, -0.55))):
        coin(0.135, 0.045, 'gold', (x, y, 0.03), rot=(-84, 0, 30 * i))
    tuft(-0.75, -0.05)
    tuft(0.76, 0.05)


@icon('buff_army', 'card', **CARD)
def buff_army():
    yard(0.0, 0.50, rays=14, board=False)
    hexfield(-1.2, 1.2, -5.4, -0.78, r=0.42, cols=FIELD[:4], weights=(1, 1, 1, 1), seed=7)
    for x, z, a, k, y in ((-0.40, 0.42, -17, 0.86, 0.10), (0.40, 0.42, 17, 0.86, 0.10), (0.0, 0.46, 0, 0.98, -0.12)):
        with at((x, y, z), (0, a, 0), k):
            sword(L=0.74, w=0.17, grip=0.19, guard=0.33)
            ball(0.105, 'skinp', (0, -0.02, -0.105), scale=(1.05, 1, 0.95))
            for i in range(4):
                ball(0.043, 'skinp', (-0.066 + 0.044 * i, -0.105, -0.095), scale=(0.62, 0.9, 1.25))
            lathe([(0.17, -1.6), (0.155, -0.42), (0.125, -0.24), (0, -0.24)], 'greenp', seg=40)
            lathe([(0.120, -0.30), (0.150, -0.285), (0.156, -0.20), (0.125, -0.175)], 'leatherp', seg=40)
            torus(0.152, 0.016, 'gold', (0, 0, -0.24), axis='z')


@icon('buff_heal', 'card', **CARD)
def buff_heal():
    yard()
    # the wall, a bite out of its crest on the right where the new stones go
    rnd = random.Random(3)
    bw, bh = 0.27, 0.155
    for r in range(6):
        for c in range(-1, 8):
            x = -0.98 + (c + (0.5 if r % 2 else 0)) * bw
            if r >= 4 and x > (0.10 if r == 4 else -0.13):
                continue
            m = rnd.choice(('stonelite', 'stonelite', 'stonep', 'stonelite2'))
            block((bw - 0.018, 0.30, bh - 0.016), m, (x, 0.42 + rnd.uniform(-0.008, 0.008), bh * (r + 0.5)), bevel=0.018)
    for x in (-0.86, -0.50):
        block((0.21, 0.30, 0.17), 'stonelite', (x, 0.42, bh * 6 + 0.08), bevel=0.018)
    for x, z, a in ((0.24, bh * 4.52, 0), (0.50, bh * 4.52, 0)):           # fresh stones, warm clay
        block((bw - 0.02, 0.30, bh - 0.016), tone('#d9793f'), (x, 0.42, z), rot=(0, math.radians(a), 0), bevel=0.018)
    block((0.52, 0.27, 0.028), tone('#fff3d6'), (0.36, 0.41, bh * 4.02), bevel=0.008)
    with at((0.10, -0.12, 0.0), (0, 0, -16), 0.72):
        figure('greenp', 'red', hat='cap', apron='parchdark', left=(-0.36, -0.26, 0.78), right=(0.42, -0.02, 1.02))
        with at((0.46, -0.05, 1.08), (0, 50, 0)):                       # the trowel
            rod(0.028, 0.18, 'plank', (0, 0, 0.0))
            rod(0.014, 0.14, 'steel', (0, 0, 0.14))
            cut([(-0.10, 0.18), (0.10, 0.18), (0, 0.44)], 0.022, 'edge', bevel=0.006)
        block((0.27, 0.16, 0.13), tone('#d9793f'), (-0.37, -0.33, 0.90), bevel=0.018)
    for x, y, z in ((-0.62, -0.12, 0.07), (-0.38, -0.20, 0.07), (-0.50, -0.14, 0.20)):
        block((0.23, 0.16, 0.125), tone('#d9793f'), (x, y, z), bevel=0.018)
    with at((0.66, -0.18, 0)):
        lathe([(0, 0), (0.125, 0), (0.165, 0.24), (0.145, 0.24), (0.14, 0.20), (0, 0.20)], 'planky', seg=36)
        lathe([(0, 0.195), (0.142, 0.195), (0.0, 0.25)], tone('#efe2c4'), seg=30)
        for z in (0.05, 0.18):
            torus(0.132 + z * 0.17, 0.012, 'iron', (0, 0, z), axis='z')


@icon('buff_guard', 'card', **CARD)
def buff_guard():
    paints('#7a8f3e')
    yard()
    block((2.6, 0.30, 0.98), 'stonelite', (0, 0.55, 0.49), bevel=0.015)
    block((2.6, 0.34, 0.05), 'stonep', (0, 0.55, 0.97), bevel=0.012)
    battlement(2.0, 0.46, 0.99, 7, size=(0.17, 0.14, 0.16))
    for sd, x in ((3, -0.66), (6, 0.66)):
        ashlar(0.60, 0.85, 0.395, 0.05, x=x, seed=sd, n=8, bw=0.17, bh=0.075)
    gate(0.52, 0.72, 0.38)
    way([(0, 0.35, 0.25), (0, -0.6, 0.25), (0, -2.0, 0.25), (0, -4.0, 0.25), (0, -6.5, 0.25)], mat=tone('#c9ab7b'), edge=tone('#8d6a45'), z=0.022, wob=0.0)
    pose.FRAME = (None, 0)
    for s in (-1, 1):
        with at((s * 0.53, -0.22, 0.02), (0, 0, 12 * s), (0.86 * s, 0.86, 0.86)):
            troops.MODELS['guard']()


@icon('buff_wreck', 'card', **CARD)
def buff_wreck():
    yard()
    rnd = random.Random(5)
    bw, bh = 0.25, 0.16
    for r in range(7):                                                    # the wall at the right, breached
        for c in range(6):
            x = 0.20 + (c + (0.5 if r % 2 else 0)) * bw
            q = math.hypot(x - 0.26, (bh * (r + 0.5) - 0.50) * 1.0)
            if q < 0.26:
                continue
            j = max(0, 0.42 - q) * 0.4
            block((bw - 0.018, 0.34, bh - 0.016), rnd.choice(('stonelite', 'stonep', 'stonelite2')), (x + j * 0.3, 0.30 + rnd.uniform(-j, j) * 0.4, bh * (r + 0.5)),
                  rot=(0, rnd.uniform(-j, j) * 2.0, rnd.uniform(-j, j)), bevel=0.018)
    for i, (x, z, a, k) in enumerate(((0.10, 0.86, 30, .8), (0.02, 0.70, -24, .62), (0.30, 0.98, 50, .7), (-0.06, 0.98, 12, .5), (0.20, 1.10, -40, .5), (0.12, 0.24, 20, .7))):
        block((bw * k, 0.16 * k, bh * k), 'stonelite' if i % 2 else 'stonep', (x, -0.05, z), rot=(0.4, math.radians(a), 0.5), bevel=0.016)
    for i, (x, y, k) in enumerate(((0.22, -0.18, .8), (0.42, -0.28, .6), (0.06, -0.34, .55), (0.62, -0.12, .8))):
        block((bw * k, 0.2 * k, bh * k), 'stonep' if i % 2 else 'stonelite', (x, y, bh * k / 2), rot=(0, 0, i * 0.7), bevel=0.016)
    cut([p for k in range(9) for p in ((0.28 * math.cos(k * 2 * math.pi / 9), 0.28 * math.sin(k * 2 * math.pi / 9)), (0.13 * math.cos((k + .5) * 2 * math.pi / 9), 0.13 * math.sin((k + .5) * 2 * math.pi / 9)))],
        0.03, tone('#ffd45c'), (0.14, 0.10, 0.52), bevel=0.0)
    # the ram: a trunk with an iron head, hung in a wheeled frame
    with at((-0.42, 0.02, 0)):
        rod(0.125, 0.98, 'oakx', (-0.02, 0, 0.50), rot=(0, math.pi / 2, 0), bevel=0.02)
        with at((0.44, 0, 0.50), (0, 90, 0)):
            lathe([(0.0, -0.06), (0.150, -0.06), (0.158, 0.02), (0.150, 0.10), (0.095, 0.17), (0.0, 0.19)], 'steel', seg=40)
            torus(0.156, 0.022, 'iron', (0, 0, -0.03), axis='z')
        for x in (-0.36, 0.0):
            torus(0.128, 0.022, 'iron', (x, 0, 0.50), axis='x')
        for y in (-0.21, 0.21):
            block((0.86, 0.07, 0.09), 'plankx', (-0.06, y, 0.19), bevel=0.016)
            for s in (-1, 1):
                sweep([(-0.06 + s * 0.34, y, 0.20), (-0.06, y * 0.9, 0.92)], 0.040, 'plank', shape=4, seg=12, steps=1)
            for x in (-0.36, 0.24):
                with at((x, y * 1.25, 0.145), (90, 0, 0)):
                    lathe([(0, -0.035), (0.145, -0.035), (0.145, 0.035), (0, 0.035)], 'oak', seg=36)
                    torus(0.142, 0.020, 'iron', (0, 0, 0), axis='z')
                    ball(0.040, 'gold', (0, 0, 0.04), scale=(1, 1, 0.7))
        rod(0.045, 0.56, 'plank', (-0.06, 0, 0.92), rot=(math.pi / 2, 0, 0))
        for x in (-0.30, 0.18):
            sweep([(-0.06, 0, 0.92), (x, 0, 0.60)], 0.018, 'burlap', seg=10, steps=1)


@icon('buff_income', 'card', **CARD)
def buff_income():
    yard()
    with at((0, 0.05, 0), (0, 0, -16)):
        block((1.02, 0.56, 0.13), 'walnutx', (0, 0, 0.065), bevel=0.025)
        for s in (-1, 1):
            block((0.14, 0.17, 0.86), 'oak', (s * 0.38, 0, 0.52), bevel=0.022)
            block((0.17, 0.20, 0.06), 'gold', (s * 0.38, 0, 0.17), bevel=0.012)
        block((1.02, 0.23, 0.17), 'oakx', (0, 0, 0.93), bevel=0.026)
        for s in (-1, 1):
            ball(0.034, 'gold', (s * 0.38, -0.118, 0.93), scale=(1, .6, 1))
        lathe([(0.082, 0.46), (0.082, 1.16), (0, 1.16)], 'steel', seg=30)
        for k in range(13):
            torus(0.082, 0.014, 'edge', (0, 0, 0.50 + k * 0.052), axis='z', seg=30)
        block((0.44, 0.24, 0.10), 'iron', (0, 0, 0.455), bevel=0.018)
        lathe([(0.0, 0.33), (0.13, 0.33), (0.145, 0.42), (0, 0.42)], 'steel', seg=36)
        rod(0.040, 0.92, 'beech', (0, 0, 1.14), rot=(0, math.pi / 2, 0))       # the bar that turns it
        for s in (-1, 1):
            ball(0.082, 'red', (s * 0.46, 0, 1.14))
        lathe([(0, 0.13), (0.24, 0.13), (0.20, 0.18), (0.20, 0.235), (0, 0.235)], 'iron', seg=40)
        coin(0.175, 0.06, 'gold', (0, -0.02, 0.265), rot=(-90, 0, 0))
    for i, (x, y, n) in enumerate(((0.66, -0.36, 4), (0.42, -0.50, 2), (-0.62, -0.42, 3), (-0.36, -0.56, 1), (0.08, -0.60, 1))):
        for k in range(n):
            coin(0.135, 0.055, 'goldlite' if k % 2 else 'gold', (x + 0.012 * (-1) ** k, y, 0.03 + 0.058 * k), rot=(-90, 0, 20 * k))


# ---------------------------------------------------------------- the adventure page's banners

W = 5.2
BANNER = {'elev': 24, 'frame': (W, 0.0, 0.35), 'deep': 2.6, 'key': 2.35, 'ambient': 0.62}


def country(cols=MORNING, sunx=-1.2, field=True, tiles='#5f7f2e', hill=('#a5b552', '#84a13f'), clouds=((-0.35, 0.82, .7), (2.1, 0.80, .8)), back=1.35):
    sky(cols, y=2.3, top=1.05, low=-0.35, w=8)
    if sunx is not None:
        sun(sunx, 0.24, 0.20, y=2.15)
    for x, z, s in clouds:
        cloud(x, z - 0.50, s, y=2.1)
    hills(1.9, 0.0, 0.16, hill[0], 4, w=8, freq=1.2)
    hills(1.55, -0.03, 0.12, hill[1], 9, w=8, freq=1.5)
    ground(tiles, y0=-4, y1=back + 0.3, w=8, z=-0.04)
    if field:
        hexfield(-2.9, 2.9, -2.9, back, r=0.40)


@icon('bn_campaign', 'banner', **BANNER)
def bn_campaign():
    country()
    P = [(-0.10, -2.4, 0.24), (-0.30, -1.6, 0.21), (-0.95, -1.18, 0.18), (-0.85, -0.68, 0.16), (-0.20, -0.62, 0.15), (0.25, -0.92, 0.15), (0.78, -0.78, 0.14), (0.98, -0.35, 0.13), (1.02, -0.02, 0.12)]
    way(P, z=0.022)
    with at((1.12, 0.38, 0.0), (0, 0, -14), 0.50):
        castle()
    for x, y, m in ((-0.98, -0.98, 'red'), (-0.10, -0.68, 'red'), (0.72, -0.80, 'gold')):     # stations along the way
        lathe([(0, 0), (0.105, 0), (0.105, 0.035), (0.085, 0.05), (0, 0.05)], 'stonelite', (x, y, 0.03), seg=30)
        with at((x, y, 0.06), s=0.55):
            pennon(0, 0.60, 0.40, 0.24, m, pole=0.60, y=0, r=0.026)
    for x, y, s in ((-2.3, 0.1, .62), (-1.95, 0.55, .55), (-1.55, 0.15, .62), (-2.45, -0.5, .62), (-1.25, 0.75, .5), (2.15, 0.5, .60), (2.45, 0.05, .62), (1.95, -0.25, .52), (-1.75, -0.9, .52), (2.35, -0.9, .6), (0.05, 0.85, .45)):
        pine(x, y, s, z=0.01)
    for x, y, s in ((-0.75, 0.15, .62), (1.65, -0.75, .62), (-1.55, -0.55, .55), (0.15, 0.25, .5)):
        oak_tree(x, y, s, z=0.01)
    for x, y, r in ((0.25, -1.30, .11), (-2.0, -1.25, .13), (0.42, -1.33, .07)):
        rock(r, (x, y, 0.05), 'stonep', 3)


@icon('bn_quick', 'banner', **BANNER)
def bn_quick():
    country(sunx=0.0, clouds=((-1.2, 0.80, .7), (1.25, 0.82, .8)))
    for s, roof, t in ((-1, 'red', 30), (1, 'greenp', -30)):
        with at((s * 1.50, 0.10, 0), (0, 0, t * 1.15), 0.52):
            castle(roof=roof, flag=roof)
        for i in range(3):
            for k in range(2):
                pawn(0.36, roof, (s * (0.30 + 0.27 * k + 0.05 * i), 0.10 - 0.36 * i, 0.03))
    way([(-1.30, -0.30, 0.13), (-0.5, -0.26, 0.14), (0, -0.25, 0.15), (0.5, -0.26, 0.14), (1.30, -0.30, 0.13)], z=0.022)
    for x, y, s in ((-2.45, 0.55, .6), (2.45, 0.55, .6), (-0.72, 0.85, .5), (0.72, 0.85, .5), (-0.45, 1.0, .42), (0.42, 1.05, .42), (-2.4, -0.75, .55), (2.4, -0.75, .55)):
        pine(x, y, s, z=0.01)
    for x, y, s in ((0, 0.9, .5), (-0.95, -1.0, .5), (0.95, -1.05, .5)):
        oak_tree(x, y, s, z=0.01)


def table(y1=1.4):
    """A room: a wall of boards behind a table top."""
    sky(ROOM, y=2.3, top=1.1, low=-0.4, w=8)
    for i in range(12):
        block((0.64, 5.6, 0.12), 'oak' if i % 2 else 'plank', (-3.6 + 0.655 * i, y1 - 2.8, -0.06), bevel=0.014)


@icon('bn_daily', 'banner', **BANNER)
def bn_daily():
    table()
    # the day's leaf, large, standing in the middle
    with at((0, 0.25, 0.46), (-10, 0, 0), 1.0):
        calendar()
        for r in range(3):
            for c in range(4):
                x, z = -0.285 + 0.19 * c, 0.075 - 0.18 * r
                today = (r, c) == (1, 2)
                block((0.15, 0.03, 0.14), 'red' if today else tone('#e2c48c' if (r, c) > (1, 2) else '#c9d58b'), (x, -0.045, z), bevel=0.010)
                if today:
                    star(0.105, 'goldlite', (x, -0.085, z), 0.05)
                elif (r, c) < (1, 2):
                    line([(x - 0.04, z), (x - 0.012, z - 0.034), (x + 0.045, z + 0.038)], 0.013, 'greendark', y=-0.068, steps=1)
    # hex cards round it, a piece of the board on each
    R = 0.46
    cards = [(-0.92, -0.18, '#7c9f3b', 'castle'), (0.92, -0.18, '#7c9f3b', 'tower'), (-1.62, 0.22, '#b5813e', 'rock'), (1.62, 0.22, '#d0ab48', 'gold'),
             (-1.62, -0.62, '#8aaa46', 'pines'), (1.62, -0.62, '#8aaa46', 'oak'), (-2.34, -0.2, '#7c9f3b', 'oak'), (2.34, -0.2, '#7c9f3b', 'pines'),
             (-0.5, -0.98, '#8aaa46', None), (0.5, -0.98, '#d0ab48', None), (-2.34, 0.62, '#8aaa46', 'pines'), (2.34, 0.62, '#8aaa46', 'rock'), (-0.92, 0.62, '#8aaa46', 'oak'), (0.92, 0.62, '#8aaa46', 'pines')]
    for x, y, c, what in cards:
        with at((x, y, 0.03), (90, 0, 0)):
            cut(ngon(6, R, 0), 0.07, 'parchdark', bevel=0.016)
        with at((x, y, 0.055), (90, 0, 0)):
            cut(ngon(6, R * 0.86, 0), 0.06, tone(c), bevel=0.014)
        with at((x, y, 0.085)):
            if what == 'castle':
                with at((0, 0.05, 0), (0, 0, 18), 0.40):
                    castle()
            elif what == 'tower':
                with at((0, 0.05, 0), (0, 0, -20), 0.42):
                    watchtower()
            elif what == 'pines':
                for dx, dy, s in ((-0.16, 0.08, .40), (0.14, 0.12, .46), (0.0, -0.12, .38)):
                    pine(dx, dy, s)
            elif what == 'oak':
                oak_tree(0, 0, 0.62)
            elif what == 'rock':
                for k, (dx, dy, r) in enumerate(((-0.10, 0.04, .20), (0.13, 0.06, .16), (0.02, -0.12, .12))):
                    rock(r, (dx, dy, r * 0.5), 'rock1' if k else 'rock2', 4 + k)
            elif what == 'gold':
                for k, (dx, dy, dz) in enumerate(((-0.12, 0, .06), (0.10, 0.03, .06), (0, -0.12, .06), (0, 0.11, .06), (0.0, 0.01, .18), (-0.2, -0.1, .04), (0.2, -0.1, .04))):
                    nugget(0.105, (dx, dy, dz), 'goldlite' if k % 3 == 0 else 'gold', k)


@icon('bn_online', 'banner', **{**BANNER, 'elev': 20, 'frame': (4.6, 0.0, 0.42)})
def bn_online():
    table()
    for s, m in ((-1, 'greenp'), (1, 'red')):                             # each side's cloth on the wall
        for k in range(2):
            x = s * (1.45 + 0.72 * k)
            cut([(x - 0.21, 0.75), (x + 0.21, 0.75), (x + 0.21, 0.02), (x, -0.16), (x - 0.21, 0.02)], 0.04, m, (0, 2.12, 0), bevel=0.012)
            block((0.52, 0.07, 0.06), 'gold', (x, 2.10, 0.76), bevel=0.014)
            star(0.12, 'goldlite', (x, 2.08, 0.38), 0.05)
    # the map between them, hexes and all
    with at((0, -0.98, 0.012)):
        block((2.30, 1.02, 0.03), 'parchdark', (0.02, -0.02, 0.0), bevel=0.012)
        block((2.22, 0.95, 0.03), 'parch', (0, 0, 0.012), bevel=0.012)
        with at((0, 0, 0.050)):
            hexfield(-0.86, 0.86, -0.20, 0.20, r=0.175, cols=('#a4b75c', '#8ca548', '#d9ae50', '#c08e50', '#e4c98c'), weights=(4, 3, 2, 1, 2), seed=4, h=0.03, lift=0.0)
        for s in (-1, 1):
            rod(0.055, 1.08, 'walnutx', (s * 1.13, 0, 0.05), rot=(math.pi / 2, 0, 0))
    # two commanders shake hands over it
    K, H = 0.92, (0.0, -0.36, 0.36)
    for s, m, d in ((-1, 'greenp', 'greendark'), (1, 'red', 'reddark')):
        P, t = (s * 0.60, 0.10, -0.40), -s * 44
        a = math.radians(-t)

        def own(q):
            x, y, z = ((q[i] - P[i]) / K for i in range(3))
            return x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z
        shake, rest = own((s * 0.035, H[1], H[2])), own((s * 0.98, -0.46, 0.09))
        with at(P, (0, 0, t), K):
            figure(m, d, hat='hood' if s < 0 else 'helm', left=shake, right=rest, beard=None if s < 0 else 'hairp', legs=False)
        for i in range(4):                                                # fingers round the other's hand
            ball(0.030, 'skinp', (-s * 0.045, H[1] - 0.055 + 0.012 * i, H[2] - 0.045 + 0.028 * i), scale=(1.5, 0.9, 0.7))
        for x, y in ((1.42, -0.42), (1.70, -0.66), (1.98, -0.38), (1.45, -0.92), (2.02, -0.92), (1.72, -0.16)):
            pawn(0.36, m, (s * x, y, 0.0))


@icon('bn_arena', 'banner', **BANNER)
def bn_arena():
    sky(MORNING, y=3.4, top=0.95, low=-0.7, w=8)
    ground('sand', y0=-5, y1=1.0, w=8, z=0.0)
    C = (0, -0.75, 0)
    cols = ('red', 'greenp', 'goldlite', 'cream', 'leatherp', 'violet', 'orange')
    rnd = random.Random(11)
    R0, K = 2.05, 0.62
    arc(R0, R0 + 0.12, 0, 0.30, -24, 204, 'stonelite', K, loc=C)
    arc(R0 - 0.02, R0 + 0.14, 0.27, 0.32, -24, 204, 'stonep', K, loc=C)
    for i in range(6):
        r, z = R0 + 0.12 + 0.30 * i, 0.20 + 0.155 * i
        arc(r, r + 0.32, -0.2, z, -24, 204, 'oakx' if i % 2 else 'plankx', K, loc=C)
        n = 25 + 3 * i
        for k in range(-3, n + 4):
            a = math.radians(180 * (k + (0.5 if i % 2 else 0)) / n)
            x, y = C[0] + (r + 0.15) * math.cos(a), C[1] + (r + 0.15) * K * math.sin(a)
            if abs(x) > 2.75 or rnd.random() < 0.04:
                continue
            pawn(0.27 * rnd.uniform(0.93, 1.08), rnd.choice(cols), (x, y, z), 'skinp')
    for k in range(5):                                                    # cloths on the wall of the ring
        a = math.radians(66 + 12 * k)
        with at((C[0] + (R0 - 0.03) * math.cos(a), C[1] + (R0 - 0.03) * K * math.sin(a), 0.26), (0, 0, (90 - math.degrees(a)) * -0.6)):
            cut([(-0.10, 0), (0.10, 0), (0.10, -0.12), (0, -0.19), (-0.10, -0.12)], 0.03, 'greenp' if k % 2 else 'red', bevel=0.008)
    # the two gates, facing one another across the sand, a side's banner over each
    for s, m in ((-1, 'red'), (1, 'greenp')):
        with at((s * 1.42, 0.18, 0), (0, 0, s * -40)):
            block((0.86, 0.34, 0.74), 'stonelite', (0, 0, 0.37), bevel=0.018)
            block((0.94, 0.40, 0.06), 'stonep', (0, 0, 0.74), bevel=0.014)
            battlement(0.90, -0.10, 0.77, 5, size=(0.12, 0.12, 0.11))
            gate(0.40, 0.56, -0.18)
            for q in (-1, 1):
                pennon(q * 0.38, 1.16, 0.30, 0.20, m, pole=0.40, y=0, r=0.020)
    # what they fight for: a shield and two swords on a dais in the middle
    with at((0, -0.52, 0)):
        lathe([(0, 0), (0.52, 0), (0.52, 0.055), (0.42, 0.065), (0.42, 0.12), (0, 0.12)], 'stonelite', seg=56)
        with at((0, 0, 0.50)):
            for s in (-1, 1):
                with at((0, 0.03 * s, 0), (0, s * 40, 0)):
                    with at((0, 0, -0.26)):
                        sword(L=0.72, w=0.16, grip=0.17, guard=0.30)
            with at((0, -0.10, 0), s=0.52):
                round_shield(field='red')


@icon('bn_exped', 'banner', **{**BANNER, 'frame': (W, 0.0, 0.27), 'ambient': 0.46, 'key': 1.7})
def bn_exped():
    country(EVENING, sunx=None, tiles='#5d6b32', hill=('#7a3a34', '#5b3530'), clouds=(), field=False)
    sun(0.62, 0.05, 0.24, y=2.15, col='#ffdf84')
    hexfield(-2.9, 2.9, -2.9, 1.35, r=0.40, cols=('#75803a', '#697435', '#808a42', '#8d6a38'), weights=(4, 4, 3, 2), seed=6)
    P = [(-2.9, -1.05, 0.22), (-2.0, -0.72, 0.20), (-1.1, -0.86, 0.19), (-0.2, -0.60, 0.18), (0.6, -0.22, 0.16), (1.35, -0.10, 0.15), (1.9, 0.30, 0.13), (2.8, 0.62, 0.12)]
    way(P, mat=tone('#6a3f27'), edge=tone('#3b2116'), z=0.024)
    for i, (x, y, s, t) in enumerate(((-2.02, -0.12, .82, 10), (-1.02, -0.18, .84, -6), (-0.10, 0.16, .80, 8), (0.86, 0.46, .74, -8), (1.72, 0.88, .66, 6))):
        tent(x, y, s, t)
        glow(x, y - 0.55 * s, 0.22, 3, (1, 0.62, 0.25))
    rnd = random.Random(3)
    for i, (x, y, s) in enumerate(((-2.35, -0.84, .52), (-1.55, -0.80, .60), (-0.70, -0.74, .62), (0.18, -0.42, .55), (0.95, -0.16, .50), (1.62, 0.08, .44), (2.25, 0.46, .38), (-1.1, -1.0, .42), (-0.25, -0.68, .40), (0.62, -0.34, .36))):
        flame(x, y, s, 0.03, rnd.uniform(-20, 20))
        if i < 7:
            glow(x, y - 0.12, 0.30 * s + 0.1, 9 * s)
    for x, y, s in ((-2.5, 0.6, .62), (-1.5, 0.75, .55), (-0.55, 0.85, .52), (0.35, 1.05, .48), (2.4, -0.45, .60), (1.6, -0.85, .55), (2.05, -0.95, .5), (-2.5, -1.7, .6)):
        pine(x, y, s, ('greendark', 'leafdark'), z=0.01)
    for x, y, r in ((0.75, -0.95, .12), (-1.9, -1.45, .12), (1.0, -0.98, .08)):
        rock(r, (x, y, 0.04), 'stonedark', 5)
