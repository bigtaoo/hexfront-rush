"""The castle skins: the board's castle in other stone, with other things growing on it.

usage: blender -b -P tools/art3d/skins.py -- <out dir> [skin ...]   (then python skinpost.py <out dir>)

A skin is `builds.model_castle()` itself - same walls, same towers, same place on its tile - painted
in other paints and dressed. Two things never change, because the board reads them: the ROOFS AND THE
MERLON CAPS WEAR THE TEAM'S COLOUR, and nothing sticks out of the default castle's own picture, so the
game swaps one texture for another and moves nothing (skinpost.py fails on a skin that does).
The badges of the shop are the same models in the icons' light (icon_skins.py).
"""
import math
import os
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from builds import model_castle                                              # noqa: E402
from form import sweep                                                       # noqa: E402
from iconkit import at, cut, leaf, puff, torus                               # noqa: E402
from prim import MATS, ball, block, lathe, paint, rod, srgb                  # noqa: E402

FY = -0.23                       # the keep's front face (builds.model_castle)
TURRETS = (-0.52, 0.52)          # where the two turrets stand, at y = -0.02

# what each skin paints over the castle's own paints: (colour, roughness, metal)
PAINTS = {
    'autumn': {'tan': ('#c98a58', .6, 0), 'cream': ('#efd2a0', .6, 0), 'grey': ('#8f5c3a', .7, 0)},
    'winter': {'tan': ('#c9c3b8', .6, 0), 'cream': ('#efe9dc', .6, 0), 'grey': ('#948b80', .7, 0)},
    'harvest': {'tan': ('#e6c06a', .7, 0), 'cream': ('#f6e6b8', .7, 0), 'grey': ('#a8702c', .7, 0)},
    'dragon': {'tan': ('#756860', .55, 0), 'cream': ('#a2917d', .55, 0), 'grey': ('#4a403b', .6, 0), 'yellow': ('#ff9a2e', .5, 0)},
    'ruins': {'tan': ('#a9a386', .8, 0), 'cream': ('#c6bf9f', .8, 0), 'grey': ('#6f6d55', .8, 0), 'yellow': ('#4a4130', .8, 0)},
    'royal': {'tan': ('#f4ecdc', .4, 0), 'cream': ('#f0b83c', .3, .5), 'grey': ('#c9b791', .5, 0), 'brown': ('#8a3d22', .5, 0)},
}
EXTRA = {
    'sk_red': ('#c9401f', .6, 0), 'sk_orange': ('#e8812a', .6, 0), 'sk_yellow': ('#f3b93a', .6, 0), 'sk_bark': ('#6a4226', .8, 0),
    'sk_snow': ('#fbf8f1', .6, 0), 'sk_ice': ('#e6efe9', .3, 0), 'sk_straw': ('#f0c659', .8, 0), 'sk_strawdark': ('#c98f34', .8, 0),
    'sk_pumpkin': ('#ee7d22', .45, 0), 'sk_stalk': ('#5f7a2e', .7, 0), 'sk_bone': ('#f1e4c4', .5, 0), 'sk_wing': ('#a8431f', .6, 0),
    'sk_leaf': ('#6d9a35', .7, 0), 'sk_moss': ('#83a043', .9, 0), 'sk_leafdark': ('#4b7428', .7, 0), 'sk_gold': ('#f5b936', .3, .5), 'sk_dark': ('#2a211b', .8, 0),
}


def dress(skin: str):
    """Paint over the castle's paints. Call it after the team's (or the icons') own are in MATS."""
    for k, (col, rough, metal) in {**EXTRA, **PAINTS[skin]}.items():
        MATS[k] = paint(f'{skin}_{k}', srgb(col), rough=rough, metal=metal)


# ---------------------------------------------------------------- what they are dressed with

def on_turret(s, a, z, r=0.215):
    """A place on a turret's wall: side s, azimuth a (degrees, 0 = the front), height z."""
    q = math.radians(a)
    return (0.52 * s + r * math.sin(q), -0.02 - r * math.cos(q), z)


