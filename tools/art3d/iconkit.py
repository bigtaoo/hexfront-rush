"""What the interface icons are carved from: their paints, their light, and the shapes they share.

The icons (icons.py) are the same turned and painted toys as the board's pieces, built on the same
primitives (prim.py, form.py), but nobody looks at them on a green board: they lie on parchment and
on walnut, at 40 px, beside the painted icons of the first six releases. So they have their own
paints (deeper, glossier) and their own light (a warm room instead of a sky: STYLE.md allows an
interface picture no blue). Model space as everywhere: +z up, the front faces -y, about one unit
across. A flat thing is cut in the x-z plane with `cut()` and faces the viewer.
"""
import math
from contextlib import contextmanager

import bpy
from mathutils import Euler, Vector

import prim
from form import _mesh, slab, sweep
from prim import MATS, _finish, ball, lathe, paint, rod, srgb

SUN = Vector((-0.457, -0.585, 0.669))      # where the key comes from: the upper left, in front

# name: (colour, roughness, metal, coat)
PAINTS = {
    'gold': ('#f6b838', 0.30, 0.42, 0.3), 'golddark': ('#b97a1c', 0.36, 0.55, 0.2),
    'goldlite': ('#ffd765', 0.26, 0.40, 0.3),
    'silver': ('#cfd0cd', 0.28, 0.62, 0.3), 'edge': ('#f1efe8', 0.30, 0.25, 0.3), 'steel': ('#9b9c9a', 0.30, 0.62, 0.2),
    'iron': ('#6d6a66', 0.38, 0.50, 0.2),
    'bronze': ('#c07a3e', 0.32, 0.50, 0.3), 'bronzedark': ('#8a4f26', 0.38, 0.45, 0.2),
    'copper': ('#d08048', 0.30, 0.55, 0.3),
    'platinum': ('#c9e2cf', 0.24, 0.45, 0.4), 'platinumdark': ('#7fa88f', 0.30, 0.45, 0.3),
    'red': ('#cc2b1d', 0.34, 0.0, 0.5), 'reddark': ('#8f1a14', 0.40, 0.0, 0.4),
    'ruby': ('#d81f2a', 0.12, 0.0, 1.0),
    'greenp': ('#3f9a45', 0.36, 0.0, 0.5), 'greendark': ('#27682f', 0.42, 0.0, 0.4),
    'leaf': ('#5fa83c', 0.42, 0.0, 0.3), 'leafdark': ('#3d7a2c', 0.46, 0.0, 0.2),
    'violet': ('#7d43b5', 0.32, 0.0, 0.5), 'violetdark': ('#4f2780', 0.38, 0.0, 0.4),
    'cream': ('#f3e2b8', 0.50, 0.0, 0.2), 'parch': ('#efd9a4', 0.62, 0.0, 0.05),
    'parchdark': ('#d3b173', 0.62, 0.0, 0.05), 'paper': ('#f8efd8', 0.60, 0.0, 0.05),
    'inkline': ('#7a4a26', 0.70, 0.0, 0.0), 'walnut': ('#5b371f', 0.42, 0.0, 0.3),
    'white': ('#f7f2e6', 0.42, 0.0, 0.3), 'orange': ('#e67a22', 0.40, 0.0, 0.3),
    'ember': ('#ffb03a', 0.50, 0.0, 0.0), 'coal': ('#3a2b22', 0.60, 0.0, 0.1),
    'dirt': ('#a5713f', 0.80, 0.0, 0.0), 'grassp': ('#7fa83e', 0.70, 0.0, 0.0),
    'grassdark': ('#5d8a36', 0.70, 0.0, 0.0), 'sand': ('#dcb872', 0.75, 0.0, 0.0),
    'stonep': ('#bfa57c', 0.62, 0.0, 0.05), 'stonedark': ('#857a68', 0.66, 0.0, 0.05),
    'stonelite': ('#e0c597', 0.60, 0.0, 0.05), 'leatherp': ('#8b5630', 0.48, 0.0, 0.2),
    'leatherdark': ('#5f3a20', 0.52, 0.0, 0.1), 'burlap': ('#c99f62', 0.80, 0.0, 0.0),
    'tile': ('#a82a10', 0.62, 0.0, 0.05), 'tile2': ('#971d09', 0.62, 0.0, 0.05), 'reddark2': ('#7c1406', 0.62, 0.0, 0.05), 'stonelite2': ('#efdcb4', 0.60, 0.0, 0.05),
    'plaster': ('#ecd6a6', 0.62, 0.0, 0.05), 'lamp': ('#ffd05a', 0.40, 0.0, 0.2),
    'hairp': ('#6b3517', 0.55, 0.0, 0.1), 'cheek': ('#ee9a68', 0.55, 0.0, 0.1),
    'rock1': ('#a99a86', 0.64, 0.0, 0.05), 'rock2': ('#8d7f6e', 0.66, 0.0, 0.05),
    'skinp': ('#efbd8e', 0.46, 0.0, 0.2), 'opening': ('#241811', 0.90, 0.0, 0.0),
}
# (light, dark, the axis the grain runs along)
WOODS = {'oak': ('#d59a5c', '#b47540', 2), 'oakx': ('#d59a5c', '#b47540', 0),
         'plank': ('#b06f3c', '#8a512a', 2), 'plankx': ('#b06f3c', '#8a512a', 0),
         'planky': ('#b06f3c', '#8a512a', 1),
         'beech': ('#e6bd84', '#cf9c5f', 2), 'beechx': ('#e6bd84', '#cf9c5f', 0),
         'walnutw': ('#7a4a2a', '#5a3420', 2), 'walnutx': ('#7a4a2a', '#5a3420', 0)}


