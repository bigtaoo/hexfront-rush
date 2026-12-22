"""Icons: chests closed and open, and what the shop sells: gems, crowns, the offers."""
import math
import random

from form import sweep
from iconkit import at, crown, cut, disc, gem, icon, jewel, line, rrect, star, torus
from iconparts import giftbox, heater, minecart, slip, small_castle, sparkle
from prim import ball, block, lathe

CHEST = {'elev': 24, 'turn': -30}
GREENS = 'gem'


# ---------------------------------------------------------------- chests

def lid_shell(w, d, rise, t, mat, z=0.0):
    """A chest's lid, a barrel cut along its length: hinge at y 0, z 0, the front edge at y -d."""
    n = 14
    out = [(-d / 2 - d / 2 * math.cos(math.pi * i / n), rise * math.sin(math.pi * i / n) ** 0.80) for i in range(n + 1)]
    ins = [(-d / 2 - (d / 2 - t) * math.cos(math.pi * i / n), max(0.0, (rise - t)) * math.sin(math.pi * i / n) ** 0.80) for i in range(n + 1)]
    # the profile lies across y; `cut` works in x/z, so it is turned a quarter
    with at((0, 0, z), (0, 0, 90)):
        cut(out + ins[::-1], w, mat, bevel=0.010)
        for s in (-1, 1):                                      # the two ends
            cut(out, t, mat, (0, s * (w / 2 - t / 2), 0), bevel=0.012)


def lid_band(x, bw, d, rise, t, mat, z=0.0, grow=0.022):
    n = 14
    d2 = d + 2 * grow
    out = [(-d / 2 - d2 / 2 * math.cos(math.pi * i / n), (rise + grow) * math.sin(math.pi * i / n) ** 0.80) for i in range(n + 1)]
    ins = [(-d / 2 - (d / 2 - 0.01) * math.cos(math.pi * i / n), (rise - 0.01) * math.sin(math.pi * i / n) ** 0.80) for i in range(n + 1)]
    with at((x, 0, z), (0, 0, 90)):
        cut(out + ins[::-1], bw, mat, bevel=0.010)


