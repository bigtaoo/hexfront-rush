"""Places for the interface's pictures: the town's buildings, ground, trees and roads. Bigger and
richer than the board's pieces (builds.py), which are drawn for 48 px; the same toy all the same."""
import math
import random

from form import _mesh, curve, sweep
from iconkit import at, cut, line, ngon, pennon, torus
from iconparts import arch, gate, merlons, nugget, round_shield, sword
from prim import _finish, ball, block, lathe, rod

TILES = ('tile2', 'tile', 'tile2', 'tile2', 'reddark2')


# ---------------------------------------------------------------- ground

def hexbase(r=1.0, h=0.15, top='grassp', side='plankx', path=None):
    """The hex of the board a building stands on: a wooden tile, its top painted. The ground is z 0.
    `path` = [(x, y, half width), ...] lays a trodden way on it."""
    with at((0, 0, -h * 0.62), (90, 0, 0)):
        cut(ngon(6, r, 0), h * 0.80, side, bevel=0.030)
    with at((0, 0, -h * 0.16), (90, 0, 0)):
        cut(ngon(6, r * 0.955, 0), h * 0.32, top, bevel=0.022)
    if path:
        way(path)


def way(path, mat='sand', edge='dirt', z=0.0, wob=0.07):
    """A trodden way through [(x, y, half width), ...]: smooth, its ends round, a darker verge."""
    C = curve(path, 8)[0]
    n = len(C)
    for k, (m, grow, up) in enumerate(((edge, 0.028, 0.004), (mat, 0.0, 0.009))):
        L, R = [], []
        for i, (x, y, w) in enumerate(C):
            a, b = C[max(0, i - 1)], C[min(n - 1, i + 1)]
            dx, dy = b[0] - a[0], b[1] - a[1]
            q = math.hypot(dx, dy) or 1
            w = w * (1 + wob * math.sin(i * 1.3)) + grow
            L.append((x - dy / q * w, y + dx / q * w, z + up))
            R.append((x + dy / q * w, y - dx / q * w, z + up))
        vs = L + R
        fs = [(i, n + i, n + i + 1, i + 1) for i in range(n - 1)]
        _finish(_mesh('way', vs, fs), m, smooth=False)


def tuft(x, y, s=1.0, mat='leaf', z=0.0):
    for a, h in ((-26, 0.10), (0, 0.15), (24, 0.11)):
        with at((x, y, z), (0, a, 0), s):
            lathe([(0.030, 0.0), (0.034, h * 0.4), (0.0, h)], mat, seg=8)


def rock(r, loc, mat='stonedark', seed=0, sz=(1, 1, 1)):
    ob = nugget(r, loc, mat, seed)
    ob.scale = sz
    return ob


def pine(x, y, s=1.0, mats=('leafdark', 'greenp'), z=0.0):
    """A turned toy pine: three skirts on a peg."""
    with at((x, y, z), s=s):
        rod(0.055, 0.22, 'walnutw', (0, 0, 0.10))
        for i, (r, z0, h) in enumerate(((0.30, 0.16, 0.36), (0.235, 0.38, 0.33), (0.165, 0.59, 0.36))):
            lathe([(r * 0.90, z0), (r, z0 + 0.035), (r * 0.62, z0 + h * 0.55), (0.0, z0 + h * 1.25)], mats[i % 2], seg=36)


def oak_tree(x, y, s=1.0, mats=('leaf', 'greenp'), z=0.0):
    with at((x, y, z), s=s):
        lathe([(0.075, 0), (0.05, 0.12), (0.055, 0.34)], 'walnutw', seg=20)
        for i, (dx, dy, dz, r) in enumerate(((0, 0, 0.50, 0.24), (-0.17, -0.05, 0.42, 0.17), (0.17, -0.04, 0.44, 0.18), (0.03, -0.12, 0.62, 0.17))):
            ball(r, mats[i % 2], (dx, dy, dz), scale=(1, 1, 0.88))


# ---------------------------------------------------------------- roofs and walls