def grain(name, light, dark, axis):
    """Bare or stained wood with its streaks along one axis, under a thin satin lacquer."""
    m = prim.wood(name, light, dark)
    stretch = [26.0, 26.0, 26.0]
    stretch[axis] = 1.6
    for nd in m.node_tree.nodes:
        if nd.type == 'MAPPING':
            nd.inputs['Scale'].default_value = stretch
        elif nd.type == 'TEX_NOISE':
            nd.inputs['Scale'].default_value = 5
            nd.inputs['Detail'].default_value = 3
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.46
    b.inputs['Coat Weight'].default_value = 0.25
    return m


def shade_mat(name, col, glow=0.0):
    """A facet of a stone: one flat colour, polished, that carries some light of its own."""
    m = paint(name, srgb(col), rough=0.22, coat=0.5)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = srgb(col)
    b.inputs['Emission Strength'].default_value = glow
    for ln in list(b.inputs['Normal'].links):
        m.node_tree.links.remove(ln)
    return m


GEMS = {'gem': ('#04552b', '#0a7a3c', '#17a04e', '#3cc46c', '#9af0ac'),
        'amethyst': ('#3a1470', '#56249a', '#7a3cc4', '#a672e4', '#dcc0fb'),
        'rubyg': ('#6d0b12', '#97131b', '#c81e24', '#e54a44', '#ffb3a4')}


def paints(team='#8a5a34'):
    """Fill MATS with the board's own paints and then the icons'. `team` is what the pieces wear
    where a side's colour would be: an interface picture belongs to nobody."""
    prim.mats('red')
    for k, (col, rough, metal, coat) in PAINTS.items():
        MATS[k] = paint('i_' + k, srgb(col), rough=rough, coat=coat, metal=metal)
    for k, (a, b, ax) in WOODS.items():
        MATS[k] = grain('i_' + k, a, b, ax)
    for k, cols in GEMS.items():
        for i, c in enumerate(cols):
            MATS[f'{k}{i}'] = shade_mat(f'{k}{i}', c, 0.22)
    MATS['team'] = paint('i_team', srgb(team), rough=0.42, coat=0.3)
    # the board's own metals and bare wood, in the room's light
    MATS['nugget'] = MATS['gold']
    MATS['wood'], MATS['darkwood'] = MATS['oak'], MATS['plank']


# ---------------------------------------------------------------- putting parts together

@contextmanager
def at(loc=(0, 0, 0), rot=(0, 0, 0), s=1.0):
    """Everything built inside is moved, turned (degrees) and scaled as one piece. Nests."""
    had = set(bpy.data.objects)
    yield
    e = bpy.data.objects.new('at', None)
    bpy.context.collection.objects.link(e)
    for o in [o for o in bpy.data.objects if o not in had and o is not e]:
        if o.parent is None:
            o.parent = e
    e.location = loc
    e.rotation_euler = Euler([math.radians(a) for a in rot])
    e.scale = (s, s, s) if isinstance(s, (int, float)) else s
    bpy.context.view_layer.update()


