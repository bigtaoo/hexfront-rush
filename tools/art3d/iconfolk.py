"""People for the interface's pictures: a turned head with a painted face, a hood or a hat, and a
small body under it. Larger faces than the board's (body.py), which are made for 40 px."""
import math

from form import sweep
from iconkit import at, disc
from prim import ball, block, lathe


def portrait(cloth='greenp', dark='greendark', hair='hairp'):
    """Head and shoulders of a hooded guard. The head's middle is the origin, its radius 0.30."""
    head(hair)
    cowl(cloth, dark)
    # shoulders under a short cape, its hem trimmed
    P = [(0.0, -0.80), (0.560, -0.80), (0.572, -0.765), (0.548, -0.66), (0.470, -0.52), (0.345, -0.405), (0.22, -0.32), (0, -0.30)]
    lathe(P, cloth, (0, 0.10, 0), scale=(1, 0.62, 1), seg=80)
    lathe([(0.568, -0.815), (0.592, -0.79), (0.592, -0.735), (0.566, -0.71)], 'golddark', (0, 0.10, 0), scale=(1, 0.62, 1), seg=80)
    for s in (-1, 1):                                         # the cape's opening, folding away from the clasp
        sweep([(s * 0.030, -0.170, -0.41), (s * 0.075, -0.250, -0.55), (s * 0.120, -0.275, -0.76)], [0.026, 0.032, 0.030], dark, seg=14)
    with at((0, -0.205, -0.405), (-20, 0, 0)):
        disc(0.088, 0.05, 'gold', dome=0.015)
        ball(0.042, 'red', (0, -0.040, 0), scale=(1, 0.6, 1))


def head(hair='hairp', fringe=True, beard=None):
    f = lambda x, z, out=0.0: -0.27 * math.sqrt(max(0.0, 1 - (x / 0.30) ** 2 - (z / 0.315) ** 2)) - out
    ball(0.30, 'skinp', (0, 0, 0), scale=(1, 0.90, 1.05))
    for s in (-1, 1):
        ball(0.066, 'white', (s * 0.112, f(0.112, 0.030, -0.022), 0.030), scale=(0.92, 0.55, 1.12))
        ball(0.041, 'inkline', (s * 0.104, f(0.104, 0.024, 0.006), 0.024), scale=(0.95, 0.55, 1.18))
        ball(0.013, 'white', (s * 0.104 - 0.016, f(0.104, 0.05, 0.032), 0.048))
        ball(0.056, 'cheek', (s * 0.180, f(0.180, -0.080, -0.030), -0.080), scale=(1, 0.62, 0.75))
        sweep([(s * x, f(x, z, 0.004), z) for x, z in ((0.050, 0.118), (0.115, 0.146), (0.178, 0.112))], [0.014, 0.022, 0.012], hair, seg=12)
    ball(0.046, 'cheek', (0, f(0, -0.040, 0.012), -0.040), scale=(1.05, 1, 0.9))
    sweep([(x, f(x, z, 0.002), z) for x, z in ((-0.085, -0.122), (-0.04, -0.152), (0.02, -0.158), (0.090, -0.118))], [0.008, 0.013, 0.014, 0.008], 'inkline', seg=12)
    # a fringe under the hood
    for x, z, r, k in ((-0.16, 0.215, 0.10, 24), (-0.04, 0.250, 0.115, 8), (0.09, 0.240, 0.11, -14), (0.18, 0.190, 0.085, -34)) if fringe else ():
        with at((x, f(x, z, -0.030), z), (0, k, 0)):
            ball(r, hair, (0, 0, 0), scale=(1.05, 0.55, 0.62))
    if beard:
        for x, z, r in ((-0.18, -0.17, 0.10), (-0.09, -0.25, 0.12), (0.02, -0.28, 0.13), (0.12, -0.24, 0.12), (0.19, -0.16, 0.09)):
            ball(r, beard, (x, f(min(x, 0.2), max(z, -0.24), -0.05), z), scale=(1, 0.7, 1))