def shingles(w, d, h, loc=(0, 0, 0), rows=5, cols=8, over=0.06, seed=1, mats=TILES, ridge='golddark', front_only=False):
    """A gabled roof of wooden shingles, its ridge along x. w along the ridge, d across, h high."""
    rnd = random.Random(seed)
    with at(loc):
        a = math.degrees(math.atan2(h, d / 2))
        S = math.hypot(d / 2, h) + over
        L = S / rows
        for s in ((-1,) if front_only else (-1, 1)):
            # the slope's own frame: u along the ridge, v up the slope, its foot over the eave
            with at((0, 0, h), (0, 0, 0 if s < 0 else 180)):
                with at((0, 0, 0), (a, 0, 0)):
                    block((w - 0.02, S - 0.01, 0.05), 'walnutx', (0, -S / 2, -0.035), bevel=0.0)
                    for i in range(rows):
                        v = -S + L * (i + 0.5)
                        n = cols + (i % 2)
                        cw = w / cols
                        for k in range(n):
                            x = -w / 2 + cw * (k + (0.0 if i % 2 else 0.5))
                            ww = cw
                            if i % 2 and k in (0, n - 1):
                                ww, x = cw / 2, x + (cw / 4 if k == 0 else -cw / 4)
                            block((ww - 0.012, L * 1.30, 0.036), mats[rnd.randrange(len(mats))], (x, v + L * 0.12, 0.012),
                                  rot=(math.radians(-5.5), 0, 0), bevel=0.010)
        rod(0.036, w + 0.05, ridge, (0, 0, h + 0.022), rot=(0, math.pi / 2, 0), bevel=0.010)
        for s in (-1, 1):
            ball(0.050, ridge, (s * (w / 2 + 0.03), 0, h + 0.022))


def cone_roof(r, h, loc, mat='red', rows=4, seg=48, trim='golddark'):
    """A cone laid in courses, each overhanging the one below it."""
    P = []
    f = lambda t: (1 - t) ** 1.12
    for i in range(rows):
        t0, t1 = i / rows, (i + 1) / rows
        P += [(r * f(t0) + (0.030 * (1 - t0) if i else 0.0), h * t0 - (0.012 if i else 0)), (r * f((t0 + t1) / 2) + 0.012 * (1 - t0), h * (t0 + t1) / 2), (max(0.004, r * f(t1)), h * t1)]
    with at(loc):
        lathe([(0, 0), (r * 0.98, -0.012)] + P, mat, seg=seg)
        torus(r * 1.0, r * 0.055, trim, (0, 0, 0.0), axis='z', seg=seg)


def tower(r, h, loc, roof=None, rh=None, mat='stonelite', band='stonep', slits=((0, 0.55),), n=8, seed=1, foot=True):
    """A round stone tower with a stone or two standing proud; merlons, or a roof `rh` high."""
    rnd = random.Random(seed)
    with at(loc):
        lathe(([(r * 1.14, 0), (r * 1.14, 0.06), (r, 0.10)] if foot else [(r, 0)]) + [(r * 0.96, h - r * 0.62), (r * 1.20, h - r * 0.30), (r * 1.20, h), (r * 0.9, h), (0, h)], mat, seg=56)
        torus(r * 1.19, r * 0.065, band, (0, 0, h - r * 0.28), axis='z', seg=48)
        torus(r * 1.0, r * 0.06, band, (0, 0, h * 0.36), axis='z', seg=48)
        for k in range(9):
            a = math.radians(rnd.uniform(-170, -10))
            z = rnd.uniform(0.14, h - r * 0.8)
            if any(abs(math.degrees(a) + 90 - q) < 26 and abs(z - h * t) < r * 0.6 for q, t in slits) or abs(z - h * 0.36) < 0.05:
                continue
            block((r * 0.42, 0.030, r * 0.22), rnd.choice((band, 'stonelite2')), (r * 0.985 * math.cos(a), r * 0.985 * math.sin(a), z), rot=(0, 0, a + math.pi / 2), bevel=0.010)
        for q, t in slits:
            with at((0, 0, h * t), (0, 0, q)):
                cut(arch(r * 0.50, r * 0.96), 0.05, band, (0, -r * 0.965, -r * 0.08), bevel=0.008)
                cut(arch(r * 0.30, r * 0.78), 0.06, 'opening', (0, -r * 0.975, 0), bevel=0.0)
        if roof:
            cone_roof(r * 1.42, rh or r * 2.6, (0, 0, h), roof)
            ball(r * 0.17, 'gold', (0, 0, h + (rh or r * 2.6) + r * 0.06))
        else:
            merlons(r * 1.06, h + r * 0.17, n, (r * 0.44, r * 0.26, r * 0.38), mat, 0.5)


