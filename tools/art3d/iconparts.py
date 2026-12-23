"""The things more than one interface icon shows: swords, helmets, shields, castles, the minecart,
chests, cards, scrolls. Shapes and paints come from iconkit.py; the icons themselves are in the
icon_*.py files. Everything stands about the origin, front to -y, unless a note says otherwise.
"""
import math

from form import _mesh, sweep
from iconkit import at, cut, hollow, line, pennon, rrect, star, stroke, torus
from prim import _finish, ball, block, lathe, rod


# ---------------------------------------------------------------- arms

def blade(L, w, d=0.05, mats=('edge', 'steel'), tip=0.16):
    """A straight two-edged blade from z 0 up to L, a ridge down its face: one half takes the light
    and the other does not, which is what says steel at any size."""
    t = L * (1 - tip)
    for s, m in ((-1, mats[0]), (1, mats[1])):
        vs = [(0, -d, 0), (s * w / 2, 0, 0), (0, d, 0), (0, -d, t), (s * w / 2, 0, t), (0, d, t), (0, 0, L)]
        fs = [(0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 6), (4, 5, 6), (0, 2, 1), (0, 3, 6, 5, 2)]
        if s < 0:
            fs = [tuple(reversed(f)) for f in fs]
        _finish(_mesh('blade', vs, fs), m, smooth=False, bevel=0.004)


def sword(L=0.72, w=0.13, grip=0.20, guard=0.34, hilt='gold', wrap='leatherp', d=0.045):
    """A sword standing on its pommel's axis: the guard at z 0, the blade up, the grip down."""
    with at((0, 0, 0.03)):
        blade(L, w, d)
    sweep([(-guard / 2, 0, -0.012), (-guard * 0.25, 0, 0.012), (0, 0, 0.018), (guard * 0.25, 0, 0.012), (guard / 2, 0, -0.012)],
          [(0.044, 0.036), (0.040, 0.032), (0.048, 0.044), (0.040, 0.032), (0.044, 0.036)], hilt, normal=(0, 1, 0), seg=16)
    for s in (-1, 1):
        ball(0.046, hilt, (s * guard / 2, 0, -0.012))
    lathe([(0.036, -grip), (0.046, -grip * 0.6), (0.036, -0.02)], wrap, seg=20)
    for k in range(3):
        torus(0.043, 0.010, 'leatherdark', (0, 0, -grip * (0.25 + 0.25 * k)), axis='z', seg=20)
    ball(0.062, hilt, (0, 0, -grip - 0.035))


def club(L=1.0, r=0.105):
    """The militia's club: a turned handle swelling to a studded head."""
    lathe([(0.0, 0.0), (0.050, 0.004), (0.054, 0.03), (0.036, 0.07), (0.038, L * 0.40), (r * 0.80, L * 0.66), (r, L * 0.86),
           (r * 0.86, L * 0.96), (r * 0.4, L), (0, L)], 'oak', seg=36)
    torus(r * 0.80, 0.020, 'iron', (0, 0, L * 0.665), axis='z', seg=28)
    torus(r * 1.0, 0.020, 'iron', (0, 0, L * 0.875), axis='z', seg=28)
    for k in range(6):
        a = math.radians(-90 + 60 * k)
        ball(0.026, 'silver', (r * 0.95 * math.cos(a), r * 0.95 * math.sin(a), L * 0.77))