def chest(kind='wood', open_=0.0, w=0.98, d=0.62, h=0.40, fill=None):
    """A chest. `open_` = how far the lid is thrown back, in degrees; `fill()` lays the load, in the
    box's own space (its floor at z 0, its rim at z h)."""
    body, band, trim, lock = {'wood': ('plankx', 'iron', 'walnutx', 'iron'),
                              'silver': ('walnutx', 'silver', 'silver', 'gold'),
                              'gold': ('gold', 'goldlite', 'goldlite', 'red')}[kind]
    t, rise = 0.050, d * 0.40
    y0 = -d / 2
    # four walls and a floor: an open chest is a box, not a block with a lid
    block((w, t, h), body, (0, y0 + t / 2, h / 2), bevel=0.014)
    block((w, t, h), body, (0, -y0 - t / 2, h / 2), bevel=0.014)
    for s in (-1, 1):
        block((t, d - 0.01, h), body if kind == 'gold' else 'planky' if kind == 'wood' else body, (s * (w - t) / 2, 0, h / 2), bevel=0.014)
    block((w - t, d - t, 0.05), 'walnutx' if kind != 'gold' else 'golddark', (0, 0, 0.05), bevel=0.0)
    if kind == 'wood':                                        # boards
        for z in (0.34, 0.67):
            line([(-w / 2 + 0.02, h * z), (w / 2 - 0.02, h * z)], 0.006, 'walnut', y=y0 - 0.001, seg=6)
    # the plinth and the rim
    block((w + 0.05, d + 0.05, 0.075), trim, (0, 0, 0.030), bevel=0.016)
    for y in (y0 - 0.004, -y0 + 0.004):
        block((w + 0.035, 0.045, 0.060), trim, (0, y, h - 0.025), bevel=0.014)
    for s in (-1, 1):
        block((0.045, d + 0.035, 0.060), trim, (s * (w / 2 + 0.002), 0, h - 0.025), bevel=0.014)
    bx = w * 0.33
    bw = 0.105 if kind == 'wood' else 0.125
    for s in (-1, 1):
        for y in (y0 - 0.008, -y0 + 0.008):
            block((bw, 0.045, h + 0.006), band, (s * bx, y, h / 2), bevel=0.012)
        for z in (0.15, 0.31):
            ball(0.021, 'goldlite' if kind == 'silver' else 'silver' if kind == 'wood' else 'golddark', (s * bx, y0 - 0.034, z * h / 0.40), scale=(1, 0.7, 1))
    if fill:
        fill()
    # the lid, on its hinge: the box's back top edge
    with at((0, -y0, h + 0.006), (-open_, 0, 0)):
        lid_shell(w, d, rise, t, body)
        for s in (-1, 1):
            lid_band(s * bx, bw, d, rise, t, band)
        block((w + 0.035, 0.050, 0.060), trim, (0, -d, 0.022), bevel=0.014)
        for s in (-1, 1):
            block((0.045, d + 0.03, 0.050), trim, (s * (w / 2 + 0.002), -d / 2, 0.018), bevel=0.012)
        if not open_:
            lockplate(kind, lock, -d - 0.030, 0.0)
        if kind == 'gold':
            for s in (-1, 0, 1):
                with at((s * bx, -d / 2, 0), (0, 0, 0)):
                    a = math.radians(48)
                    with at((0, -d / 2 * math.cos(a) - 0.024, (rise + 0.024) * math.sin(a) ** 0.8), (-46, 0, 0)):
                        jewel(0.066, 0.066, 'rubyg', (0, 0, 0), h=0.045, w=0.016, rim='goldlite')
    if open_:
        lockplate(kind, lock, y0 - 0.034, h - 0.085, hasp=False)
    if kind == 'gold':
        for s in (-1, 1):
            jewel(0.056, 0.056, 'rubyg', (s * bx, y0 - 0.036, h * 0.46), h=0.040, w=0.015, rim='goldlite')


def lockplate(kind, lock, y, z, hasp=True):
    with at((0, y, z)):
        if kind == 'wood':
            cut(rrect(0.17, 0.20, 0.04), 0.05, 'iron', (0, 0, -0.03), bevel=0.014)
            cut(rrect(0.038, 0.075, 0.018), 0.02, 'opening', (0, -0.026, -0.045), bevel=0.0)
        elif kind == 'silver':
            cut([(-0.11, 0.07), (0.11, 0.07), (0.11, -0.06), (0, -0.17), (-0.11, -0.06)], 0.055, 'gold', bevel=0.016)
            disc(0.026, 0.02, 'opening', (0, -0.028, 0.0), edge=0.002)
            cut([(-0.012, 0), (0.012, 0), (0.020, -0.075), (-0.020, -0.075)], 0.02, 'opening', (0, -0.028, 0), bevel=0.0)
        else:
            disc(0.125, 0.05, 'red', (0, 0, -0.03), dome=0.012)
            torus(0.125, 0.020, 'goldlite', (0, -0.020, -0.03))
            star(0.085, 'goldlite', (0, -0.030, -0.03), h=0.045)


for _k in ('wood', 'silver', 'gold'):
    _s = {'wood': 0.86, 'silver': 1.0, 'gold': 1.0}[_k]
    icon(f'chest_{_k}', 'badge', **CHEST)(lambda k=_k: chest(k))
    icon(f'chest_{_k}_open', 'badge', **CHEST)(lambda k=_k: chest(k, 82))


# ---------------------------------------------------------------- gems

def cut_gem(r, loc, rot=(0, 0, 0)):
    with at(loc, rot):
        gem(r, GREENS, crown=0.46, table=0.56, deep=1.02)