def ashlar(w, h, y, z=0.0, x=0.0, seed=1, n=10, mats=('stonep', 'stonelite2'), keep=None, bw=0.12, bh=0.055):
    """A few dressed stones standing proud of a wall that looks -y: enough to say masonry."""
    rnd = random.Random(seed)
    rows = max(2, int(h / (bh * 1.7)))
    for _ in range(n * 3):
        r = rnd.randrange(rows)
        px = rnd.uniform(-w / 2 + bw * 0.6, w / 2 - bw * 0.6)
        pz = (r + 0.5) * h / rows
        if keep and keep(px, pz):
            continue
        block((bw * rnd.uniform(0.75, 1.2), 0.030, bh), mats[rnd.randrange(len(mats))], (x + px, y, z + pz), bevel=0.009)
        n -= 1
        if not n:
            break


def battlement(w, y, z, n, mat='stonelite', size=(0.10, 0.11, 0.11), x=0.0):
    for i in range(n):
        block(size, mat, (x + (-w / 2 + size[0] / 2) + (w - size[0]) * i / (n - 1), y, z + size[2] / 2), bevel=0.014)


# ---------------------------------------------------------------- the four buildings

def castle(roof='red', flag='red'):
    """The town's castle: a gatehouse between two round towers, a keep behind it under a tall red
    roof, two roofed towers at the back. About 1.5 wide and 2.0 tall, looking -y."""
    # curtain walls
    block((1.12, 0.78, 0.46), 'stonelite', (0, 0.06, 0.23), bevel=0.015)
    block((1.16, 0.82, 0.045), 'stonep', (0, 0.06, 0.445), bevel=0.012)
    battlement(0.86, -0.32, 0.46, 6)
    for s in (-1, 1):
        for y in (-0.12, 0.08, 0.28):
            block((0.11, 0.10, 0.11), 'stonelite', (s * 0.525, y, 0.515), bevel=0.014)
    block((1.18, 0.84, 0.07), 'stonep', (0, 0.06, 0.03), bevel=0.016)
    ashlar(0.70, 0.34, -0.335, 0.07, seed=4, n=7, keep=lambda x, z: abs(x) < 0.25)
    # the towers
    for s in (-1, 1):
        tower(0.175, 0.80, (s * 0.60, 0.40, 0), roof=roof, rh=0.50, seed=3 + s, slits=((0, 0.62),))
        tower(0.205, 0.68, (s * 0.57, -0.30, 0), seed=5 + s, slits=((0, 0.50),))
    # the keep
    block((0.62, 0.54, 0.98), 'stonelite', (0, 0.16, 0.49), bevel=0.018)
    ashlar(0.58, 0.44, -0.115, 0.52, seed=8, n=7, keep=lambda x, z: abs(x) < 0.21 and 0.05 < z < 0.38)
    block((0.72, 0.64, 0.075), 'stonep', (0, 0.16, 0.97), bevel=0.016)
    battlement(0.72, -0.12, 1.005, 5, size=(0.10, 0.10, 0.10))
    for s in (-1, 1):
        for y in (0.04, 0.21, 0.38):
            block((0.10, 0.10, 0.10), 'stonelite', (s * 0.31, y, 1.055), bevel=0.014)
        cut(arch(0.15, 0.25), 0.04, 'stonep', (s * 0.125, -0.115, 0.585), bevel=0.008)
        cut(arch(0.095, 0.205), 0.05, 'lamp', (s * 0.125, -0.122, 0.600), bevel=0.0)
    cone_roof(0.315, 0.66, (0, 0.16, 1.03), roof, rows=5)
    ball(0.045, 'gold', (0, 0.16, 1.71))
    pennon(0, 2.02, 0.36, 0.20, flag, pole=0.36, y=0.16, r=0.018)
    # the gate, in its own house
    block((0.42, 0.16, 0.50), 'stonelite', (0, -0.36, 0.25), bevel=0.014)
    block((0.46, 0.20, 0.05), 'stonep', (0, -0.36, 0.50), bevel=0.012)
    battlement(0.44, -0.40, 0.52, 4, size=(0.08, 0.09, 0.09))
    gate(0.25, 0.33, -0.44)