def cut(outline, depth, mat, loc=(0, 0, 0), bevel=0.02, steps=0, taper=1.0, name='cut'):
    """A flat shape sawn out of a board: [(x, z), ...], facing the viewer, `depth` thick about loc."""
    return slab(outline, depth, mat, loc, (1, 0, 0), (0, 0, 1), steps=steps, bevel=bevel,
                taper=taper, name=name)


def line(pts, r, mat='inkline', y=0.0, closed=False, seg=8, steps=8):
    """A drawn line on a flat front: [(x, z), ...] at depth y."""
    return sweep([(x, y, z) for x, z in pts], r, mat, closed=closed, seg=seg, steps=steps)


def stroke(pts, w, d, mat, y=0.0, steps=1, closed=False):
    """A band laid along a line on a flat front: w wide, d thick, its edges rounded."""
    return sweep([(x, y, z) for x, z in pts], (d / 2, w / 2), mat, normal=(0, 1, 0), shape=5, seg=20,
                 steps=steps, closed=closed)


def ngon(n, r, phase=90.0, sx=1.0, sz=1.0):
    return [(r * sx * math.cos(math.radians(phase + 360 * i / n)),
             r * sz * math.sin(math.radians(phase + 360 * i / n))) for i in range(n)]


def star_pts(r, k=0.46, n=5, phase=90.0):
    out = []
    for i in range(2 * n):
        a = math.radians(phase + 180 * i / n)
        q = r if i % 2 == 0 else r * k
        out.append((q * math.cos(a), q * math.sin(a)))
    return out