def gem_heap(layers, r, seed=3, base=0.0):
    """Gems thrown on a heap, each at its own angle. layers = [(w, d, z, rows, cols), ...]"""
    rnd = random.Random(seed)
    for w, d, z, rows, cols in layers:
        for a in range(rows):
            for b in range(cols):
                x = (b / max(1, cols - 1) - 0.5) * w + rnd.uniform(-0.02, 0.02) if cols > 1 else 0
                y = (a / max(1, rows - 1) - 0.5) * d + rnd.uniform(-0.02, 0.02) if rows > 1 else 0
                q = r * rnd.uniform(0.90, 1.12)
                cut_gem(q, (x, y, base + z), (rnd.uniform(-34, 34), rnd.uniform(-34, 34), rnd.uniform(0, 60)))


@icon('pack_gems_1', 'badge', elev=18)
def pack_gems_1():
    cut_gem(0.30, (0.02, 0.16, 0.42), (0, 5, 8))
    cut_gem(0.24, (-0.33, -0.05, 0.20), (-6, -20, 0))
    cut_gem(0.24, (0.32, -0.10, 0.18), (-6, 22, 20))


@icon('pack_gems_2', 'badge', elev=24)
def pack_gems_2():
    # a double handful, lying as it fell
    for x, y, z, r, rx, ry in ((-0.27, 0.22, 0.26, 0.23, -16, -20), (0.27, 0.22, 0.26, 0.23, -16, 20), (0.0, 0.10, 0.46, 0.27, -6, 5),
                               (-0.52, 0.0, 0.15, 0.20, 10, -46), (0.53, 0.0, 0.15, 0.20, 10, 44),
                               (-0.20, -0.22, 0.20, 0.215, 20, -26), (0.21, -0.22, 0.20, 0.215, 22, 24), (0.0, -0.46, 0.11, 0.165, 30, 6)):
        cut_gem(r, (x, y, z), (rx, ry, 60 * x))


def gather(ob, z0, z1, n, k, flat=1.0):
    """Fold a turned sack: waves round it that are deepest at z1 and gone at z0."""
    for v in ob.data.vertices:
        q = min(1.0, max(0.0, (v.co.z - z0) / (z1 - z0)))
        a = math.atan2(v.co.y, v.co.x)
        w = 1 + k * q ** 1.5 * math.cos(n * a + 0.6)
        v.co.x *= w
        v.co.y *= w
        v.co.z += k * 0.45 * q ** 3 * math.cos(n * a + 0.6)
    ob.data.update()


def sack(mat, cord='gold', s=1.0, loc=(0, 0, 0), lining='leatherdark'):
    """An open sack standing by itself: a full belly with a slump, a drawn neck, a frilled mouth."""
    with at(loc, s=s):
        ob = lathe([(0.0, 0.0), (0.34, 0.0), (0.46, 0.05), (0.525, 0.17), (0.52, 0.30), (0.44, 0.45), (0.335, 0.555), (0.310, 0.60), (0.345, 0.665), (0.415, 0.735),
                    (0.465, 0.775), (0.450, 0.790), (0.39, 0.745), (0.28, 0.62), (0, 0.60)], mat, seg=96)
        gather(ob, 0.10, 0.80, 11, 0.085)
        lathe([(0.37, 0.735), (0.30, 0.66), (0, 0.66)], lining, seg=48)
        for r, z in ((0.318, 0.585), (0.318, 0.628)):
            torus(r, 0.026, cord, (0, 0, z), axis='z', seg=48)
        ball(0.050, cord, (0.10, -0.325, 0.605))
        for x1, z1 in ((0.03, 0.40), (0.20, 0.37)):
            sweep([(0.10, -0.335, 0.60), ((0.10 + x1) / 2, -0.42, 0.52), (x1, -0.485, z1)], 0.022, cord, seg=12)
            lathe([(0.018, 0.0), (0.036, -0.075), (0, -0.075)], cord, loc=(x1, -0.488, z1 + 0.01), seg=16)


@icon('pack_gems_3', 'badge', elev=22)
def pack_gems_3():
    sack('leatherp')
    gem_heap([(0.42, 0.36, 0.78, 3, 3), (0.20, 0.10, 0.97, 1, 2)], 0.165)
    cut_gem(0.15, (-0.54, -0.30, 0.12), (-10, -26, 10))
    cut_gem(0.16, (0.52, -0.36, 0.12), (-10, 20, 20))