def helmet(crest='red', bowl='silver', band='gold', face=True, cheeks=True):
    """A soldier's helmet, worn by nobody: the dark of the face opening between two cheek plates,
    a nasal, a gold brow band and a combed crest. About 0.8 wide, from z -0.34 to 0.55."""
    if face:
        lathe([(0.27, -0.30), (0.32, 0.0), (0.30, 0.10), (0, 0.12)], 'opening', seg=36)
    lathe([(0.375, -0.02), (0.385, 0.06), (0.365, 0.18), (0.305, 0.30), (0.20, 0.385), (0.08, 0.42), (0, 0.425)], bowl, seg=56)
    torus(0.385, 0.040, band, (0, 0, 0.03), axis='z', seg=56)
    if cheeks:
        for s in (-1, 1):
            # a plate wrapped round the side of the head, cut away towards the face
            vs, fs = [], []
            n, m = 10, 6
            for side in (0, 1):
                R = 0.372 - side * 0.045
                for i in range(n + 1):
                    a = math.radians(-54 + 96 * i / n)
                    for j in range(m + 1):
                        t = j / m
                        low = -0.36 + 0.10 * (i / n)
                        z = 0.02 + (low - 0.02) * t
                        aa = a + math.radians(-15 * math.sin(t * math.pi * 0.55)) * (1 - i / n)
                        vs.append((s * R * math.cos(aa), R * math.sin(aa), z))
            N = (n + 1) * (m + 1)
            for i in range(n):
                for j in range(m):
                    a = i * (m + 1) + j
                    b = a + m + 1
                    fs += [(a, a + 1, b + 1, b), (N + a, N + b, N + b + 1, N + a + 1)]
            for i in range(n):
                a, b = i * (m + 1) + m, (i + 1) * (m + 1) + m
                fs.append((a, N + a, N + b, b))
            for j in range(m):
                fs += [(j, N + j, N + j + 1, j + 1), (n * (m + 1) + j, n * (m + 1) + j + 1, N + n * (m + 1) + j + 1, N + n * (m + 1) + j)]
            _finish(_mesh('cheek', vs, fs), bowl, bevel=0.010)
            ball(0.030, band, (s * 0.30, -0.235, -0.10))
        sweep([(0, -0.385, 0.05), (0, -0.392, -0.06), (0, -0.375, -0.17)], [(0.022, 0.044), (0.022, 0.036), (0.018, 0.026)],
              bowl, normal=(0, 1, 0), shape=3)
    sweep([(0, -0.372, 0.10), (0, -0.33, 0.27), (0, -0.20, 0.405), (0, 0, 0.445), (0, 0.2, 0.40)], (0.022, 0.034), band,
          normal=(0, 0, 1), seg=14)
    if crest:
        # a fan of a crest, front to back
        pts = []
        for i in range(15):
            a = math.radians(150 - 175 * i / 14)
            pts.append((-0.36 * math.cos(a) * 1.0, 0.40 + 0.21 * math.sin(a)))
        out = [(y, z) for y, z in pts]
        base = [(0.30 * math.cos(math.radians(150 - 140 * i / 10)) * -1, 0.24 + 0.20 * math.sin(math.radians(150 - 140 * i / 10))) for i in range(11)]
        P = out + base[::-1]
        vs = [(-0.055, y, z) for y, z in P] + [(0.055, y, z) for y, z in P]
        n = len(P)
        fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [((i + 1) % n, i, n + i, n + (i + 1) % n) for i in range(n)]
        _finish(_mesh('crest', vs, fs), crest, bevel=0.03)


def round_shield(R=0.42, field='red', rim='gold', boss='gold', ring=True, planks=False):
    """A round shield facing the viewer, domed, its rim metal."""
    from iconkit import disc
    disc(R, 0.06, field if not planks else 'oak', dome=0.06)
    torus(R, 0.048, rim, (0, -0.03, 0), seg=72)
    if ring:
        torus(R * 0.60, 0.016, rim, (0, -0.072, 0), seg=56)
    if boss:
        with at((0, -0.075, 0)):
            disc(R * 0.24, 0.03, boss, dome=0.075)


SHIELD = [(0, 0.46), (0.17, 0.425), (0.345, 0.44), (0.375, 0.42), (0.385, 0.16), (0.355, -0.08), (0.26, -0.29), (0.12, -0.43), (0, -0.50)]


def heater(n=5):
    """The outline of a heater shield, about 0.77 wide and 0.96 tall, as [(x, z), ...]. The top keeps
    its corners; the sides run down to the point in one curve."""
    from iconkit import round_off
    R = SHIELD[:4] + round_off(SHIELD[3:], n)[1:]
    return R + [(-x, z) for x, z in R[-2:0:-1]]


def feather(x, z, ang, ln, w, mat, y=0.0, d=0.07):
    """One broad feather from its root: straight on its leading edge, round at the tip."""
    P = [(0, -0.30 * w), (0, 0.30 * w)]
    P += [(ln * (0.35 + 0.0 * i), 0.5 * w) for i in range(1)]
    P += [(ln - w * 0.5 + w * 0.5 * math.sin(math.pi * i / 8), 0.5 * w * math.cos(math.pi * i / 8)) for i in range(9)]
    P += [(ln * 0.35, -0.5 * w)]
    with at((x, y, z), (0, -ang, 0)):
        cut(P, d, mat, bevel=min(d, w) * 0.34)


