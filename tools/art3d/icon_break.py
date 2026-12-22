"""Icons: the breakthrough cards (`rw_breakcard_0` ... `rw_breakcard_9`).

The troop of `rw_card_<n>` in front of a red board that is an arrow pointing up: the outline says
"raise it", the figure says whom. Models, order and paint come from icon_troops.py, so a troop that
changes there changes here with it.
"""
import math

import bpy
from mathutils import Matrix, Vector

import pose
import troops
from icon_troops import NEUTRAL, ORDER
from iconkit import cut, icon, paints, stroke, at

ELEV = 18
TALL = 0.96                     # a troop's height in the picture, from its lowest point
WIDE = 0.98                     # and the most it may take in width
# troop: (yaw, tip towards the viewer, size, climb to the right, lift)
LOOK = {'drake': (125, 40, 1.0, -25, 0.05), 'ogre': (None, 0, 1.06, 0, 0), 'colossus': (None, 0, 1.10, 0, 0), 'militia': (None, 0, 0.98, 0, 0)}


def _box(obs, view):
    """The extent of some meshes in the picture: x0, x1, z0, z1."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    e = math.radians(ELEV)
    lo, hi = [1e9, 1e9], [-1e9, -1e9]
    for o in obs:
        if o.type != 'MESH':
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        M = view @ o.matrix_world
        for v in me.vertices:
            p = M @ v.co
            q = (p.x, p.z * math.cos(e) + p.y * math.sin(e))
            for k in (0, 1):
                lo[k], hi[k] = min(lo[k], q[k]), max(hi[k], q[k])
        ev.to_mesh_clear()
    return lo[0], hi[0], lo[1], hi[1]


def _stand(name, z0):
    """Build a troop and stand it in the picture: its feet at z0, its middle at x 0, fitted to size."""
    had = set(bpy.data.objects)
    pose.FRAME = (None, 0)
    troops.MODELS[name]()
    obs = [o for o in bpy.data.objects if o not in had]
    yaw, lean, tall, climb, lift = LOOK.get(name, (None, 0, 1.0, 0, 0))
    if yaw is None:
        yaw = troops.YAW.get(name, 0)
    R = Matrix.Rotation(math.radians(climb), 4, 'Y') @ Matrix.Rotation(math.radians(lean), 4, 'X') @ Matrix.Rotation(math.radians(yaw), 4, 'Z')
    x0, x1, a, b = _box(obs, R)
    s = min(TALL * tall / (b - a), WIDE / (x1 - x0))
    z0 += lift
    e = math.radians(ELEV)
    root = bpy.data.objects.new('troop', None)
    bpy.context.collection.objects.link(root)
    for o in obs:
        if o.parent is None:
            o.parent = root
    root.matrix_world = Matrix.Translation(Vector((-s * (x0 + x1) / 2, -0.45, (z0 - s * a + 0.45 * math.sin(e)) / math.cos(e)))) @ Matrix.Scale(s, 4) @ R


def _board():
    w, top, tip, low, dent = 0.47, 0.20, 0.545, -0.36, -0.12
    P = [(-w, low), (0, dent), (w, low), (w, top), (0, tip), (-w, top)]
    with at((0, 0.35, 0), (-ELEV, 0, 0)):
        cut([(x * 1.0, z) for x, z in P], 0.10, 'gold', bevel=0.022)
        q = 0.062
        cut([(-w + q, low + q * 1.7), (0, dent + q * 1.15), (w - q, low + q * 1.7), (w - q, top - q * 0.45), (0, tip - q * 1.15), (-w + q, top - q * 0.45)], 0.05, 'tile', (0, -0.045, 0), bevel=0.008)
        # the second stroke of the arrow, under the board
        stroke([(-w + 0.02, low - 0.155), (0, dent - 0.155), (w - 0.02, low - 0.155)], 0.10, 0.09, 'gold', steps=1)


def _card(name):
    def build():
        paints(NEUTRAL)
        _board()
        _stand(name, -0.45)
    return build


for _i, _n in enumerate(ORDER):
    icon(f'rw_breakcard_{_i}', elev=ELEV, frame=(1.20, 0.0, 0.085))(_card(_n))