def rrect(w, h, r, n=6):
    """A rectangle with round corners, about the origin."""
    out = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90),
                       (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            out.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return out


def hollow(outer, inner, depth, mat, loc=(0, 0, 0), bevel=0.02, name='hollow'):
    """A flat ring between two outlines with the same number of points."""
    n = len(outer)
    x0, y0, z0 = loc
    vs, fs = [], []
    for y in (-depth / 2, depth / 2):
        for ring in (outer, inner):
            vs += [(x0 + x, y0 + y, z0 + z) for x, z in ring]
    fo, fi, bo, bi = 0, n, 2 * n, 3 * n
    for i in range(n):
        j = (i + 1) % n
        fs += [(fo + i, fo + j, fi + j, fi + i), (bo + j, bo + i, bi + i, bi + j),
               (fo + j, fo + i, bo + i, bo + j), (fi + i, fi + j, bi + j, bi + i)]
    ob = _mesh(name, vs, fs)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.select_set(False)
    return _finish(ob, mat, bevel=bevel)


def torus(R, r, mat, loc=(0, 0, 0), seg=64, flat=1.0, axis='y', name='torus'):
    """A ring that faces the viewer (axis y) or lies down (axis z). `flat` squashes its section."""
    pts = [(R * math.cos(2 * math.pi * i / seg), R * math.sin(2 * math.pi * i / seg)) for i in range(seg)]
    p3 = [(x, 0, z) if axis == 'y' else (x, z, 0) for x, z in pts]
    ob = sweep(p3, (r * flat, r), mat, normal=(0, 1, 0) if axis == 'y' else (0, 0, 1), closed=True,
               steps=1, seg=16, name=name)
    ob.location = loc
    return ob


def disc(r, h, mat, loc=(0, 0, 0), dome=0.0, edge=0.02, seg=64):
    """A round plate that faces the viewer, `h` thick, its face domed by `dome`."""
    prof = [(r - edge, 0), (r, edge), (r, h - edge), (r - edge, h)]
    if dome:
        prof += [((r - edge) * math.cos(t), h + dome * math.sin(t))
                 for t in [math.pi / 2 * i / 8 for i in range(1, 9)]]
        prof[-1] = (0.0, h + dome)
    ob = lathe(prof, mat, seg=seg, name='disc')
    ob.rotation_euler = (math.pi / 2, 0, 0)
    ob.location = (loc[0], loc[1] + h / 2, loc[2])
    return ob


# ---------------------------------------------------------------- the shapes many icons share

def _faceted(vs, fs, family, lo=0.24, hi=1.10):
    """A cut stone: every facet painted by how it faces the light, the way a hand would."""
    ob = _mesh('stone', vs, fs)
    _finish(ob, f'{family}0', smooth=False)
    ob.data.materials.clear()
    for i in range(5):
        ob.data.materials.append(MATS[f'{family}{i}'])
    c = sum((v.co for v in ob.data.vertices), Vector()) / len(ob.data.vertices)
    for k, p in enumerate(ob.data.polygons):
        n = p.normal if p.normal.dot(p.center - c) > 0 else -p.normal
        u = 0.5 + 0.5 * n.dot(SUN) + (0.10 if k % 2 else -0.10)
        p.material_index = max(0, min(4, int((u - lo) / (hi - lo) * 5)))
    return ob


def gem(r=0.5, family='gem', loc=(0, 0, 0), n=8, crown=0.36, table=0.60, deep=0.98, phase=None):
    """A brilliant: a flat table, a ring of crown facets, and a deep point under the girdle."""
    ph = math.pi / n if phase is None else phase
    A = [2 * math.pi * i / n + ph for i in range(n)]
    H = math.pi / n
    vs = [(table * r * math.cos(a), table * r * math.sin(a), crown * r) for a in A]
    vs += [(r * math.cos(a + H), r * math.sin(a + H), 0.02 * r) for a in A]
    vs += [(r * math.cos(a + H), r * math.sin(a + H), -0.06 * r) for a in A]
    vs += [(0, 0, -deep * r)]
    fs = [tuple(range(n))]
    for i in range(n):
        j = (i + 1) % n
        fs += [(i, n + i, j), (j, n + i, n + j), (n + i, 2 * n + i, 2 * n + j, n + j),
               (2 * n + i, 3 * n, 2 * n + j)]
    ob = _faceted([(x + loc[0], y + loc[1], z + loc[2]) for x, y, z in vs], fs, family)
    return ob


def jewel(rx, rz, family='rubyg', loc=(0, 0, 0), h=0.05, n=8, rim='gold', w=0.022):
    """A flat-cut stone in its setting, facing the viewer: what sits on a crown, a shield, a lid."""
    vs, fs = [], []
    for q, y in ((1.0, 0.0), (0.58, -h)):
        vs += [(loc[0] + rx * q * math.cos(2 * math.pi * (i + 0.5) / n), loc[1] + y,
                loc[2] + rz * q * math.sin(2 * math.pi * (i + 0.5) / n)) for i in range(n)]
    for i in range(n):
        j = (i + 1) % n
        fs.append((i, j, n + j, n + i))
    fs.append(tuple(range(n, 2 * n)))
    fs.append(tuple(range(n - 1, -1, -1)))
    _faceted(vs, fs, family)
    if rim:
        sweep([(loc[0] + rx * math.cos(a), loc[1], loc[2] + rz * math.sin(a))
               for a in [2 * math.pi * i / 24 for i in range(24)]], w, rim, closed=True, steps=2, seg=10)


def star(r, mat='gold', loc=(0, 0, 0), h=0.16, k=0.47, back=0.06, n=5):
    """A carved star: ridges to the tips, valleys between, on a bevelled board."""
    P = star_pts(r, k, n)
    vs = [(loc[0], loc[1] - h, loc[2])] + [(loc[0] + x, loc[1], loc[2] + z) for x, z in P]
    m = len(P)
    fs = [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)]
    vs += [(loc[0] + x, loc[1] + back, loc[2] + z) for x, z in P]
    fs += [(1 + (i + 1) % m, 1 + i, 1 + m + i, 1 + m + (i + 1) % m) for i in range(m)]
    fs.append(tuple(range(1 + m, 1 + 2 * m)))
    ob = _mesh('star', vs, fs)
    return _finish(ob, mat, smooth=False, bevel=0.022 * r / 0.5)