def wing(L=0.6, n=4, mats=('white', 'cream'), w=0.17, spread=(62, 4), root='gold', y=0.0):
    """A carved wing reaching to the right from the origin: long feathers above, short below, each
    lying over the next, and a small covert row over their roots."""
    for i in range(n):
        t = i / (n - 1)
        a = spread[0] + (spread[1] - spread[0]) * t
        feather(0.02 * i, 0.10 * L - 0.20 * L * t, a, L * (1 - 0.42 * t), w, mats[i % 2], y=y + 0.022 * i)
    for i in range(n - 1):
        t = i / max(1, n - 2)
        a = spread[0] + (spread[1] - spread[0]) * t - 8
        feather(0.0, 0.08 * L - 0.16 * L * t, a, L * (0.52 - 0.16 * t), w * 0.86, mats[(i + 1) % 2], y=y - 0.05 + 0.02 * i)
    if root:
        ball(0.075 * L / 0.6, root, (0.01, y - 0.07, 0.0))


# ---------------------------------------------------------------- buildings

def merlons(R, z, n, size, mat, phase=0.0):
    for i in range(n):
        a = 2 * math.pi * (i + phase) / n
        block(size, mat, (R * math.cos(a), R * math.sin(a), z), rot=(0, 0, a + math.pi / 2), bevel=size[2] * 0.14)


def turret(r, h, loc, mat='stonelite', roof=None, crown=True, n=8, slit=True, bandm='stonep'):
    """A round tower of stone: a foot, a string course, a corbelled top with merlons or a cone roof."""
    with at(loc):
        lathe([(r * 1.10, 0), (r * 1.10, h * 0.06), (r, h * 0.09), (r * 0.97, h * 0.78), (r * 1.18, h * 0.86), (r * 1.18, h), (r * 0.9, h), (0, h)], mat, seg=48)
        torus(r * 1.0, r * 0.07, bandm, (0, 0, h * 0.40), axis='z', seg=40)
        if crown and not roof:
            merlons(r * 1.05, h + r * 0.17, n, (r * 0.42, r * 0.26, r * 0.36), mat, 0.5)
        if roof:
            lathe([(r * 1.42, h * 0.985), (r * 1.40, h + r * 0.10), (r * 0.72, h + r * 1.05), (0, h + r * 2.15)], roof, seg=48)
            torus(r * 1.40, r * 0.07, 'golddark', (0, 0, h + r * 0.02), axis='z', seg=48)
        if slit:
            cut(arch(r * 0.32, r * 0.75), 0.05, 'opening', (0, -r * 0.985, h * 0.56), bevel=0.0)


def arch(w, h, n=10):
    """A doorway: straight sides, a round head. The bottom sits at z 0."""
    r = w / 2
    return [(-r, 0), (r, 0)] + [(r * math.cos(math.pi * i / n), h - r + r * math.sin(math.pi * i / n)) for i in range(n + 1)]


def gate(w, h, y, z=0.0, frame='stonep', door='plank'):
    """An arched gate in a wall whose face is at y: a stone surround and a planked door."""
    cut(arch(w * 1.36, h * 1.16), 0.05, frame, (0, y - 0.005, z), bevel=0.012)
    cut(arch(w, h), 0.06, 'opening', (0, y - 0.012, z), bevel=0.0)
    cut(arch(w * 0.90, h * 0.95), 0.06, door, (0, y - 0.018, z), bevel=0.01)
    for k in (-1, 0, 1):
        line([(k * w * 0.225, 0.01), (k * w * 0.225, h * (0.90 if k == 0 else 0.80))], w * 0.018, 'walnut', y=y - 0.05)
    for q in (0.26, 0.62):
        stroke([(-w * 0.43, h * q), (w * 0.43, h * q)], h * 0.075, 0.025, 'iron', y=y - 0.052)


def small_castle(flag=True, roof='red'):
    """The town's castle as the bottom bar shows it: two corner towers, a gatehouse between, a keep
    behind with a red roof, and one flag. About 1.0 wide, 1.05 tall."""
    block((0.62, 0.30, 0.40), 'stonelite', (0, 0.0, 0.20), bevel=0.015)
    for i in range(5):
        block((0.082, 0.10, 0.095), 'stonelite', (-0.24 + 0.12 * i, -0.10, 0.435), bevel=0.012)
    block((0.62, 0.33, 0.035), 'stonep', (0, 0, 0.375), bevel=0.01)
    turret(0.165, 0.56, (-0.34, -0.06, 0), n=7)
    turret(0.165, 0.56, (0.34, -0.06, 0), n=7)
    turret(0.20, 0.64, (0, 0.16, 0), roof=roof, slit=True)
    gate(0.21, 0.27, -0.15)
    if flag:
        pennon(0, 1.30, 0.36, 0.20, 'red', pole=0.32, y=0.16, r=0.020)