@icon('pack_gems_4', 'badge', elev=26)
def pack_gems_4():
    # a turned wooden bowl on a foot
    lathe([(0.0, 0.0), (0.27, 0.0), (0.28, 0.05), (0.22, 0.09), (0.36, 0.14), (0.53, 0.26), (0.62, 0.41), (0.635, 0.44), (0.60, 0.455), (0.565, 0.43), (0.46, 0.30), (0, 0.24)], 'oakx', seg=64)
    torus(0.622, 0.030, 'gold', (0, 0, 0.44), axis='z', seg=64)
    torus(0.52, 0.018, 'red', (0, 0, 0.245), axis='z', seg=64)
    gem_heap([(0.74, 0.74, 0.46, 4, 4), (0.50, 0.44, 0.66, 3, 3), (0.22, 0.14, 0.84, 1, 2)], 0.175, seed=5)


@icon('pack_gems_5', 'badge', **CHEST)
def pack_gems_5():
    chest('silver', 78, fill=lambda: gem_heap([(0.56, 0.24, 0.40, 3, 4), (0.44, 0.20, 0.54, 2, 3), (0.20, 0.0, 0.68, 1, 2)], 0.150, seed=9))


@icon('pack_gems_6', 'badge', elev=20, turn=-32)
def pack_gems_6():
    rnd = random.Random(4)

    def one(x, y, z, i):
        if z < 0.62:                                          # the box is full of it, and none comes through the boards
            x, y = x * 0.80, y * 0.70
        with at((x, y, z), (rnd.uniform(-30, 30), rnd.uniform(-30, 30), rnd.uniform(0, 60))):
            gem(rnd.uniform(0.105, 0.135), GREENS, crown=0.46, table=0.56, deep=0.95)
    minecart(1.0, one)


# ---------------------------------------------------------------- crowns

@icon('pack_crowns_1', 'badge', elev=18)
def pack_crowns_1():
    with at((0, 0.12, 0.40)):
        crown(0.31, 0.38)
    for s in (-1, 1):
        with at((s * 0.36, -0.10, 0.0), (0, s * 5, 0)):
            crown(0.31, 0.38)


@icon('pack_crowns_2', 'badge', elev=20)
def pack_crowns_2():
    for x, y, z, ry, rx in ((-0.50, 0.12, 0, -8, 0), (0.0, 0.18, 0.0, 0, 0), (0.50, 0.12, 0, 8, 0), (-0.25, 0.10, 0.31, -9, 0), (0.27, 0.10, 0.31, 7, 0),
                            (0.01, 0.10, 0.62, 3, 0), (-0.27, -0.26, -0.02, -14, 0), (0.28, -0.26, -0.02, 12, 0)):
        with at((x, y, z), (rx, ry, x * 40)):
            crown(0.245, 0.30)


@icon('pack_crowns_3', 'badge', **CHEST)
def pack_crowns_3():
    def fill():
        for x, y, z, ry, rx in ((-0.29, 0.10, 0.22, -10, 8), (0.02, 0.12, 0.24, 4, 6), (0.31, 0.10, 0.22, 12, 6), (-0.17, -0.10, 0.34, -12, -6), (0.17, -0.10, 0.35, 10, -8),
                                (0.02, 0.05, 0.53, 6, 0)):
            with at((x, y, z), (rx, ry, 30)):
                crown(0.185, 0.235)
    chest('gold', 78, fill=fill)


# ---------------------------------------------------------------- offers

def gold_card(w, h, t=0.055):
    """A gold card facing us, its field sunk; what is on it is the caller's."""
    cut(rrect(w, h, 0.07), t, 'gold', bevel=0.018)
    cut(rrect(w * 0.84, h * 0.88, 0.05), 0.02, 'golddark', (0, -t / 2 + 0.002, 0), bevel=0.004)
    cut(rrect(w * 0.79, h * 0.845, 0.045), 0.03, 'goldlite', (0, -t / 2, 0), bevel=0.008)