def watchtower(flag='red', base=True):
    """A tall tower of timber: four legs leaning in, crossed braces, a railed lookout under a red
    roof, a gold bell hung in it and a ladder up the front. About 0.95 wide and 2.2 tall."""
    b, t, H = 0.44, 0.27, 1.12
    P = lambda sx, sy, z: (sx * (b + (t - b) * z / H), sy * (b + (t - b) * z / H), z)
    for sx in (-1, 1):
        for sy in (-1, 1):
            sweep([P(sx, sy, -0.0), P(sx, sy, H)], 0.052, 'oak', shape=4, seg=16, steps=1, normal=(0, 1, 0))
            if base:
                block((0.19, 0.19, 0.11), 'stonep', (sx * b, sy * b, 0.05), bevel=0.022)
    for z, w in ((0.36, 0.040), (0.78, 0.036)):
        for q in ((-1, -1, 1, -1), (1, -1, 1, 1), (-1, -1, -1, 1), (-1, 1, 1, 1)):
            A, B = P(q[0] * 1.10, q[1], z), P(q[2] * 1.10, q[3], z)
            sweep([A, B], w, 'plankx', shape=4, seg=12, steps=1)
    for z0, z1 in ((0.38, 0.77), (0.02, 0.35)):
        for q in ((-1, -1, 1, -1), (1, -1, 1, 1)):
            if z0 < 0.1 and q[1] == q[3]:
                continue                                      # the ladder's side stays open below
            for k in (0, 1):
                A, B = P(q[0], q[1], z0 if k else z1), P(q[2], q[3], z1 if k else z0)
                sweep([A, B], 0.027, 'plankx', shape=4, seg=12, steps=1)
    # the ladder
    for s in (-1, 1):
        sweep([(s * 0.105, -0.66, 0.0), (s * 0.095, -0.335, H + 0.10)], 0.026, 'beech', seg=12, steps=1)
    for i in range(8):
        q = (i + 0.6) / 8
        y, z = -0.66 + (0.325) * q, (H + 0.10) * q
        rod(0.021, 0.21, 'beech', (0, y - 0.004, z), rot=(0, math.pi / 2, 0), seg=12)
    # the deck and its rail
    for q in (-0.24, 0.24):
        block((0.94, 0.055, 0.06), 'plankx', (0, q, H + 0.01), bevel=0.012)
    for i in range(6):
        block((0.152, 0.94, 0.050), 'planky' if i % 2 else 'oak', (-0.395 + 0.158 * i, 0, H + 0.055), bevel=0.012)
    D, top = 0.42, H + 0.08
    for sx in (-1, 1):
        for sy in (-1, 1):
            block((0.075, 0.075, 0.72), 'oak', (sx * D, sy * D, top + 0.34), bevel=0.014)
    for z in (0.12, 0.25):
        for s in (-1, 1):
            block((0.84, 0.040, 0.060), 'plankx', (0, s * D, top + z), bevel=0.012)
            block((0.040, 0.84, 0.060), 'planky', (s * D, 0, top + z), bevel=0.012)
    # the bell, on a beam
    zr = top + 0.70
    block((0.94, 0.94, 0.06), 'walnutx', (0, 0, zr), bevel=0.012)
    with at((0, -0.05, zr - 0.42), s=1.18):
        lathe([(0.0, 0.02), (0.13, 0.015), (0.178, -0.005), (0.182, 0.018), (0.140, 0.065), (0.118, 0.15), (0.105, 0.21), (0.055, 0.255), (0, 0.262)], 'gold', seg=48)
        torus(0.128, 0.013, 'goldlite', (0, 0, 0.095), axis='z', seg=40)
        ball(0.045, 'golddark', (0, 0, -0.03))
        torus(0.038, 0.014, 'golddark', (0, 0, 0.285), seg=24)
    # the roof: four sides in courses
    with at((0, 0, zr + 0.02), (0, 0, 45)):
        r, h, n = 0.76, 0.52, 5
        prof = [(0, 0), (r, -0.01)]
        for i in range(n):
            a, c = 1 - i / n, 1 - (i + 1) / n
            prof += [(r * a + (0.040 if i else 0.0), h * i / n - (0.014 if i else 0)), (r * c, h * (i + 1) / n)]
        prof[-1] = (0.0, h)
        lathe(prof, 'tile2', seg=4)
        for k in range(4):
            a = math.pi / 2 * k
            sweep([(r * 1.02 * math.cos(a), r * 1.02 * math.sin(a), 0.03), (0, 0, h + 0.03)], [0.030, 0.026], 'reddark', seg=10, steps=1)
    ball(0.055, 'gold', (0, 0, zr + 0.57))
    if flag:
        pennon(0, zr + 0.93, 0.36, 0.20, flag, pole=0.36, y=0, r=0.018)