def on_cone(cx, cy, z0, r, h, a, t, lift=0.0):
    """A place on a roof (builds._cone): azimuth a, t of the way up."""
    P = ((0, r), (0.06, r * .97), (0.36, r * .63), (0.70, r * .30), (1, 0))
    for (t0, r0), (t1, r1) in zip(P, P[1:]):
        if t <= t1:
            q = r0 + (r1 - r0) * (t - t0) / (t1 - t0) + lift
            break
    b = math.radians(a)
    return (cx + q * math.sin(b), cy - q * math.cos(b), z0 + h * t)


SPIRE = (0, 0.12, 1.398, 0.262, 0.58)
ROOFS = (SPIRE, (-0.52, -0.02, 1.186, 0.196, 0.42), (0.52, -0.02, 1.186, 0.196, 0.42))


def foliage(x, y, z, r, mats, n=9, seed=1, squash=0.85):
    """A crown of leaves: overlapping balls, the lit side in the lighter paint."""
    rnd = random.Random(seed)
    ball(r * 0.80, mats[-1], (x, y, z), scale=(1, 1, squash))
    for i in range(n):
        a, b = 2 * math.pi * i / n + rnd.uniform(-.3, .3), rnd.uniform(-0.5, 0.9)
        q = r * 0.58 * math.sqrt(1 - b * b * 0.8)
        ball(r * rnd.uniform(0.38, 0.52), mats[(0 if b > 0.25 else 1) if len(mats) > 1 else 0], (x + q * math.cos(a), y + q * math.sin(a), z + r * 0.62 * b * squash))


def crown(x, y, z, r, leaves, n=70, seed=1):
    """A tree's crown in leaves, for where balls would read as fruit: a dark heart, leaves all over it."""
    rnd = random.Random(seed)
    ball(r * 0.80, 'sk_bark', (x, y, z))
    for i in range(n):
        b = 1 - 2 * (i + 0.5) / n
        a, q = i * 2.39996, math.sqrt(1 - b * b)
        c, s = math.cos(a) * q, math.sin(a) * q
        if s > 0.35:                                                         # the far side is never seen
            continue
        with at((x + r * .86 * c, y + r * .86 * s, z + r * .86 * b), (-35 * b, 0, math.degrees(math.atan2(c, 0.4 - s)))):
            leaf(0, 0, rnd.uniform(-150, -30), r * rnd.uniform(.50, .66), r * 0.42, leaves[rnd.randrange(len(leaves))], d=0.02)


def creeper(P, r, stem, leaves, ln=0.10, seed=1, step=0.055):
    """A climbing plant along P (points just off the wall), leaves on both sides of its stem."""
    rnd = random.Random(seed)
    sweep(P, r, stem, seg=8, steps=5)
    for (x0, y0, z0), (x1, y1, z1) in zip(P, P[1:]):
        n = max(1, round(math.dist((x0, y0, z0), (x1, y1, z1)) / step))
        for i in range(n):
            t = i / n
            out = math.degrees(math.atan2(x0 + (x1 - x0) * t - (0.52 if x0 > 0.29 else -0.52 if x0 < -0.29 else x0), 0.21))
            with at((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 0.012, z0 + (z1 - z0) * t), (0, 0, out)):
                leaf(0, 0, rnd.uniform(-60, 240), ln * rnd.uniform(.8, 1.25), ln * 0.78, leaves[rnd.randrange(len(leaves))], d=0.022)


def drop(match):
    """Take pieces of the finished castle away again: every mesh match(name, x, y, z) is true for,
    x, y, z the middle of its box."""
    bpy.context.view_layer.update()
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH':
            m = sum((o.matrix_world @ Vector(c) for c in o.bound_box), Vector()) / 8
            if match(o.name.split('.')[0], *m):
                bpy.data.objects.remove(o, do_unlink=True)