@icon('pack_first', 'hero', elev=16)
def pack_first():
    with at(rot=(0, 0, 32)):
        giftbox(0.86, 0.50, open_=True)
    # the lid, thrown off, leaning on the box
    with at((0.68, -0.42, 0.22), (0, 62, 24)):
        block((0.90, 0.90, 0.13), 'red', (0, 0, 0), bevel=0.022)
        block((0.17, 0.92, 0.137), 'gold', (0, 0, 0), bevel=0.012)
        block((0.92, 0.17, 0.137), 'gold', (0, 0, 0), bevel=0.012)
    with at((-0.02, 0.10, 0.98), (0, -7, 0)):
        gold_card(0.62, 0.86)
        with at((0, -0.05, -0.02)):
            star(0.235, 'red', h=0.09)
    with at((-0.46, 0.0, 0.80), (0, -20, 0)):                 # the frame that comes with it
        from iconkit import hollow
        hollow(rrect(0.42, 0.42, 0.08), rrect(0.27, 0.27, 0.04), 0.07, 'red', bevel=0.018)
        line(rrect(0.30, 0.30, 0.05), 0.012, 'goldlite', y=-0.036, closed=True, seg=8, steps=1)
        for sx in (-1, 1):
            for sz in (-1, 1):
                star(0.060, 'goldlite', (sx * 0.17, -0.045, sz * 0.17), h=0.03)
    for x, y, z, r, ry in ((0.46, 0.0, 0.92, 0.17, 16), (0.33, -0.22, 0.62, 0.15, 8), (-0.12, -0.36, 0.56, 0.15, -8), (0.10, -0.30, 0.66, 0.135, 10), (-0.36, -0.20, 0.56, 0.13, -12)):
        cut_gem(r, (x, y, z), (-6, ry, 10))
    for x, z, r in ((0.64, 1.28, 0.085), (-0.62, 1.22, 0.075)):
        sparkle(r, (x, -0.2, z))


@icon('pack_month', 'hero', elev=6, roll=-7)
def pack_month():
    w, h = 1.22, 0.86
    # thirty notches: a gold card with a milled edge
    from iconkit import hollow
    cut(rrect(w, h, 0.09), 0.075, 'gold', bevel=0.020)
    cut(rrect(w - 0.07, h - 0.07, 0.07), 0.02, 'golddark', (0, -0.037, 0), bevel=0.004)
    cut(rrect(w - 0.095, h - 0.095, 0.065), 0.03, 'goldlite', (0, -0.036, 0), bevel=0.008)
    for row in range(3):                                      # three rows of ten, as on a tally
        for i in range(10):
            x = (i - 4.5) * 0.1035
            z = -0.115 - row * 0.105
            done = row == 0 or (row == 1 and i < 4)
            cut(rrect(0.066, 0.074, 0.018), 0.03, 'greenp' if done else 'golddark', (x, -0.050, z), bevel=0.008)
    with at((0, -0.10, 0.19)):
        disc(0.215, 0.05, 'red', (0, 0.02, -0.02), dome=0.01)
        torus(0.215, 0.022, 'gold', (0, 0.0, -0.02))
        with at((0, -0.03, 0.03), (24, 0, 0)):
            gem(0.165, GREENS, crown=0.46, table=0.56, deep=1.02)
    for s in (-1, 1):
        for k, (dx, r) in enumerate(((0.335, 0.058), (0.470, 0.042))):
            star(r * 1.35, 'red', (s * dx, -0.052, 0.17), h=0.03)