def rack(n=3, w=0.62, kinds=('sword', 'axe', 'spear')):
    """A weapon rack: two posts, two bars, the weapons leaning on it. The posts stand at y 0."""
    for s in (-1, 1):
        block((0.065, 0.065, 0.46), 'walnutw', (s * w / 2, 0, 0.23), bevel=0.014)
        block((0.085, 0.26, 0.050), 'walnutx', (s * w / 2, 0, 0.025), bevel=0.014)
    for z in (0.17, 0.40):
        block((w + 0.05, 0.050, 0.055), 'oakx', (0, -0.030, z), bevel=0.012)
    for i in range(n):
        x = (i - (n - 1) / 2) * w * 0.78 / max(1, n - 1)
        k = kinds[i % len(kinds)]
        with at((x, -0.10, 0.03), (-9, 0, 0)):
            if k == 'sword':
                with at((0, 0, 0.60), (180, 0, 0)):
                    sword(L=0.55, w=0.135, grip=0.15, guard=0.25)
            elif k == 'spear':
                rod(0.022, 0.80, 'beech', (0, 0, 0.40))
                with at((0, 0, 0.76), s=1.0):
                    cut([(-0.030, 0), (0.030, 0), (0.075, 0.09), (0, 0.27), (-0.075, 0.09)], 0.045, 'edge', bevel=0.012)
                torus(0.027, 0.014, 'red', (0, 0, 0.75), axis='z', seg=20)
            else:
                rod(0.024, 0.74, 'beech', (0, 0, 0.37))
                cut([(-0.03, 0.56), (0.03, 0.56), (0.17, 0.48), (0.195, 0.62), (0.17, 0.77), (0.03, 0.70), (-0.03, 0.70), (-0.09, 0.68), (-0.09, 0.58)], 0.055, 'edge', bevel=0.014)