# ---------------------------------------------------------------- the six

def autumn():
    L = ('sk_orange', 'sk_red', 'sk_yellow')
    # two trees behind the keep, in the gaps between the roofs
    crown(-0.30, 0.50, 1.10, 0.23, ('sk_yellow', 'sk_yellow', 'sk_orange'), seed=2)
    crown(0.31, 0.50, 1.13, 0.24, ('sk_red', 'sk_red', 'sk_orange'), seed=5)
    # a creeper up each turret, one over the gate
    creeper([on_turret(1, -30, .10), on_turret(1, -8, .32), on_turret(1, -26, .54), on_turret(1, 4, .76), on_turret(1, -12, .96)], 0.016, 'sk_bark', L, 0.125, seed=3, step=0.050)
    creeper([on_turret(-1, 34, .10), on_turret(-1, 14, .28), on_turret(-1, 30, .48), on_turret(-1, 10, .62)], 0.016, 'sk_bark', L, 0.125, seed=7, step=0.050)
    creeper([(-0.29, FY - .02, .70), (-0.14, FY - .035, .655), (0.0, FY - .05, .70), (0.14, FY - .035, .655), (0.29, FY - .02, .70)], 0.014, 'sk_bark', L, 0.115, seed=9, step=0.045)
    # leaves blown against the foot
    rnd = random.Random(4)
    for x, y, r in ((-0.27, -0.30, .085), (0.26, -0.31, .095), (-0.62, -0.25, .06)):
        ball(r, 'sk_orange', (x, y, 0.055), scale=(1.2, 0.7, 0.62))
        for i in range(7):
            with at((x + rnd.uniform(-1, 1) * r, y - r * 0.45, 0.05 + rnd.uniform(0, 1) * r * 0.7), (-35, 0, rnd.uniform(-30, 30))):
                leaf(0, 0, rnd.uniform(0, 180), 0.095, 0.075, L[rnd.randrange(3)], d=0.02)


def snowcap(cx, cy, z0, r, h, t0, seed=1):
    """Snow over the top of a roof, its hem running down in tongues; the team's paint shows below."""
    from form import _mesh
    from prim import _finish
    rnd = random.Random(seed)
    n, rows = 48, 9
    ph = rnd.uniform(0, 6)
    hem = [t0 + 0.075 * math.sin(5 * 2 * math.pi * i / n + ph) + 0.035 * math.sin(3 * 2 * math.pi * i / n) for i in range(n)]
    vs = []
    for k in range(rows + 1):
        u = k / rows
        for i in range(n):
            t = hem[i] + (0.985 - hem[i]) * u
            lift = 0.030 * min(1, u * 5) * (1 - 0.35 * u) if k else -0.012
            vs.append(on_cone(cx, cy, z0, r, h, 360 * i / n, t, lift))
    vs.append((cx, cy, z0 + h * 1.045))
    top = len(vs) - 1
    fs = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(rows) for i in range(n)]
    fs += [(rows * n + i, rows * n + (i + 1) % n, top) for i in range(n)]
    _finish(_mesh('snow', vs, fs), 'sk_snow')