@icon('pack_pass', 'hero', elev=16)
def pack_pass():
    with at((0, 0.55, 0.16), s=1.34):
        small_castle(True)
    # the cushion: a puffed square with a tassel at each front corner
    with at((0, 0, 0.13)):
        ball(1.0, 'red', (0, 0, 0.02), scale=(0.72, 0.42, 0.215))
        block((1.30, 0.80, 0.20), 'red', (0, 0, 0), bevel=0.098)
        sweep([(sx * 0.655, sy * 0.405, 0) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 0.028, 'gold', closed=True, steps=1, seg=12)
        for sx in (-1, 1):
            with at((sx * 0.665, -0.415, -0.01), (0, sx * -28, 0)):
                ball(0.058, 'goldlite', (0, 0, 0))
                lathe([(0.030, -0.03), (0.062, -0.13), (0.045, -0.14), (0, -0.14)], 'gold', seg=20)
    with at((0, -0.16, 0.46), (-30, 0, 0)):
        with at(rot=(0, -8, 0)):
            cut(slip(0.54, 0.27, 0.088), 0.075, 'gold', bevel=0.020)
            for s in (-1, 1):
                line([(-0.42, s * 0.210), (0.42, s * 0.210)], 0.013, 'golddark', y=-0.039)
            from icon_entries import crown_flat
            crown_flat(0.225, (0, -0.045, -0.02))


def shield_mark(m):
    with at(s=0.30):
        cut(heater(), 0.12, 'gold', bevel=0.03)
    with at((0, -0.012, 0), s=0.235):
        cut(heater(), 0.12, 'red' if m == 'greenp' else 'violet', bevel=0.03)


@icon('pack_offer', 'hero', elev=22, turn=-26)
def pack_offer():
    w, d, h = 1.10, 0.72, 0.46
    # the crate: slats on posts, daylight between them
    block((w - 0.06, d - 0.06, 0.05), 'planky', (0, 0, 0.04), bevel=0.0)
    block((w - 0.10, d - 0.10, h * 0.7), 'walnut', (0, 0, h * 0.36), bevel=0.0)
    for k in range(3):
        z = 0.085 + k * 0.155
        for s in (-1, 1):
            block((w, 0.05, 0.118), 'oakx', (0, s * d / 2, z), bevel=0.012)
            block((0.05, d, 0.118), 'planky', (s * w / 2, 0, z), bevel=0.012)
    for sx in (-1, 1):
        for sy in (-1, 1):
            block((0.105, 0.105, h + 0.07), 'walnutw', (sx * (w / 2 - 0.005), sy * (d / 2 - 0.005), h / 2 + 0.01), bevel=0.014)
    with at((0, -d / 2 - 0.035, 0.245)):
        disc(0.205, 0.05, 'cream', (0, 0, 0))
        torus(0.205, 0.024, 'gold', (0, -0.016, 0))
        star(0.175, 'red', (0, -0.028, 0), h=0.06)
    # what stands in it: cards at the back, rolled plans on the right
    from icon_cards import small_card
    for x, y, z, r, m, f in ((-0.36, 0.16, 0.72, -14, 'violet', 'parch'), (-0.10, 0.12, 0.80, -3, 'gold', 'cream'), (-0.27, -0.10, 0.60, -8, 'greenp', 'parch')):
        with at((x, y, z), (6, 0, 14)):
            small_card(0.44, 0.62, m, (0, 0, 0), r, front=f)
            with at((0, -0.045, 0), (0, r, 0)):
                if m == 'gold':
                    star(0.12, 'red', h=0.05)
                else:
                    shield_mark(m)
    for x, y, a, b, L in ((0.20, 0.14, 8, -6, 0.86), (0.40, 0.10, 17, -4, 0.80), (0.30, -0.13, 12, 8, 0.74)):
        with at((x, y, 0.22), (b, a, 0)):
            lathe([(0.0, 0.0), (0.088, 0.0), (0.088, L), (0.066, L), (0.060, L - 0.02), (0.0, L - 0.02)], 'parch', seg=32)
            torus(0.060, 0.010, 'inkline', (0, 0, L - 0.004), axis='z', seg=28)
            torus(0.034, 0.008, 'inkline', (0, 0, L - 0.012), axis='z', seg=24)
            torus(0.092, 0.020, 'red', (0, 0, L * 0.70), axis='z', seg=32)
