"""Icons: the commander's gear - the crystal it is forged with, the smithy's entry, the six pieces.

One suit: bright steel, gold edges, green cloth, brown leather. The slot's quality is the frame the
interface draws round it, so nothing here is violet or red enough to be taken for a rank.
"""
import math

from form import sweep
from iconkit import MATS, at, cut, gem, icon, jewel, line, puff, shade_mat, star, stroke, torus
from iconparts import helmet, sword
from iconprops import crystal, loop
from prim import ball, block, lathe, rod

GEAR = {'elev': 10}
AMBER = ('#7a2c05', '#b84a08', '#e8760f', '#ffa22c', '#ffd277')


def amber():
    """The forge crystal's five facet paints, dark to light."""
    for i, c in enumerate(AMBER):
        MATS[f'amber{i}'] = shade_mat(f'amber{i}', c, 0.30)


@icon('rw_forge', elev=12)
def rw_forge():
    amber()
    # a lump of ore with the crystals still in it: squat and spread, where the shard is one tall stone
    for x, y, z, r, h, tilt, seed, n in ((0.02, 0.02, 0.08, 0.235, 0.78, 4, 3, 6), (-0.24, -0.04, 0.06, 0.175, 0.54, -30, 6, 5), (0.27, -0.02, 0.07, 0.180, 0.58, 32, 8, 5), (0.10, -0.20, 0.05, 0.125, 0.34, 14, 11, 5)):
        with at((x, y, z), (0, tilt, seed * 20)):
            crystal(r, h, 'amber', n=n, seed=seed, foot=0.85)
    lathe([(0, 0), (0.40, 0.0), (0.46, 0.06), (0.40, 0.17), (0.24, 0.23), (0, 0.24)], 'stonedark', seg=9)
    for x, z, r in ((-0.50, 0.70, 0.075), (0.56, 0.74, 0.085), (-0.30, 0.90, 0.055)):
        with at((x, -0.10, z)):
            star(r, 'goldlite', h=0.02, k=0.30, n=4, back=0.02)


@icon('in_gear', 'nav', elev=16)
def in_gear():
    # the anvil: a foot, a waist, a body with a horn to the left and a square heel to the right
    block((0.72, 0.44, 0.12), 'oak', (0.02, 0, 0.06), bevel=0.02)
    block((0.56, 0.36, 0.11), 'steel', (0.02, 0, 0.175), bevel=0.03)
    lathe([(0.24, 0), (0.17, 0.08), (0.17, 0.16), (0.25, 0.24)], 'steel', (0.02, 0, 0.21), scale=(1.0, 0.72, 1), seg=4 * 8)
    block((0.64, 0.34, 0.20), 'silver', (0.10, 0, 0.53), bevel=0.03)
    with at((-0.20, 0, 0.555), (0, -90, 0)):
        lathe([(0, 0), (0.150, 0), (0.128, 0.14), (0.075, 0.28), (0, 0.36)], 'silver', scale=(0.85, 1.05, 1), seg=36)
    # the hammer lies across it, its head on the face
    with at((0.06, -0.10, 0.80), (0, -58, 0)):
        rod(0.045, 0.92, 'oak', (0, 0, 0.30), seg=20)
        torus(0.050, 0.024, 'gold', (0, 0, 0.72), axis='z', seg=22)
        block((0.46, 0.25, 0.25), 'steel', (0, 0, -0.03), bevel=0.035)
        for s in (-1, 1):
            block((0.06, 0.29, 0.29), 'edge', (s * 0.235, 0, -0.03), bevel=0.022)
        block((0.10, 0.27, 0.27), 'gold', (0, 0, -0.03), bevel=0.015)


@icon('rw_gear_0', **GEAR, turn=22)
def rw_gear_0():
    helmet(crest='greenp', bowl='silver', band='gold')


@icon('rw_gear_1', **GEAR)
def rw_gear_1():
    # a breastplate: broad shoulders, a waist, a skirt of three plates
    P = [(-0.20, 0.45), (-0.36, 0.44), (-0.44, 0.33), (-0.36, 0.14), (-0.39, -0.04), (-0.31, -0.28), (0, -0.33), (0.31, -0.28), (0.39, -0.04), (0.36, 0.14), (0.44, 0.33), (0.36, 0.44), (0.20, 0.45), (0.13, 0.34), (0, 0.30), (-0.13, 0.34)]
    puff(P, 0.26, 'silver', back=0.3, c=(0, 0.02), soft=2.6)
    line([(-0.21, 0.455), (-0.13, 0.345), (0, 0.305), (0.13, 0.345), (0.21, 0.455)], 0.034, 'gold', y=-0.055, steps=6)
    cut([(0, 0.22), (0.045, 0.10), (0, -0.24), (-0.045, 0.10)], 0.05, 'edge', (0, -0.255, 0), bevel=0.02)
    for s in (-1, 1):                                                       # the shoulder caps
        with at((s * 0.46, -0.02, 0.33), (0, s * 24, 0)):
            ball(0.19, 'silver', (0, 0, 0), scale=(1.0, 0.95, 0.80))
            torus(0.180, 0.030, 'gold', (0, 0, -0.055), axis='z', seg=36)
    line([(-0.32, -0.27), (-0.16, -0.315), (0, -0.33), (0.16, -0.315), (0.32, -0.27)], 0.040, 'gold', y=-0.12, steps=5)
    for x, a in ((-0.245, 10), (0.245, -10), (0, 0)):
        with at((x, -0.10 - (0.05 if x == 0 else 0), -0.42), (0, a, 0)):
            cut([(-0.135, 0.13), (0.135, 0.13), (0.125, -0.12), (0, -0.19), (-0.125, -0.12)], 0.07, 'greenp', bevel=0.014)
            stroke([(-0.105, 0.10), (-0.098, -0.10), (0, -0.155), (0.098, -0.10), (0.105, 0.10)], 0.026, 0.02, 'gold', y=-0.038, steps=1)