# ---------------------------------------------------------------- the minecart

def rail(L=1.25, gauge=0.46, sleepers=4):
    for i in range(sleepers):
        x = -L / 2 + L * (i + 0.5) / sleepers
        block((0.11, gauge + 0.30, 0.055), 'plankx' if i % 2 else 'planky', (x, 0, 0.028), bevel=0.012)
    for s in (-1, 1):
        block((L, 0.052, 0.050), 'steel', (0, s * gauge / 2, 0.080), bevel=0.012)


def wheel(r, loc):
    with at(loc):
        from iconkit import disc
        disc(r, 0.055, 'iron', dome=0.0)
        torus(r * 0.86, r * 0.17, 'steel', (0, -0.030, 0), seg=40, flat=0.7)
        disc(r * 0.30, 0.10, 'gold', (0, -0.02, 0), dome=0.02)
        for k in range(4):
            a = math.pi / 4 + math.pi / 2 * k
            rod(0.016, r * 1.2, 'steel', (0.36 * r * math.cos(a), -0.036, 0.36 * r * math.sin(a)), rot=(0, math.pi / 2 - a, 0), seg=8)


def tub(L0=0.66, L1=0.92, W0=0.44, W1=0.62, z0=0.23, z1=0.66, t=0.045):
    """The cart's box: planks flaring outwards, open at the top, bound in iron with gold corners."""
    vs = []
    for (l, w, z) in ((L0, W0, z0), (L1, W1, z1), (L1 - 2 * t, W1 - 2 * t, z1), (L0 - 2 * t, W0 - 2 * t, z0 + t)):
        vs += [(-l / 2, -w / 2, z), (l / 2, -w / 2, z), (l / 2, w / 2, z), (-l / 2, w / 2, z)]
    fs = [(3, 2, 1, 0), (12, 13, 14, 15)]
    for k in range(3):
        for i in range(4):
            j = (i + 1) % 4
            fs.append((k * 4 + i, k * 4 + j, k * 4 + 4 + j, k * 4 + 4 + i))
    _finish(_mesh('tub', vs, fs), 'plankx', smooth=False, bevel=0.012)

    def P(u, v, side):
        """u -1..1 along the wall, v 0..1 up it; side 0 front, 1 right, 2 back, 3 left."""
        l, w, z = L0 + (L1 - L0) * v, W0 + (W1 - W0) * v, z0 + (z1 - z0) * v
        return {0: (u * l / 2, -w / 2, z), 1: (l / 2, u * w / 2, z), 2: (-u * l / 2, w / 2, z), 3: (-l / 2, -u * w / 2, z)}[side]
    for q in (0.34, 0.68):                      # the gaps between the planks
        for s in (0, 1, 3):
            sweep([P(-0.97, q, s), P(0.97, q, s)], 0.007, 'walnut', seg=6, steps=1)
    for z, h in ((0.03, 0.040), (0.985, 0.046)):   # the iron rims
        ring = [P(-1, z, 0), P(1, z, 0), P(1, z, 1), P(1, z, 2)]
        for i in range(4):
            a, b = ring[i], ring[(i + 1) % 4]
            sweep([a, b], (h, 0.026), 'iron' if z < 0.5 else 'steel', normal=(0, 0, 1), shape=4, seg=12, steps=1)
        for c in ring:
            ball(h * 1.02, 'iron' if z < 0.5 else 'steel', c)
    for u in (-0.52, 0.52):                     # the straps down the long side, with their rivets
        a, b = P(u, 0.0, 0), P(u, 1.0, 0)
        sweep([a, b], (0.016, 0.040), 'steel', normal=(0, 1, 0), shape=4, seg=12, steps=1)
        for q in (0.2, 0.5, 0.8):
            c = P(u, q, 0)
            ball(0.019, 'goldlite', (c[0], c[1] - 0.018, c[2]))
    a, b = P(0, 0, 1), P(0, 1, 1)
    sweep([a, b], (0.016, 0.040), 'steel', normal=(1, 0, 0), shape=4, seg=12, steps=1)
    a, b = P(0, 0, 3), P(0, 1, 3)
    sweep([a, b], (0.016, 0.040), 'steel', normal=(1, 0, 0), shape=4, seg=12, steps=1)