def longhouse(rich=True):
    """The barracks: a long timbered house under a red shingled roof, shields on its wall, swords
    crossed over the door and a weapon rack out in front. About 1.7 wide, 1.25 tall."""
    w, d, h = 1.46, 0.74, 0.46
    block((w + 0.10, d + 0.10, 0.11), 'stonep', (0, 0.14, 0.05), bevel=0.018)
    block((w, d, h), 'plaster', (0, 0.14, 0.08 + h / 2), bevel=0.010)
    y = 0.14 - d / 2
    z0 = 0.10
    for x in (-w / 2 + 0.03, -0.235, 0.235, w / 2 - 0.03):
        block((0.085, 0.075, h), 'walnutw', (x, y, z0 + h / 2 - 0.01), bevel=0.014)
    for z in (z0 + 0.03, z0 + h - 0.04):
        block((w + 0.02, 0.070, 0.075), 'walnutx', (0, y, z), bevel=0.014)
    for s in (-1, 1):                                         # the gable ends
        with at((s * w / 2, 0.14, 0), (0, 0, 90)):
            cut([(-d / 2, 0.08 + h), (d / 2, 0.08 + h), (0, 0.08 + h + 0.50)], 0.05, 'plaster', bevel=0.0)
            for t in (-d / 2 + 0.03, 0, d / 2 - 0.03):
                block((0.075, 0.085, h), 'walnutw', (t, 0, z0 + h / 2), bevel=0.012)
            line([(-d / 2, z0 + h - 0.02), (d / 2, z0 + h - 0.02)], 0.042, 'walnutx', y=0, seg=8)
            cut(arch(0.17, 0.22), 0.09, 'walnutw', (0, 0, z0 + h + 0.03), bevel=0.01)
            cut(arch(0.11, 0.17), 0.11, 'lamp', (0, 0, z0 + h + 0.05), bevel=0.0)
    shingles(w + 0.24, d + 0.14, 0.52, (0, 0.14, 0.08 + h - 0.02), rows=5, cols=9)
    # the door, and what hangs over it
    cut(arch(0.33, 0.40), 0.08, 'walnutw', (0, y - 0.025, 0.09), bevel=0.012)
    cut(arch(0.25, 0.345), 0.09, 'planky', (0, y - 0.034, 0.09), bevel=0.008)
    for k in (-1, 0, 1):
        line([(k * 0.062, 0.10), (k * 0.062, 0.41 - abs(k) * 0.03)], 0.006, 'walnut', y=y - 0.082)
    ball(0.022, 'gold', (0.080, y - 0.090, 0.25))
    for s, m in ((-1, 'red'), (1, 'red')):                    # round shields between the posts
        with at((s * 0.475, y - 0.055, 0.345), s=0.43):
            round_shield(field=m)
    # the porch: a gable to the front, with the house's sign in it
    with at((0, y - 0.02, 0)):
        for s in (-1, 1):
            block((0.075, 0.075, 0.52), 'walnutw', (s * 0.275, -0.13, 0.27), bevel=0.014)
            block((0.12, 0.12, 0.07), 'stonep', (s * 0.275, -0.13, 0.035), bevel=0.014)
        block((0.64, 0.08, 0.075), 'walnutx', (0, -0.13, 0.545), bevel=0.014)
        cut([(-0.30, 0.57), (0.30, 0.57), (0, 0.97)], 0.05, 'plaster', (0, -0.12, 0), bevel=0.0)
        with at((0, 0.16, 0.565), (0, 0, 90)):
            shingles(0.68, 0.70, 0.445, rows=4, cols=4, seed=6)
        with at((0, -0.215, 0.70)):
            for s in (-1, 1):
                with at((0, -0.012 * s, 0), (0, s * 54, 0)):
                    with at((0, 0, -0.17)):
                        sword(L=0.42, w=0.12, grip=0.10, guard=0.20)
            with at((0, -0.055, 0), s=0.27):
                round_shield(field='gold', rim='golddark', boss='red')
    if rich:
        with at((0.62, -0.60, 0), (0, 0, -4), s=0.74):
            rack()
        with at((-0.62, -0.60, 0), (0, 0, 4), s=0.74):
            rack(kinds=('spear', 'sword', 'axe'))