def winter():
    for k, R in enumerate(ROOFS):
        snowcap(*R, 0.50, seed=k + 1)
    # snow lying on what faces up: the step, the coping, the turrets' rims, the gate's arch
    for x0, x1, y, z, s in ((-0.44, 0.44, FY - .005, .765, 3), (-0.33, -0.20, -0.295, .105, 5), (0.20, 0.33, -0.295, .105, 6)):
        n = max(2, round((x1 - x0) / 0.10))
        rnd = random.Random(s)
        for i in range(n + 1):
            ball(rnd.uniform(.045, .062), 'sk_snow', (x0 + (x1 - x0) * i / n, y, z), scale=(1.35, 0.8, 0.62))
    for s in (-1, 1):
        for i in range(11):
            a = -100 + 20 * i
            x, y, z = on_turret(s, a, 1.075, 0.232)
            ball(0.044, 'sk_snow', (x, y, z), scale=(1.1, 1.1, 0.60))
            if i % 2:
                x, y, z = on_turret(s, a, 1.045, 0.236)
                lathe([(0.020, 0), (0.012, -0.05), (0, -0.115 - 0.03 * (i % 4 == 1))][::-1], 'sk_ice', (x, y, z), seg=10)
    sweep([(0.215 * math.cos(math.radians(a)), FY - 0.03, 0.41 + 0.205 * math.sin(math.radians(a))) for a in range(20, 161, 20)], (0.032, 0.05), 'sk_snow', normal=(0, 1, 0), seg=14, steps=4)
    for x in (-0.34, -0.17, 0.17, 0.34):
        lathe([(0, -0.10), (0.012, -0.05), (0.020, 0)], 'sk_ice', (x, FY - .035, .72), seg=10)
    # drifts at the foot
    for x, y, r in ((-0.555, -0.215, .085), (0.60, -0.205, .095), (-0.28, -0.295, .075), (0.29, -0.295, .078)):
        ball(r, 'sk_snow', (x, y, 0.035), scale=(1.5, 0.75, 0.62))


def pumpkin(x, y, z, r):
    n = 8
    for i in range(n):
        a = 2 * math.pi * i / n + 0.2
        ball(r * 0.62, 'sk_pumpkin', (x + r * 0.46 * math.cos(a), y + r * 0.46 * math.sin(a), z + r * 0.72), scale=(1, 1, 1.18))
    sweep([(x, y, z + r * 1.25), (x + r * 0.10, y, z + r * 1.62), (x + r * 0.36, y, z + r * 1.82)], (r * 0.15, r * 0.15), 'sk_stalk', seg=10, steps=4)


def sheaf(x, y, z, h, turn=0, seed=1):
    """A sheaf of corn on its feet: stalks tied at the waist, the ears hanging outward."""
    rnd = random.Random(seed)
    with at((x, y, z), (0, 0, turn), h):
        lathe([(0.24, 0), (0.17, 0.24), (0.105, 0.44), (0.16, 0.60), (0.21, 0.72), (0, 0.76)], 'sk_straw', seg=11)
        torus(0.120, 0.035, 'sk_red', (0, 0, 0.44), axis='z', seg=24)
        for i in range(15):
            a, q = 2 * math.pi * i / 15 + rnd.uniform(-.15, .15), 0.17 if i % 3 else 0.06
            c, s = math.cos(a), math.sin(a)
            sweep([(q * c * .8, q * s * .8, 0.62), (q * c * 1.25, q * s * 1.25, 0.84), (q * c * 1.9, q * s * 1.9, 0.98)], [(0.030,) * 2, (0.052,) * 2, (0.012,) * 2], 'sk_straw' if i % 2 else 'sk_strawdark', seg=8, steps=4)


def harvest():
    # straw skirts under the three roofs: the thatch shows, the team's paint stays on top of it
    for (x, y, z, r, h), n in zip(ROOFS, (26, 20, 20)):
        lathe([(r * 1.10, -0.035), (r * 1.16, 0.0), (r * 0.98, 0.075), (0, 0.075)], 'sk_strawdark', (x, y, z), seg=36)
        for i in range(n):
            a = 360 * i / n
            q = math.radians(a)
            c, s = math.sin(q), -math.cos(q)
            sweep([(x + r * .93 * c, y + r * .93 * s, z + .085), (x + r * 1.17 * c, y + r * 1.17 * s, z + 0.0), (x + r * 1.22 * c, y + r * 1.22 * s, z - .052 - .014 * (i % 2))], [(0.020, 0.036), (0.022, 0.040), (0.012, 0.028)], 'sk_straw', normal=(c, s, 1), shape=4, seg=8, steps=3)
    sheaf(-0.275, -0.30, 0.06, 0.44, seed=2)
    sheaf(0.300, -0.29, 0.06, 0.40, 25, seed=5)
    pumpkin(-0.52, -0.265, 0.045, 0.085)
    pumpkin(0.205, -0.345, 0.03, 0.070)
    pumpkin(0.56, -0.265, 0.045, 0.095)
    # a garland of ears and leaves over the gate, a wreath on the keystone
    P = [(-0.36, FY - .03, .705), (-0.18, FY - .05, .625), (0.0, FY - .06, .705), (0.18, FY - .05, .625), (0.36, FY - .03, .705)]
    creeper(P, 0.024, 'sk_strawdark', ('sk_straw', 'sk_orange', 'sk_leaf'), 0.105, seed=6, step=0.045)
    for s in (-1, 1):
        ball(0.040, 'sk_pumpkin', (s * 0.36, FY - .05, .715))