@icon('rw_gear_2', **GEAR)
def rw_gear_2():
    # one gauntlet, back of the hand to the viewer, the fingers up
    with at((0, 0, 0), (0, 10, 0)):
        lathe([(0.255, -0.52), (0.275, -0.50), (0.215, -0.24), (0.175, -0.12), (0.17, -0.06), (0, -0.05)], 'silver', scale=(1, 0.78, 1), seg=48)
        with at((0, 0, -0.50), s=(1, 0.78, 1)):
            torus(0.268, 0.038, 'gold', (0, 0, 0), axis='z', seg=48)
        with at((0, 0, -0.10), s=(1, 0.80, 1)):
            torus(0.182, 0.040, 'gold', (0, 0, 0), axis='z', seg=40)
        puff(loop([(-0.17, -0.06), (0.17, -0.06), (0.235, 0.14), (0.225, 0.27), (0.0, 0.31), (-0.225, 0.27), (-0.225, 0.10)], 3), 0.15, 'silver', c=(0, 0.12), back=0.9)
        for i, (x, ln, a) in enumerate(((-0.168, 0.235, -7), (-0.056, 0.285, -2), (0.056, 0.275, 3), (0.166, 0.215, 8))):
            with at((x, -0.02, 0.27), (0, a, 0)):
                rod(0.056, ln, 'leatherp', (0, 0.01, ln / 2), seg=18)
                ball(0.056, 'leatherp', (0, 0.01, ln))
                block((0.112, 0.10, ln * 0.40), 'silver', (0, -0.025, ln * 0.22), bevel=0.026)
                block((0.104, 0.10, ln * 0.34), 'edge', (0, -0.030, ln * 0.70), bevel=0.026)
        with at((-0.215, -0.03, 0.02), (0, -46, 0)):                             # the thumb
            rod(0.064, 0.22, 'leatherp', (0, 0, 0.11), seg=18)
            ball(0.064, 'leatherp', (0, 0, 0.22))
            block((0.13, 0.12, 0.13), 'silver', (0, -0.02, 0.08), bevel=0.030)
        jewel(0.080, 0.080, 'gem', (0, -0.155, 0.12), h=0.045, w=0.022, rim='gold')


@icon('rw_gear_3', **GEAR)
def rw_gear_3():
    def boot():
        # seen from the side: shaft, heel, toe
        P = [(-0.15, 0.50), (0.17, 0.50), (0.135, 0.12), (0.20, -0.06), (0.42, -0.16), (0.485, -0.27), (0.47, -0.36), (-0.17, -0.36), (-0.185, -0.16), (-0.13, 0.10)]
        cut(loop(P, 4), 0.27, 'leatherp', bevel=0.085)
        cut([(-0.19, -0.34), (0.49, -0.34), (0.48, -0.425), (0.07, -0.425), (0.05, -0.40), (0.0, -0.40), (-0.01, -0.46), (-0.19, -0.46)], 0.27, 'walnut', bevel=0.012)
        cut([(0.255, -0.09), (0.42, -0.155), (0.49, -0.27), (0.475, -0.345), (0.27, -0.345), (0.24, -0.22)], 0.31, 'silver', bevel=0.075)      # steel toe
        cut(loop([(-0.10, 0.40), (0.13, 0.40), (0.105, 0.12), (0.03, 0.04), (-0.075, 0.12)], 3), 0.06, 'silver', (0, -0.135, 0), bevel=0.02)     # the greave
        block((0.41, 0.33, 0.12), 'greenp', (0.01, 0, 0.49), bevel=0.045)
        block((0.43, 0.345, 0.040), 'gold', (0.01, 0, 0.425), bevel=0.014)
        block((0.36, 0.32, 0.055), 'walnutw', (0.03, 0, -0.03), rot=(0, 0.28, 0), bevel=0.016)
        block((0.09, 0.05, 0.10), 'gold', (0.045, -0.165, -0.03), rot=(0, 0.28, 0), bevel=0.014)
    with at((0.12, 0.34, 0.09), (0, 0, -16)):
        boot()
    with at((-0.10, -0.06, -0.04), (0, 0, -16)):
        boot()


@icon('rw_gear_4', **GEAR)
def rw_gear_4():
    with at((0, 0, 0), (0, 42, 0)):
        with at((0, 0, -0.26), s=1.06):
            sword(0.72, 0.19, 0.22, 0.44)
        jewel(0.066, 0.066, 'gem', (0, -0.050, -0.255), h=0.04, w=0.018, rim='goldlite')


@icon('rw_gear_5', elev=20)
def rw_gear_5():
    with at((0, 0, 0), (0, -10, 0)):
        n = 64
        sweep([(0.36 * math.cos(2 * math.pi * i / n), 0, 0.36 * math.sin(2 * math.pi * i / n)) for i in range(n)], (0.075, 0.115), 'gold', normal=(0, 1, 0), closed=True, steps=1, seg=24)
        for y in (-0.095, 0.095):
            torus(0.368, 0.022, 'goldlite', (0, y, 0), seg=64)
        with at((0, 0, 0.42)):
            lathe([(0.10, -0.03), (0.17, 0.05), (0.255, 0.10), (0.255, 0.14), (0.20, 0.15), (0, 0.13)], 'gold', seg=40)
            gem(0.235, 'gem', (0, 0, 0.17), n=8, crown=0.55, table=0.52, deep=0.5)
            for k in range(4):
                a = math.radians(45 + 90 * k)
                ball(0.048, 'goldlite', (0.238 * math.cos(a), 0.238 * math.sin(a), 0.185))