def mine(gold=True, rails=True):
    """The gold mine: a hill of cut rock with a timbered mouth, rails running out of it, and a
    heap of gold at its side. About 1.7 wide, 1.35 tall."""
    for x, y, z, r, m, sd, sc in ((-0.30, 0.34, 0.34, 0.50, 'rock1', 3, (1.0, 0.9, 1.15)), (0.36, 0.36, 0.30, 0.46, 'rock2', 8, (1.05, 0.9, 1.1)),
                                  (0.02, 0.44, 0.74, 0.46, 'rock1', 5, (0.95, 0.8, 1.05)), (-0.62, 0.20, 0.16, 0.32, 'rock2', 6, (1, 1, 1)),
                                  (0.68, 0.18, 0.15, 0.30, 'rock1', 9, (1, 1, 1)), (-0.36, 0.05, 0.62, 0.24, 'rock2', 12, (1.2, 1, 0.9)),
                                  (0.36, 0.10, 0.66, 0.25, 'rock1', 14, (1.2, 1, 0.9)), (0.0, 0.12, 0.88, 0.22, 'rock2', 21, (1.4, 1, 0.8))):
        rock(r, (x, y, z), m, sd, sc)
    for i, (x, y, z, r, m) in enumerate(((-0.40, 0.08, 0.80, 0.19, 'grassp'), (0.06, 0.30, 1.17, 0.27, 'grassp'), (0.42, 0.10, 0.83, 0.18, 'grassdark'),
                                         (-0.68, 0.10, 0.38, 0.17, 'grassdark'), (0.24, 0.24, 1.06, 0.17, 'grassdark'), (0.74, 0.06, 0.34, 0.15, 'grassp'))):
        ob = rock(r, (x, y, z), m, 30 + i, (1.15, 1.0, 0.42))
        ob.rotation_euler = (0.12, 0.10 * (-1) ** i, i * 1.1)
    # the mouth
    with at((0, -0.20, 0)):
        cut(arch(0.60, 0.68), 0.30, 'opening', (0, 0.02, 0), bevel=0.0)
        for s in (-1, 1):
            with at((s * 0.315, -0.13, 0), (0, s * -4, 0)):
                block((0.125, 0.14, 0.70), 'oak', (0, 0, 0.35), bevel=0.020)
                block((0.150, 0.165, 0.055), 'iron', (0, 0, 0.16), bevel=0.010)
            sweep([(s * 0.285, -0.15, 0.48), (s * 0.13, -0.15, 0.665)], 0.040, 'plankx', shape=4, seg=12, steps=1)
        block((0.90, 0.165, 0.135), 'oakx', (0, -0.135, 0.735), bevel=0.022)
        for s in (-1, 1):
            ball(0.028, 'iron', (s * 0.315, -0.222, 0.735), scale=(1, 0.6, 1))
        with at((0, -0.235, 0.745)):                          # a gold nugget over the door
            nugget(0.092, (0, 0, 0), 'goldlite', 2)
    # rails out of the dark
    if rails:
        for i in range(5):
            block((0.50, 0.095, 0.045), 'plankx' if i % 2 else 'oakx', (0, -0.24 - i * 0.158, 0.022), bevel=0.012)
        for s in (-1, 1):
            block((0.050, 0.86, 0.050), 'steel', (s * 0.150, -0.51, 0.065), bevel=0.012)
    if gold:
        rnd = random.Random(5)
        k = 0
        for w, dd, z, rows, cols in ((0.50, 0.40, 0.06, 4, 5), (0.34, 0.25, 0.17, 3, 4), (0.17, 0.10, 0.275, 2, 2), (0, 0, 0.35, 1, 1)):
            for a in range(rows):
                for b in range(cols):
                    x = (b / max(1, cols - 1) - 0.5) * w + rnd.uniform(-0.02, 0.02)
                    yy = (a / max(1, rows - 1) - 0.5) * dd + rnd.uniform(-0.02, 0.02)
                    if (2 * x / max(w, .1)) ** 2 + (2 * yy / max(dd, .1)) ** 2 > 1.7:
                        continue
                    nugget(rnd.uniform(0.078, 0.108), (0.60 + x, -0.36 + yy, z), 'goldlite' if k % 3 == 0 else 'gold', k)
                    k += 1
    # the pick, leaning on the frame, and a lantern
    with at((-0.47, -0.44, 0.02), (-14, 14, 0)):
        lathe([(0.034, 0), (0.028, 0.10), (0.030, 0.60), (0.036, 0.66)], 'beech', seg=20)
        sweep([(-0.27, 0, 0.46), (-0.15, 0, 0.57), (0, 0, 0.615), (0.15, 0, 0.57), (0.27, 0, 0.46)], [(0.012, 0.014), (0.034, 0.034), (0.050, 0.044), (0.034, 0.034), (0.012, 0.014)], 'steel', normal=(0, 1, 0), shape=3, seg=14)