def minecart(load=0.0, stuff=None, track=True):
    """The minecart: 0 empty, 0.5 half, 1 heaped. `stuff(x, y, z, i)` lays one piece of the load."""
    if track:
        rail()
    block((0.62, 0.34, 0.07), 'walnutx', (0, 0, 0.225), bevel=0.012)
    for x in (-0.235, 0.235):
        for y in (-0.255, 0.255):
            wheel(0.125, (x, y, 0.225))
    tub()
    block((0.72, 0.42, 0.02), 'coal', (0, 0, 0.30), bevel=0.0)
    if load:
        heap(load, stuff)


def nugget(r, loc, mat='gold', seed=0):
    """A lump of gold with flats on it, not a ball: a few facets catch the light and the rest do not."""
    import random
    rnd = random.Random(seed)
    n, m = 7, 4
    vs = [(0, 0, r)]
    for j in range(1, m):
        th = math.pi * j / m
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * (j % 2)) / n
            q = r * rnd.uniform(0.86, 1.14)
            vs.append((q * math.sin(th) * math.cos(a), q * math.sin(th) * math.sin(a), q * 0.85 * math.cos(th)))
    vs.append((0, 0, -r * 0.8))
    fs = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for j in range(m - 2):
        for i in range(n):
            a, b = 1 + j * n + i, 1 + j * n + (i + 1) % n
            fs += [(a, a + n, b + n, b)]
    last = len(vs) - 1
    b0 = 1 + (m - 2) * n
    fs += [(b0 + i, last, b0 + (i + 1) % n) for i in range(n)]
    ob = _mesh('nugget', vs, fs)
    ob.location = loc
    ob.rotation_euler = (rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0, 6))
    return _finish(ob, mat, smooth=False, bevel=r * 0.10)


def heap(load, stuff=None):
    """Lumps in the box: level with the rim for a half load, a hill over it for a full one. The walls
    lean in on what lies below the rim, so the lower layers are narrower than the one on the rim."""
    import random
    rnd = random.Random(7)
    if stuff is None:
        def stuff(x, y, h, i):
            nugget(rnd.uniform(0.085, 0.120), (x, y, h), 'goldlite' if i % 4 == 0 else 'gold', seed=i)
    #          width depth height rows cols
    layers = [(0.60, 0.33, 0.52, 4, 6), (0.68, 0.38, 0.625, 4, 6)] if load < 0.75 else [
        (0.60, 0.33, 0.55, 4, 6), (0.70, 0.40, 0.67, 4, 6), (0.54, 0.31, 0.785, 3, 5), (0.34, 0.18, 0.89, 2, 3), (0.05, 0, 0.965, 1, 1)]
    i = 0
    for w, d, z, rows, cols in layers:
        for r in range(rows):
            for c in range(cols):
                x = (c / max(1, cols - 1) - 0.5) * w + rnd.uniform(-0.02, 0.02)
                y = (r / max(1, rows - 1) - 0.5) * d + rnd.uniform(-0.02, 0.02)
                e = 1 - (2 * x / w) ** 2 * 0.5 - (2 * y / max(d, 0.1)) ** 2 * 0.3
                stuff(x, y, z + 0.05 * e, i)
                i += 1


def sparkle(r, loc, mat='white'):
    """A four-pointed glint: a thing carved like the rest, not a lens flare."""
    star(r, mat, loc, h=0.03, k=0.24, back=0.02, n=4)


# ---------------------------------------------------------------- paper

def scroll_sheet(w, h, curl=0.075, y=0.0, mat='parch', back='parchdark', n=20, sides=('top', 'bottom')):
    """A sheet hanging in the x-z plane whose two ends are rolled up towards the viewer. w across,
    h between the rolls; each roll shows its spiral at the ends."""
    prof = []
    if 'bottom' in sides:
        for i in range(26, 0, -1):          # the bottom roll, from its heart outwards
            a = 2 * math.pi * 1.25 * i / 26
            r = curl * (1 - 0.45 * i / 26)
            prof.append((y - curl - 0.0 + r * math.cos(a), -h / 2 - r * math.sin(a)))
    for i in range(n + 1):
        t = i / n
        prof.append((y + 0.03 * math.sin(math.pi * t), -h / 2 + h * t))
    if 'top' in sides:
        for i in range(1, 27):
            a = 2 * math.pi * 1.25 * i / 26
            r = curl * (1 - 0.45 * i / 26)
            prof.append((y - curl + r * math.cos(a), h / 2 + r * math.sin(a)))
    m = len(prof)
    vs = [(-w / 2, a, b) for a, b in prof] + [(w / 2, a, b) for a, b in prof]
    fs = [(i, i + 1, m + i + 1, m + i) for i in range(m - 1)]
    ob = _mesh('sheet', vs, fs)
    s = ob.modifiers.new('thick', 'SOLIDIFY')
    s.thickness, s.offset = 0.018, 0
    return _finish(ob, mat, bevel=0.0)