def cowl(cloth, dark):
    # the hood: a cowl round the back of the head, its rolled edge, its point behind
    ball(0.375, cloth, (0, 0.195, 0.045), scale=(1.02, 1, 1.02))
    with at((0, 0.20, 0.30), (-24, 0, 0)):
        lathe([(0.30, -0.12), (0.25, 0.02), (0.15, 0.13), (0.05, 0.22), (0, 0.235)], cloth, seg=48)
    E = [(0, 0.415), (0.17, 0.345), (0.300, 0.170), (0.335, -0.03), (0.275, -0.225), (0.13, -0.335), (0, -0.365),
         (-0.13, -0.335), (-0.275, -0.225), (-0.335, -0.03), (-0.300, 0.170), (-0.17, 0.345)]
    sweep([(x, -0.085 - 0.05 * (z > 0.3), z) for x, z in E], 0.062, dark, closed=True, seg=22)


def figure(cloth='greenp', dark='greendark', hat='hood', left=(-0.34, -0.10, 0.42), right=(0.34, -0.10, 0.42), apron=None, beard=None, legs=True, hair='hairp'):
    """A whole small person, 1.45 tall, feet at z 0, looking -y; `left` and `right` are the hands."""
    if legs:
        for s in (-1, 1):
            lathe([(0.10, 0), (0.105, 0.09), (0.085, 0.13), (0.085, 0.34)], 'leatherdark', (s * 0.125, 0, 0), seg=28)
            ball(0.085, 'leatherdark', (s * 0.125, -0.075, 0.055), scale=(1, 1.35, 0.72))
    lathe([(0, 0.26), (0.285, 0.26), (0.292, 0.30), (0.262, 0.46), (0.235, 0.66), (0.195, 0.80), (0.10, 0.88), (0, 0.88)], cloth, scale=(1, 0.86, 1), seg=56)
    lathe([(0.262, 0.44), (0.276, 0.46), (0.268, 0.52), (0.250, 0.53)], 'leatherp', scale=(1, 0.86, 1), seg=56)
    if apron:
        sweep([(0, -0.262, 0.28), (0, -0.235, 0.50), (0, -0.195, 0.72)], [(0.19, 0.03), (0.165, 0.03), (0.125, 0.03)], apron, shape=4, seg=20)
    else:
        block((0.085, 0.03, 0.075), 'gold', (0, -0.238, 0.485), bevel=0.010)
    for s, h in ((-1, left), (1, right)):
        A = (s * 0.200, -0.01, 0.755)
        M = ((A[0] + h[0]) / 2 + s * 0.055, (A[1] + h[1]) / 2 + 0.03, (A[2] + h[2]) / 2 - 0.05)
        sweep([A, M, h], [0.088, 0.078, 0.068], cloth, seg=22)
        ball(0.088, cloth, A)
        ball(0.078, dark, (h[0] - (h[0] - M[0]) * 0.14, h[1] - (h[1] - M[1]) * 0.14, h[2] - (h[2] - M[2]) * 0.14))
        ball(0.076, 'skinp', h)
    with at((0, 0, 1.10), s=0.94):
        head(hair, hat != 'helm', beard)
        if hat == 'hood':
            cowl(cloth, dark)
        elif hat == 'cap':
            ball(0.33, dark, (0, 0.05, 0.175), scale=(1.02, 1, 0.80))
            sweep([(-0.25, -0.20, 0.225), (0, -0.36, 0.215), (0.25, -0.20, 0.225)], [(0.04, 0.02), (0.10, 0.026), (0.04, 0.02)], dark, seg=16, normal=(0, 0, 1))
        elif hat == 'helm':
            with at((0, 0.03, 0.075)):
                lathe([(0.330, 0.06), (0.345, 0.09), (0.330, 0.20), (0.24, 0.34), (0.10, 0.41), (0, 0.42)], 'silver', seg=56)
                lathe([(0.338, 0.045), (0.360, 0.06), (0.360, 0.115), (0.338, 0.13)], 'gold', seg=56)
                sweep([(0, -0.10, 0.40), (0, 0.05, 0.56), (0, 0.24, 0.50), (0, 0.34, 0.30)], [0.03, 0.075, 0.07, 0.03], cloth, seg=18)
