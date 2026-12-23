"""Icons: what a castle can wear - six skins and four flags.

The skins are the board's own castles (skins.py) under the icons' light, their roofs in the green
that belongs to neither side. The flags share one pole, one cloth and one cut; the emblem fills it,
and the cloth has a colour of its own, because at 28 px the colour is read first.
"""
import skins
from icon_elite import flag_board
from iconkit import MATS, at, cut, icon, line, paint, puff, srgb, torus
from iconprops import loop
from iconstage import tone
from prim import ball, lathe, rod

CASTLE = {'elev': 20, 'frame': (2.38, 0.0, 0.985), 'turn': -16}
FLAG = {'elev': 6, 'frame': (1.66, 0.045, 0.045)}


def castle(skin):
    MATS['team'] = paint('neutral', srgb('#3f9a45'), rough=0.42, coat=0.3)
    skins.castle_skin(skin)


@icon('rw_skin_0', 'badge', **CASTLE)
def autumn():
    castle('autumn')


@icon('rw_skin_1', 'badge', **CASTLE)
def winter():
    castle('winter')


@icon('rw_skin_2', 'badge', **CASTLE)
def harvest():
    castle('harvest')


@icon('rw_skin_3', 'badge', **CASTLE)
def dragon():
    castle('dragon')


@icon('rw_skin_4', 'badge', **CASTLE)
def ruins():
    castle('ruins')


@icon('rw_skin_5', 'badge', **CASTLE)
def royal():
    castle('royal')


# ---------------------------------------------------------------- the flags

def flag(cloth, hem):
    """The pole and its cloth; what stands on it belongs at y = -0.10, its middle at (0.10, 0.10)."""
    x0 = -0.52
    rod(0.050, 1.26, 'beech', (x0, 0, 0.0), seg=24)
    lathe([(0, 0), (0.05, 0.0), (0.095, 0.05), (0.095, 0.09), (0.05, 0.14), (0, 0.20)], 'gold', (x0, 0, 0.60), seg=28)
    ball(0.070, 'gold', (x0, 0, -0.64))
    flag_board(1.20, 0.92, x0 + 0.03, 0.56, cloth, amp=0.035, bite=0.20)
    for z in (0.50, -0.30):
        torus(0.058, 0.028, hem, (x0, 0, z), axis='z', seg=24)


@icon('rw_skin_6', 'badge', **FLAG)
def oak():
    flag(tone('#f0dcae', 0.7), 'gold')
    with at((0.06, -0.10, 0.08), (0, 24, 0)):
        # one oak leaf: four lobes a side and a stalk
        half = [(0.0, 0.40), (0.085, 0.36), (0.095, 0.27), (0.20, 0.245), (0.205, 0.13), (0.135, 0.09), (0.255, 0.035), (0.245, -0.085), (0.145, -0.10), (0.205, -0.17), (0.165, -0.265), (0.05, -0.27), (0.0, -0.30)]
        P = half + [(-x, z) for x, z in half[-2:0:-1]]
        puff(loop(P, 3), 0.07, tone('#4f8a2c', 0.55), c=(0, 0.04))
        line([(0, -0.44), (0, -0.25), (0, 0.10), (0, 0.31)], 0.022, tone('#e4d08a', 0.6), y=-0.075)
        for s in (-1, 1):
            for z in (-0.13, 0.03, 0.17):
                line([(0, z - 0.04), (s * 0.13, z + 0.055)], 0.014, tone('#e4d08a', 0.6), y=-0.068)


@icon('rw_skin_7', 'badge', **FLAG)
def wolf():
    flag('tile', 'gold')
    with at((0.08, -0.10, 0.07)):
        # a wolf's face, head on: two ears, a ruff, a muzzle
        F, K, W = tone('#8d857b', 0.6), tone('#2b211b', 0.6), tone('#efe6d3', 0.6)
        cut([(0.0, -0.40), (-0.12, -0.30), (-0.25, -0.24), (-0.27, -0.10), (-0.39, -0.05), (-0.33, 0.12), (-0.33, 0.42), (-0.13, 0.27), (0.0, 0.245), (0.13, 0.27), (0.33, 0.42), (0.33, 0.12), (0.39, -0.05), (0.27, -0.10), (0.25, -0.24), (0.12, -0.30)], 0.08, F, bevel=0.025)
        for s in (-1, 1):
            P = [(-0.285, 0.33), (-0.285, 0.19), (-0.18, 0.245)]
            Q = [(-0.31, -0.06), (-0.10, 0.0), (-0.055, -0.20), (-0.13, -0.265), (-0.23, -0.20)]
            for O, m in ((P, K), (Q, W)):
                cut([(x, z) for x, z in O] if s < 0 else [(-x, z) for x, z in O[::-1]], 0.03, m, (0, -0.045, 0), bevel=0.008)
            cut([(s * x, z) for x, z in ([(-0.205, 0.10), (-0.075, 0.025), (-0.17, 0.02)] if s < 0 else [(-0.205, 0.10), (-0.17, 0.02), (-0.075, 0.025)])], 0.03, 'gold', (0, -0.055, 0), bevel=0.005)
        puff(loop([(-0.085, 0.04), (0.085, 0.04), (0.10, -0.20), (0.05, -0.32), (-0.05, -0.32), (-0.10, -0.20)], 3), 0.10, F, (0, -0.03, 0))
        ball(0.062, K, (0, -0.12, -0.245), scale=(1.15, 0.7, 0.8))


@icon('rw_skin_8', 'badge', **FLAG)
def sun():
    flag(tone('#c9581a', 0.6), 'gold')
    with at((0.08, -0.10, 0.09)):
        for k in range(12):
            with at((0, 0, 0), (0, 30 * k, 0)):
                w, r = (0.062, 0.385) if k % 2 == 0 else (0.048, 0.315)
                cut([(-w, 0.18), (0, r), (w, 0.18)][::-1], 0.055, 'goldlite', bevel=0.010)
        ball(0.205, 'gold', (0, 0, 0), scale=(1, 0.42, 1))


@icon('rw_skin_9', 'badge', **FLAG)
def royal_flag():
    flag(tone('#6a2d62', 0.6), 'gold')
    with at((0.08, -0.10, 0.09)):
        cut([(-0.29, -0.23), (0.29, -0.23), (0.36, 0.22), (0.17, 0.02), (0.0, 0.33), (-0.17, 0.02), (-0.36, 0.22)], 0.07, 'gold', bevel=0.016)
        cut([(-0.30, -0.245), (0.30, -0.245), (0.315, -0.125), (-0.315, -0.125)], 0.11, 'goldlite', bevel=0.016)
        for x, z in ((-0.36, 0.25), (0, 0.36), (0.36, 0.25)):
            ball(0.060, 'goldlite', (x, -0.01, z))
        for x in (-0.17, 0.0, 0.17):
            ball(0.045, 'tile', (x, -0.062, -0.185), scale=(1.1, 0.6, 1))