def dragon():
    # horns on the turrets and the tower, curving up and in
    for x, y, z, r, k in ((-0.52, -0.02, 1.10, .23, 1.0), (0.52, -0.02, 1.10, .23, 1.0)):
        for a in (-62, 62):
            q = math.radians(a)
            c, s = math.sin(q), -math.cos(q)
            sweep([(x + r * .84 * c, y + r * .9 * s, z - .02), (x + r * 1.05 * c, y + r * 1.20 * s, z + .10), (x + r * 1.01 * c, y + r * 1.2 * s, z + .24), (x + r * .74 * c, y + r * .9 * s, z + .36)],
                  [(0.050,) * 2, (0.044,) * 2, (0.030,) * 2, (0.006,) * 2], 'sk_bone', seg=12, steps=6)
    # wings folded up behind the tower
    for s in (-1, 1):
        P = [(0.10, 0.86), (0.18, 1.34), (0.36, 1.74), (0.50, 1.80), (0.47, 1.52), (0.565, 1.44), (0.46, 1.20), (0.50, 1.06), (0.30, 0.86)]
        cut([(s * x, z) for x, z in (P if s < 0 else P[::-1])], 0.05, 'sk_wing', (0, 0.44, 0), bevel=0.012)
        for tip in ((0.50, 1.80), (0.565, 1.44), (0.50, 1.06)):
            sweep([(s * 0.16, 0.40, 0.98), (s * (0.16 + tip[0]) / 2, 0.395, (0.98 + tip[1]) / 2 + .05), (s * tip[0], 0.40, tip[1])], [(0.030,) * 2, (0.026,) * 2, (0.010,) * 2], 'sk_bone', seg=10, steps=5)
    # the gate is a maw: teeth from the arch, two eyes and two nostrils over it, brows of bone
    for i in range(5):
        a = math.radians(150 - 30 * i)
        x, z = 0.150 * math.cos(a), 0.41 + 0.150 * math.sin(a)
        lathe([(0, -0.115), (0.036, 0.0), (0, 0.01)], 'sk_bone', (x, FY - .055, z), seg=12)
    for s in (-1, 1):
        ball(0.050, 'yellow', (s * 0.135, FY - .035, .655), scale=(1.25, .6, .85))
        ball(0.022, 'sk_dark', (s * 0.128, FY - .068, .652), scale=(.55, .6, 1.35))
        sweep([(s * 0.045, FY - .055, .660), (s * 0.13, FY - .070, .722), (s * 0.235, FY - .045, .755), (s * 0.290, FY - .02, .830)], [(0.024,) * 2, (0.036,) * 2, (0.030,) * 2, (0.006,) * 2], 'sk_bone', seg=12, steps=5)
        for k in range(3):                                               # claws over the foot
            lathe([(0.032, 0), (0.026, 0.045), (0, 0.13)], 'sk_bone', (s * (0.24 + 0.075 * k), -0.29 - .012 * k, 0.05), seg=10)
    # a ridge of spines down the front of the spire
    for i in range(4):
        x, y, z = on_cone(*SPIRE, 0, 0.12 + 0.19 * i, 0.0)
        with at((x, y, z), (32, 0, 0)):
            lathe([(0.040 - .005 * i, -.02), (0.026 - .003 * i, .05), (0, 0.13 - .015 * i)], 'sk_bone', seg=10)