def crown(r=0.42, h=0.52, mat='gold', stones='rubyg', points=5, flare=1.15, lining='reddark'):
    """The common currency's crown: a flared band cut into five points, a ball on each, a stone
    under every point of the front."""
    n = points * 16
    band = 0.42

    def rim(u):
        t = abs(((u * points) % 1.0) - 0.5) * 2          # 1 at a tip, 0 in a valley
        return band + (1 - band) * t ** 1.35 if t > 0 else band
    rows = 7
    vs, fs = [], []
    phase = -math.pi / 2
    for side in (0, 1):
        for i in range(n):
            u = i / n
            a = phase + 2 * math.pi * u
            top = rim(u)
            for j in range(rows):
                z = top * j / (rows - 1)
                q = r * (1 + (flare - 1) * (z ** 1.3)) - side * 0.055 * (r / 0.42)
                vs.append((q * math.cos(a), q * math.sin(a), z * h))
    N = n * rows
    for i in range(n):
        i1 = (i + 1) % n
        for j in range(rows - 1):
            a, b, c, d = i * rows + j, i1 * rows + j, i1 * rows + j + 1, i * rows + j + 1
            fs += [(a, b, c, d), (N + d, N + c, N + b, N + a)]
        fs += [(i * rows + rows - 1, i1 * rows + rows - 1, N + i1 * rows + rows - 1, N + i * rows + rows - 1),
               (i1 * rows, i * rows, N + i * rows, N + i1 * rows)]
    ob = _mesh('crown', vs, fs)
    _finish(ob, mat, bevel=0.0)
    k = r / 0.42
    for z, q in ((0.03, 1.02), (0.20, 1.03)):
        torus(r * q, 0.026 * k, 'goldlite' if mat == 'gold' else mat, (0, 0, z * h), axis='z', seg=48)
    for i in range(points):
        a = phase + 2 * math.pi * (i / points)
        q = r * flare
        ball(0.062 * k, 'goldlite' if mat == 'gold' else mat,
             (q * math.cos(a), q * math.sin(a), h * 1.05))
    if lining:
        lathe([(r * 0.90, 0.02), (r * 0.93, h * 0.34), (r * 0.6, h * 0.42), (0, h * 0.44)], lining, seg=40)
    if stones:
        for i in range(points):
            a = phase + 2 * math.pi * (i / points)
            q = r * 1.045
            with at((q * math.cos(a), q * math.sin(a), h * 0.47), (0, 0, math.degrees(a) + 90)):
                with at(rot=(-9, 0, 0)):
                    jewel(0.084 * k, 0.112 * k, stones, h=0.040 * k, w=0.018 * k, rim='goldlite')
            b = a + math.pi / points
            ball(0.034 * k, stones + '2', (r * 1.05 * math.cos(b), r * 1.05 * math.sin(b), h * 0.31))
    return ob


def leaf(x, z, ang, ln, w, mat, y=0.0, d=0.05):
    """One carved leaf from (x, z), pointing along `ang` degrees, with a rib down the middle."""
    P = [(0, 0), (0.30 * ln, w * 0.50), (0.62 * ln, w * 0.40), (ln, 0), (0.62 * ln, -w * 0.40), (0.30 * ln, -w * 0.50)]
    vs = [(0.0, 0.0, 0.0), (ln * 0.45, -d, 0.0), (ln, 0.0, 0.0)]
    c = [(s, t) for s, t in P]
    vs = [(s, 0.0, t) for s, t in c] + [(ln * 0.06, -d * 0.7, 0), (ln * 0.5, -d, 0), (ln * 0.93, -d * 0.3, 0)]
    vs += [(s, d * 0.5, t) for s, t in c]
    fs = [(0, 6, 1), (1, 6, 7), (1, 7, 2), (2, 7, 8), (2, 8, 3), (3, 8, 4), (4, 8, 7), (4, 7, 5), (5, 7, 6), (5, 6, 0)]
    fs += [(9 + i, 9 + (i + 1) % 6, (i + 1) % 6, i) for i in range(6)] + [tuple(range(14, 8, -1))]
    with at((x, y, z), (0, -ang, 0)):
        ob = _mesh('leaf', vs, fs)
        _finish(ob, mat, smooth=False, bevel=0.006)
    return ob


