"""Icons: what is paid and won (the currencies, the ticket, the plans), and the minecart."""
import math

from iconkit import at, coin, crown, cut, disc, gem, icon, line, star, stroke, torus
from iconparts import helm_stamp, minecart, scroll_sheet, seal, slip, sparkle
from prim import ball, lathe
from form import sweep


@icon('rw_crowns', elev=13)
def rw_crowns():
    crown()


@icon('rw_gems', elev=20)
def rw_gems():
    gem(0.5, crown=0.46, table=0.56, deep=1.08)


@icon('rw_ticket', roll=14, elev=6)
def rw_ticket():
    # the slip: a bite out of each short side, which is the one thing only tickets have
    w, h, b = 0.60, 0.335, 0.095
    cut(slip(w, h, b), 0.055, 'parch', bevel=0.018)
    for s in (-1, 1):
        line([(-w * 0.80, s * h * 0.80), (w * 0.80, s * h * 0.80)], 0.013, 'red', y=-0.030)
        line([(s * w * 0.70, -h * 0.80), (s * w * 0.70, h * 0.80)], 0.013, 'red', y=-0.030)
    helm_stamp(0.36, (-0.12, -0.034, -0.02))
    seal(0.205, (0.36, -0.06, -0.22))


@icon('rw_plans', elev=12, roll=-10)
def rw_plans():
    scroll_sheet(0.98, 0.66, curl=0.085)
    y, r = -0.004, 0.0155
    ink = 'inkline'
    # a castle in five strokes: two towers, the wall between, a gate, the flag
    for s in (-1, 1):
        x = s * 0.245
        line([(x - 0.10, -0.24), (x - 0.10, 0.12), (x - 0.135, 0.12), (x - 0.135, 0.22), (x - 0.065, 0.22), (x - 0.065, 0.165),
              (x + 0.065, 0.165), (x + 0.065, 0.22), (x + 0.135, 0.22), (x + 0.135, 0.12), (x + 0.10, 0.12), (x + 0.10, -0.24)], r, ink, y=y, steps=1)
    line([(-0.36, -0.24), (0.36, -0.24)], r, ink, y=y, steps=1)
    line([(-0.145, 0.04), (0.145, 0.04)], r, ink, y=y, steps=1)
    line([(-0.07, -0.24), (-0.07, -0.13), (-0.045, -0.08), (0, -0.06), (0.045, -0.08), (0.07, -0.13), (0.07, -0.24)], r, ink, y=y, steps=2)
    # a red ribbon round the lower roll: held shut a moment ago
    for s in (-0.33,):
        torus(0.094, 0.026, 'red', (0, 0, 0), axis='z', seg=32, flat=1.6).matrix_world  # placed below
    ob = [o for o in __import__('bpy').data.objects if o.name.startswith('torus')][-1]
    ob.rotation_euler = (0, math.pi / 2, 0)
    ob.location = (0.30, -0.085, -0.33)


@icon('st_power', elev=10, turn=-14)
def st_power():
    """A raised fist, the fingers curled towards us and the thumb across them, out of a bracer."""
    sk = 'skinp'
    # the hand behind the fingers
    lathe([(0.0, -0.02), (0.20, 0.0), (0.275, 0.12), (0.30, 0.30), (0.27, 0.44), (0.16, 0.51), (0, 0.52)], sk, loc=(0, 0.07, 0), scale=(1.06, 0.72, 1), seg=40)
    # four fingers: each a fat roll folded over, knuckles on top
    for i, (x, top, low) in enumerate(((-0.235, 0.465, 0.17), (-0.080, 0.515, 0.14), (0.080, 0.505, 0.14), (0.232, 0.445, 0.17))):
        sweep([(x, 0.09, top - 0.02), (x, -0.07, top), (x, -0.185, top - 0.08), (x * 0.98, -0.21, (top + low) / 2), (x * 0.96, -0.16, low)],
              [0.078, 0.084, 0.084, 0.080, 0.070], sk, seg=20, steps=8)
    # the thumb, laid across the first three
    sweep([(-0.31, 0.0, 0.05), (-0.29, -0.14, 0.10), (-0.17, -0.25, 0.135), (0.0, -0.275, 0.15), (0.105, -0.255, 0.165)],
          [0.085, 0.092, 0.090, 0.084, 0.070], sk, seg=20, steps=8)
    # the wrist and its bracer
    lathe([(0.185, -0.30), (0.185, 0.04)], sk, loc=(0, 0.05, 0), seg=32)
    lathe([(0.275, -0.62), (0.255, -0.22), (0.225, -0.20)], 'red', loc=(0, 0.05, 0), seg=40)
    torus(0.262, 0.038, 'gold', (0, 0.05, -0.215), axis='z', seg=44)
    torus(0.280, 0.038, 'gold', (0, 0.05, -0.60), axis='z', seg=44)
    with at((0, -0.225, -0.41)):
        star(0.125, 'gold', h=0.05)


def _cart(load):
    minecart(load)


CART = {'elev': 20, 'turn': -32}


@icon('cart_empty', 'hero', like='cart_full', **CART)
def cart_empty():
    _cart(0)


@icon('cart_half', 'hero', like='cart_full', **CART)
def cart_half():
    _cart(0.5)


@icon('cart_full', 'hero', **CART)
def cart_full():
    _cart(1.0)
    with at(rot=(0, 0, 32)):                # the glints face the viewer, not the cart's side
        sparkle(0.12, (-0.42, -0.62, 1.02))
        sparkle(0.085, (0.32, -0.62, 1.12))
        sparkle(0.065, (0.12, -0.80, 0.86))


@icon('in_idle', 'nav', elev=20, turn=-32)
def in_idle():
    _cart(1.0)