def ruins():
    # the right turret has lost its roof and half its height
    drop(lambda n, x, y, z: abs(x - 0.52) < 0.02 and (z > 0.62 or n == 'turret'))
    drop(lambda n, x, y, z: abs(x - 0.52) < 0.30 and z > 1.0 and n in ('merlon', 'cap'))
    lathe([(0.265, 0), (0.265, 0.045), (0.225, 0.075), (0.215, 0.09), (0.207, 0.70), (0.150, 0.70), (0.150, 0.52), (0, 0.52)], 'tan', loc=(0.52, -0.02, 0.028), name='turret')
    rnd = random.Random(8)
    for i in range(10):
        a = 36 * i
        h = (0.05, 0.10, 0.17, 0.30, 0.34, 0.26, 0.20, 0.11, 0.05, 0.03)[i]
        x, y, z = on_turret(1, a, 0.72 + h / 2, 0.180)
        block((0.120, 0.070, h + .04), 'tan', (x, y, z), rot=(0, 0, math.radians(a)), bevel=0.014, name='stub')
    # a young tree has moved in
    sweep([(0.52, -0.02, 0.56), (0.50, -0.03, 0.82), (0.54, -0.02, 1.02)], [(0.034,) * 2, (0.028,) * 2, (0.018,) * 2], 'sk_bark', seg=10, steps=4)
    foliage(0.53, -0.02, 1.15, 0.185, ('sk_leaf', 'sk_leafdark', 'sk_leafdark'), seed=3)
    # fallen stones, moss on the ledges, a crack, a creeper up the good turret
    for x, y, r in ((0.30, -0.31, .060), (0.40, -0.33, .045), (0.68, -0.24, .050), (-0.30, -0.31, .050)):
        with at((x, y, 0.045 + r * .5), (rnd.uniform(-30, 30), rnd.uniform(-30, 30), rnd.uniform(0, 90))):
            block((r * 1.7, r * 1.4, r * 1.3), 'tan', (0, 0, 0), bevel=0.016)
    for x0, x1, y, z, s in ((-0.42, -0.16, FY - .005, .762, 3), (0.12, 0.34, FY - .005, .762, 5), (-0.34, -0.20, -0.295, .10, 6), (-0.22, 0.02, -0.145, 1.268, 9)):
        n, q = max(2, round((x1 - x0) / 0.07)), random.Random(s)
        for i in range(n + 1):
            ball(q.uniform(.034, .052), 'sk_moss', (x0 + (x1 - x0) * i / n, y, z - q.uniform(0, .018)), scale=(1.25, .75, .75))
    creeper([on_turret(-1, 30, .10), on_turret(-1, 6, .34), on_turret(-1, 26, .60), on_turret(-1, -4, .86), on_turret(-1, 16, 1.06)], 0.016, 'sk_bark', ('sk_leaf', 'sk_leafdark', 'sk_moss'), 0.125, seed=5, step=0.048)
    creeper([(0.27, FY - .02, .10), (0.24, FY - .03, .34), (0.30, FY - .02, .56), (0.21, FY - .02, .74)], 0.014, 'sk_bark', ('sk_leaf', 'sk_leafdark'), 0.105, seed=6, step=0.050)
    cut([(-0.02, 0.16), (0.022, 0.16), (0.006, 0.05), (0.040, 0.0), (0.004, -0.15), (0.0, -0.02), (-0.030, 0.04)], 0.012, 'sk_dark', (-0.11, -0.120, 1.10), bevel=0.0)