def laurel(R, a0, a1, n, ln, w, mats=('leaf', 'leafdark'), y=0.0, both=True, stem='leafdark', loc=(0, 0)):
    """Two branches curving up round something: angles in degrees from straight down (0) up the
    right side; the left one mirrors it."""
    for s in ((1, -1) if both else (1,)):
        pts = []
        for i in range(n):
            a = math.radians(a0 + (a1 - a0) * i / (n - 1))
            x, z = s * R * math.sin(a), -R * math.cos(a)
            pts.append((loc[0] + x, y + 0.02, loc[1] + z))
            tang = math.degrees(a) if s > 0 else 180 - math.degrees(a)
            for k, off in enumerate((38, -38)):
                leaf(loc[0] + x, loc[1] + z, tang + off * (1 if s > 0 else -1), ln, w,
                     mats[(i + k) % 2], y=y - 0.01 * k)
        sweep(pts, 0.016, stem, seg=8, steps=5)
        a = math.radians(a1)
        leaf(loc[0] + s * R * math.sin(a), loc[1] - R * math.cos(a), (a1 + 6) if s > 0 else 180 - a1 - 6, ln, w, mats[0], y=y)


def cloth(outline_fn, w, h, mat, loc=(0, 0, 0), wave=0.05, waves=1.4, nx=24, nz=10, thick=0.03):
    """A hanging or flying cloth: x 0..1 from the pole, z 0..1 down it. outline_fn(u) gives how far
    down (0..1, 0..1) the top and the bottom edge run at u."""
    vs, fs = [], []
    for i in range(nx + 1):
        u = i / nx
        t0, t1 = outline_fn(u)
        for j in range(nz + 1):
            v = t0 + (t1 - t0) * j / nz
            vs.append((loc[0] + u * w, loc[1] + wave * math.sin(u * waves * 2 * math.pi) * (0.3 + 0.7 * u),
                       loc[2] - v * h + 0.25 * wave * math.sin(u * waves * 2 * math.pi + 0.8)))
    for i in range(nx):
        for j in range(nz):
            a = i * (nz + 1) + j
            fs.append((a, a + 1, a + nz + 2, a + nz + 1))
    ob = _mesh('cloth', vs, fs)
    s = ob.modifiers.new('thick', 'SOLIDIFY')
    s.thickness = thick
    s.offset = 0
    return _finish(ob, mat, bevel=0.006)


def pennon(x, z, w, h, mat='red', pole=0.9, tail=0.32, y=0.0, r=0.026, cap='gold', flip=1, wave=0.05):
    """A swallow-tailed flag on its pole; (x, z) is the pole's top."""
    rod(r, pole, 'beech', (x, y, z - pole / 2), seg=16)
    ball(r * 2.0, cap, (x, y, z + r * 0.8))
    P = [(0, 0), (w * 0.5, -h * 0.06), (w, 0.0), (w * (1 - tail), -h * 0.5), (w, -h), (w * 0.5, -h * 1.05), (0, -h)]

    def edge(u):
        return (0.0, 1.0)
    if tail:
        # two halves, each cut slantwise to the swallow tail
        n = 14
        vs, fs = [], []
        for i in range(n + 1):
            for j in range(9):
                v = j / 8
                reach = w * (1 - tail * (1 - abs(v - 0.5) * 2))
                q = i / n
                ph = q * 1.25 * 2 * math.pi
                vs.append((x + flip * q * reach, y + wave * math.sin(ph) * (0.35 + 0.65 * q),
                           z - r * 1.6 - v * h + 0.35 * wave * math.sin(ph + 0.6)))
        for i in range(n):
            for j in range(8):
                a = i * 9 + j
                fs.append((a, a + 1, a + 10, a + 9))
        ob = _mesh('pennon', vs, fs)
        s = ob.modifiers.new('thick', 'SOLIDIFY')
        s.thickness, s.offset = 0.035, 0
        _finish(ob, mat, bevel=0.006)
    else:
        with at((x, y, z - r * 1.6), s=(flip, 1, 1)):
            cloth(edge, w, h, mat, wave=wave)