def book(w=0.52, h=0.66, cover='red', page='paper'):
    """An open book lying back on its cover, its two pages arched up from the fold, facing the
    viewer: w is one page's width. The pages' face is at about y -0.09."""
    for s in (-1, 1):
        with at((0, 0.02, 0), (0, 0, s * -7)):
            cut([(0, -h / 2 - 0.045), (s * (w + 0.055), -h / 2 - 0.045), (s * (w + 0.055), h / 2 + 0.045), (0, h / 2 + 0.045)][::s],
                0.05, cover, bevel=0.014)
            for q in (-1, 1):
                x, z = s * (w + 0.02), q * (h / 2 + 0.012)
                cut([(x, z), (x - s * 0.12, z), (x, z - q * 0.12)][::-s * q], 0.062, 'gold', bevel=0.006)
    for s in (-1, 1):
        for k, m in ((0, 'parchdark'), (1, page)):
            n = 14
            top = [(s * w * i / n, -0.035 - 0.022 * k - 0.055 * math.sin(math.pi * min(1, i / n * 1.12)) ** 0.8) for i in range(n + 1)]
            vs = [(x * (1 - 0.02 * k), y, z) for z in (-h / 2 * (1 - 0.015 * k), h / 2 * (1 - 0.015 * k)) for x, y in top]
            vs += [(x * (1 - 0.02 * k), 0.0, z) for z in (-h / 2 * (1 - 0.015 * k), h / 2 * (1 - 0.015 * k)) for x, y in top]
            m1 = n + 1
            fs = []
            for i in range(n):
                fs += [(i, i + 1, m1 + i + 1, m1 + i), (i, 2 * m1 + i, 2 * m1 + i + 1, i + 1), (m1 + i, m1 + i + 1, 3 * m1 + i + 1, 3 * m1 + i)]
            fs.append((n, 2 * m1 + n, 3 * m1 + n, m1 + n))
            if s < 0:
                fs = [tuple(reversed(f)) for f in fs]
            _finish(_mesh('pages', vs, fs), m, bevel=0.0)


def podium(tops=('gold', 'silver', 'bronze'), w=0.34, d=0.34):
    """The winners' three steps, the first in the middle. Heights 0.52, 0.36, 0.25."""
    for x, h, m, k in ((0, 0.52, tops[0], 1), (-w, 0.36, tops[1], 2), (w, 0.25, tops[2], 3)):
        block((w * 0.985, d, h), 'plank' if x else 'oak', (x, 0, h / 2), bevel=0.012)
        block((w * 1.03, d + 0.05, 0.055), 'beech', (x, 0, h + 0.012), bevel=0.014)
        block((w * 1.04, 0.02, 0.060), m, (x, -d / 2 - 0.025, h + 0.010), bevel=0.008)   # flat metal on top would mirror the dark
        for i in range(k):                       # its place, counted in studs: no figures in a picture
            ball(0.030, m, (x + (i - (k - 1) / 2) * 0.085, -d / 2 - 0.004, h * 0.56))
    block((3 * w + 0.10, d + 0.10, 0.05), 'walnutx', (0, 0, 0.0), bevel=0.014)


def seal(r, loc, mat='red', dark='reddark', mark='star'):
    """A blob of sealing wax with something pressed into it."""
    from iconkit import disc
    with at(loc):
        P = []
        for i in range(36):
            a = 2 * math.pi * i / 36
            q = r * (1 + 0.075 * math.sin(5 * a + 0.6) + 0.045 * math.sin(3 * a))
            P.append((q * math.cos(a), q * math.sin(a)))
        cut(P, 0.06, mat, bevel=0.022)
        torus(r * 0.66, r * 0.09, mat, (0, -0.032, 0), seg=40, flat=0.8)
        disc(r * 0.60, 0.02, dark, (0, -0.026, 0))
        if mark == 'star':
            star(r * 0.46, mat, (0, -0.034, 0), h=0.03)