def royal():
    # gilded ribs on the three roofs, and a crown round the foot of the spire
    for x, y, z, r, h in ROOFS:
        for i in range(8):
            a = 45 * i + 12
            sweep([on_cone(x, y, z, r, h, a, t, 0.004) for t in (0.0, 0.06, 0.36, 0.70, 0.97)], [(0.013, 0.014)] * 5, 'sk_gold', seg=8, steps=3)
        torus(r * 1.03, 0.026, 'sk_gold', (x, y, z + 0.012), axis='z', seg=48)
    # a crowned ball in place of the plain one
    x, y, z = 0, 0.12, 1.93
    lathe([(0.055, 0), (0.085, 0.015), (0.080, 0.045), (0, 0.045)], 'sk_gold', (x, y, z), seg=28)
    for i in range(6):
        a = 60 * i
        with at((x + .075 * math.sin(math.radians(a)), y - .075 * math.cos(math.radians(a)), z + .03), (0, 0, a)):
            cut([(-0.034, 0), (0.034, 0), (0.0, 0.10)], 0.018, 'sk_gold', bevel=0.004)
    # long banners of the side on the turrets, a gold sun on each
    for s in (-1, 1):
        with at((0.52 * s, -0.02, 0), (0, 0, -8 * s)):
            cut([(-0.095, 0.56), (0.095, 0.56), (0.095, 0.20), (0, 0.12), (-0.095, 0.20)], 0.022, 'team', (0, -0.242, 0), bevel=0.005)
            rod(0.016, 0.24, 'sk_gold', (0, -0.246, 0.565), rot=(0, math.pi / 2, 0), seg=12)
            rod(0.058, 0.022, 'sk_gold', (0, -0.262, 0.37), rot=(math.pi / 2, 0, 0), seg=24)
            for k in range(8):
                with at((0, -0.258, 0.37), (0, 45 * k, 0)):
                    cut([(-0.020, 0.050), (0.020, 0.050), (0, 0.092)], 0.014, 'sk_gold', bevel=0.002)
    # a gilded arch with a red stone, gilded planks
    sweep([(0.190 * math.cos(math.radians(a)), FY - 0.045, 0.41 + 0.190 * math.sin(math.radians(a))) for a in range(0, 181, 20)], (0.020, 0.026), 'sk_gold', normal=(0, 1, 0), seg=12, steps=4)
    for s in (-1, 1):
        rod(0.030, 0.33, 'sk_gold', (s * 0.190, FY - .045, 0.245), seg=16)
        ball(0.046, 'sk_gold', (s * 0.30, -0.305, 0.115))
        rod(0.030, 0.06, 'sk_gold', (s * 0.30, -0.305, 0.06), seg=14)
    ball(0.050, 'team', (0, FY - .060, .615), scale=(1, .6, 1.1))


SKINS = {'autumn': autumn, 'winter': winter, 'harvest': harvest, 'dragon': dragon, 'ruins': ruins, 'royal': royal}


def castle_skin(skin: str) -> float:
    dress(skin)
    span = model_castle()
    SKINS[skin]()
    return span


def main():
    import toys
    from geopass import render_pass
    argv = sys.argv[sys.argv.index('--') + 1:]
    out = Path(argv[0]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    elev = toys.ELEVS['base']
    toys.assemble('base', 'red', None, 0)
    fit = toys.extent(elev)                      # the default castle's film, for every one of them
    for skin in ['base'] + (argv[1:] or list(SKINS)):
        for team in os.environ.get('HF_TEAMS', 'blue,red').split(','):
            if skin != 'base':
                toys.MODELS[skin] = lambda s=skin: castle_skin(s)
                toys.YAW[skin] = toys.YAW['base']
            span = toys.assemble(skin, team, None, 0)
            toys.scene(span, elev, fit)
            bpy.context.scene.render.filepath = str(out / f'{skin}_{team}.png')
            bpy.ops.render.render(write_still=True)
            render_pass(out / 'passes' / f'{skin}_{team}.png')
            print('rendered', skin, team, flush=True)


if __name__ == '__main__':
    main()