def coin(r, h=0.09, mat='gold', loc=(0, 0, 0), mark='crownlet', face='golddark', rot=None):
    """A thick coin facing the viewer, a raised rim and a mark struck on it."""
    with at(loc, rot or (0, 0, 0)):
        disc(r, h, mat, edge=h * 0.25)
        torus(r * 0.86, r * 0.07, 'goldlite' if mat == 'gold' else mat, (0, -h / 2, 0), flat=0.6)
        if mark == 'crownlet':
            w = r * 0.46
            cut([(-w, -w * 0.62), (w, -w * 0.62), (w * 1.15, w * 0.62), (w * 0.52, -w * 0.02), (0, w * 0.86),
                 (-w * 0.52, -w * 0.02), (-w * 1.15, w * 0.62)], 0.05, 'goldlite', (0, -h / 2 - 0.01, 0), bevel=0.012)
        elif mark == 'star':
            star(r * 0.56, 'goldlite', (0, -h / 2, 0), h=0.06)
        elif mark == 'plus':
            for a, b in ((r * 0.52, r * 0.17), (r * 0.17, r * 0.52)):
                cut([(-a, -b), (a, -b), (a, b), (-a, b)], 0.07, 'goldlite', (0, -h / 2 - 0.01, 0), bevel=0.012)


def round_off(pts, n=6):
    """A turner's profile through the given points, smooth (Catmull-Rom); for lathe()."""
    P = [pts[0], *pts, pts[-1]]
    out = []
    for k in range(1, len(P) - 2):
        a, b, c, d = P[k - 1:k + 3]
        for i in range(n):
            t = i / n
            out.append(tuple(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t
                                    + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    out = [(max(0.0, x), z) for x, z in out]
    return out + [tuple(pts[-1])]


def lying(r, h, loc, mat='gold', tilt=(0, 0)):
    """A coin on its back, for heaps and stacks."""
    with at(loc, (tilt[0], tilt[1], 0)):
        lathe([(r - h * 0.2, 0), (r, h * 0.2), (r, h * 0.8), (r - h * 0.2, h), (r * 0.84, h), (r * 0.80, h * 0.86), (0, h * 0.86)],
              mat, seg=40)


def puff(outline, h, mat, loc=(0, 0, 0), back=0.5, c=None, rings=9, soft=2.0, name='puff'):
    """A shape with a belly: the outline [(x, z), ...] swelling towards the viewer by h, and by
    h * back behind. It must be star-shaped about its middle `c`."""
    n = len(outline)
    cx, cz = c or (sum(x for x, _ in outline) / n, sum(z for _, z in outline) / n)
    vs, fs = [], []
    levels = [(1 - i / rings, -1) for i in range(rings)] + [(1 - i / rings, 1) for i in range(1, rings)]
    order = [lv for lv in levels if lv[1] < 0][::-1] + [lv for lv in levels if lv[1] > 0]
    for q, sg in order:
        d = (1 - q ** soft) ** (1 / soft) * (h if sg < 0 else -h * back)
        vs += [(loc[0] + cx + (x - cx) * q, loc[1] - d, loc[2] + cz + (z - cz) * q) for x, z in outline]
    vs += [(loc[0] + cx, loc[1] - h, loc[2] + cz), (loc[0] + cx, loc[1] + h * back, loc[2] + cz)]
    m = len(order)
    for k in range(m - 1):
        for i in range(n):
            j = (i + 1) % n
            fs.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    for i in range(n):
        j = (i + 1) % n
        fs += [(len(vs) - 2, j, i), (len(vs) - 1, (m - 1) * n + i, (m - 1) * n + j)]
    return _finish(_mesh(name, vs, fs), mat, bevel=0.0)


# ---------------------------------------------------------------- the register

ICONS = {}


def icon(name, use='tile', **view):
    """Register a picture. `use` is its size class (ICON_SIZE in iconList.ts). The view:
    elev  how far the camera looks down (degrees); turn  the whole piece turned about z; roll  the
    picture turned in its own plane; like  the name whose framing it borrows, so a set keeps one
    scale; frame  (width, x, z) of the film in model units instead of a fit; pad  the free share
    round the piece; outline  False for a picture that fills its frame."""
    def keep(fn):
        ICONS[name] = {'fn': fn, 'use': use, 'elev': 16, 'turn': 0, 'roll': 0, 'like': None,
                       'frame': None, 'outline': use not in ('card', 'banner'), **view}
        return fn
    return keep