def slip(w, h, b, k=1.0):
    """A ticket's outline: a bite out of each short side. w and h are half sizes."""
    P = []
    for cx in (1, -1):
        P += [(cx * w * k, -cx * h * k)]
        for i in range(9):
            a = math.radians(-90 + 180 * i / 8)
            P.append((cx * (w * k - b * math.cos(a)), cx * b * math.sin(a)))
        P += [(cx * w * k, cx * h * k)]
    return P


def tick(s, loc, mat='greenp', w=0.19, d=0.10):
    """A tick mark about s across: two boards that meet in one corner."""
    a, b, c = (-0.42, 0.02), (-0.12, -0.30), (0.46, 0.36)
    with at(loc, s=s):
        n1 = (0.68 * w, 0.73 * w)
        cut([(a[0], a[1]), (b[0], b[1]), (c[0], c[1]), (c[0] - 0.75 * w, c[1] + 0.66 * w), (b[0], b[1] + 1.45 * w), (a[0] + n1[0], a[1] + n1[1])],
            d, mat, bevel=0.022)


def gear(r, teeth=8, depth=0.16, mat='gold', hub='golddark', hole='opening'):
    """A cog facing the viewer: blunt teeth, a dished web, a hub with its hole."""
    from iconkit import disc
    P = []
    for i in range(teeth):
        a0 = 2 * math.pi * i / teeth
        for da, q in ((-0.30, 0.80), (-0.19, 1.0), (0.19, 1.0), (0.30, 0.80)):
            a = a0 + da * 2 * math.pi / teeth
            P.append((r * q * math.cos(a), r * q * math.sin(a)))
    n = len(P)
    inner = [(r * 0.56 * math.cos(math.atan2(z, x)), r * 0.56 * math.sin(math.atan2(z, x))) for x, z in P]
    assert len(inner) == n
    hollow(P, inner, depth, mat, bevel=0.022)
    disc(r * 0.60, depth * 0.45, hub)
    torus(r * 0.60, r * 0.045, 'goldlite' if mat == 'gold' else mat, (0, -depth * 0.42, 0), seg=48)
    disc(r * 0.30, depth * 1.05, mat, edge=0.02)
    disc(r * 0.15, 0.02, hole, (0, -depth * 0.56, 0), edge=0.004)


def pawn(h, mat, loc=(0, 0, 0), head='beech'):
    """A peg man, turned in one piece: nobody in particular."""
    with at(loc, s=h):
        lathe([(0.24, 0), (0.25, 0.05), (0.20, 0.14), (0.155, 0.40), (0.17, 0.56), (0.10, 0.62), (0, 0.63)], mat, seg=32)
        ball(0.20, head, (0, 0, 0.78))


def cup(mat='gold', dark='golddark', foot='walnutw', mark=True):
    """A prize cup with two handles on a wooden foot. About 0.95 wide, 1.1 tall."""
    lathe([(0.0, 0.40), (0.10, 0.41), (0.22, 0.50), (0.31, 0.66), (0.345, 0.86), (0.36, 1.02), (0.385, 1.06), (0.35, 1.075), (0.32, 1.04), (0.29, 0.86), (0, 0.80)], mat, seg=56)
    lathe([(0.32, 1.0), (0, 1.0)], dark, seg=48)
    lathe([(0.155, 0.16), (0.155, 0.19), (0.065, 0.25), (0.050, 0.33), (0.085, 0.36), (0.055, 0.40), (0.09, 0.44)], mat, seg=40)
    lathe([(0.27, 0.0), (0.27, 0.06), (0.22, 0.09), (0.205, 0.17), (0, 0.17)], foot, seg=48)
    for s in (-1, 1):
        sweep([(s * 0.335, 0, 0.94), (s * 0.46, 0, 1.00), (s * 0.565, 0, 0.90), (s * 0.53, 0, 0.74), (s * 0.40, 0, 0.62), (s * 0.27, 0, 0.60)],
              [0.040, 0.044, 0.046, 0.044, 0.040, 0.034], mat, seg=16)
    if mark:
        with at((0, -0.335, 0.80), (12, 0, 0)):
            star(0.165, 'red', h=0.06)


def giftbox(w=0.72, h=0.46, lid=True, open_=False, box='red', dark='reddark', band='gold'):
    """A square present: a box, its lid, a gold ribbon over both."""
    block((w, w, h), box, (0, 0, h / 2), bevel=0.022)
    block((0.17, w + 0.03, h), band, (0, 0, h / 2), bevel=0.010)
    block((w + 0.03, 0.17, h), band, (0, 0, h / 2), bevel=0.010)
    if open_:
        block((w - 0.10, w - 0.10, 0.02), 'opening', (0, 0, h + 0.002), bevel=0)
    elif lid:
        block((w + 0.09, w + 0.09, 0.15), box, (0, 0, h + 0.05), bevel=0.022)
        block((0.18, w + 0.115, 0.155), band, (0, 0, h + 0.052), bevel=0.012)
        block((w + 0.115, 0.18, 0.155), band, (0, 0, h + 0.052), bevel=0.012)


def bow(s=1.0, loc=(0, 0, 0), mat='gold'):
    """A tied bow, two loops and two tails, standing on whatever is under it."""
    with at(loc, s=s):
        for k in (-1, 1):
            sweep([(0, 0, 0.04), (k * 0.13, -0.02, 0.17), (k * 0.29, -0.03, 0.22), (k * 0.34, -0.03, 0.12), (k * 0.24, -0.03, 0.03), (k * 0.10, -0.02, 0.02), (0, 0, 0.04)],
                  (0.026, 0.080), mat, normal=(0, 1, 0), shape=3, seg=20, steps=8)
            sweep([(0, -0.02, 0.05), (k * 0.10, -0.12, 0.035), (k * 0.20, -0.24, 0.025)], (0.020, 0.060), mat, normal=(0, 0, 1), shape=3, seg=16)
        ball(0.075, mat, (0, -0.03, 0.055), scale=(1.1, 0.9, 1.0))


def calendar(w=0.84, h=0.92, head='red', page='paper', rings=2):
    """A calendar's leaf: a board of paper, a coloured head, binding rings over the top edge."""
    cut(rrect(w, h, 0.06), 0.07, 'parchdark', (0.02, 0.05, -0.02), bevel=0.014)
    cut(rrect(w, h, 0.06), 0.07, page, bevel=0.016)
    cut(rrect(w + 0.012, h * 0.27, 0.05), 0.085, head, (0, 0, h / 2 - h * 0.13), bevel=0.018)
    for i in range(rings):
        x = (i / (rings - 1) - 0.5) * w * 0.54
        sweep([(x, 0.09, h / 2 - 0.02), (x, 0.05, h / 2 + 0.075), (x, -0.04, h / 2 + 0.075), (x, -0.085, h / 2 - 0.02), (x, -0.06, h / 2 - 0.08)], 0.032, 'gold', seg=14)


def helm_stamp(s, loc, mat='inkline', d=0.016):
    """A helmet stamped flat on paper: a dome, a brow, a nasal, two cheeks. s = its width."""
    with at(loc, s=(s, 1, s)):
        dome = [(-0.5, 0.06)] + [(0.5 * math.cos(math.pi - math.pi * i / 14), 0.06 + 0.50 * math.sin(math.pi * i / 14)) for i in range(15)]
        cut(dome, d, mat, bevel=0.0)
        cut([(-0.5, 0.0), (0.5, 0.0), (0.42, -0.50), (0.22, -0.56), (0.17, -0.10), (0.07, -0.10), (0.05, -0.36), (-0.05, -0.36), (-0.07, -0.10),
             (-0.17, -0.10), (-0.22, -0.56), (-0.42, -0.50)], d, mat, bevel=0.0)
        cut([(-0.06, 0.60), (0.06, 0.60), (0.05, 0.76), (-0.05, 0.76)], d, mat, bevel=0.0)


# ---------------------------------------------------------------- cards

def card_frame(w, h, rim, mat, edge=None, field='parch', r=0.04, depth=0.05, lip='inkline'):
    """An upright card that fills the film: a field, a frame of `rim` round it, a thin lip inside."""
    # the field lies a third of the frame's depth under its face: any deeper and the shadow eats the card
    block((w + 0.1, 0.03, h + 0.1), field, (0, 0.015 - depth * 0.2, 0), bevel=0.0)
    outer = rrect(w + 0.06, h + 0.06, r)
    inner = rrect(w - 2 * rim, h - 2 * rim, r)
    hollow(outer, inner, depth, mat, (0, 0, 0), bevel=0.012)
    if edge:
        i2 = rrect(w - 2 * rim - 0.012, h - 2 * rim - 0.012, r)
        hollow(rrect(w - 2 * rim + 0.010, h - 2 * rim + 0.010, r), i2, depth + 0.008, edge, bevel=0.004)


__all__ = [n for n in dir() if not n.startswith('_')]
