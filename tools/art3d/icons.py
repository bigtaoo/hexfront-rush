"""Render the interface's icons (iconList.ts) in Blender: the picture, and a geometry pass for its
inner lines. tools/art3d/iconpost.py turns the two into the webp the game loads.

  blender -b -P tools/art3d/icons.py -- [--draft] [name ...]

Without names: everything. --draft: half the film and few samples, to look at a model. A name may end in * . Output: art/ui/render/<name>.png and
art/ui/render/passes/<name>.png (not in git: re-render instead).
"""
import importlib
import math
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import geopass  # noqa: E402
import iconkit  # noqa: E402

OUT = HERE.parent.parent / 'art' / 'ui' / 'render'
# the film, by size class: 4x a tile, 3x an emblem or a card, 2x what is shown large
FILM = {'tile': (512, 512), 'nav': (512, 512), 'badge': (768, 768), 'hero': (1024, 1024),
        'card': (576, 768), 'banner': (1440, 560)}
PAD = 0.045              # free each side of the piece, for the outline drawn round it afterwards


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    iconkit.MATS.clear()


def axes(v):
    """The camera's right, up and back in world space."""
    e, r = math.radians(v['elev']), math.radians(v['roll'])
    right, up = Vector((1, 0, 0)), Vector((0, math.sin(e), math.cos(e)))
    back = Vector((0, -math.cos(e), math.sin(e)))
    q = Matrix.Rotation(r, 3, back)
    return q @ right, q @ up, back


def make(name):
    """Build an icon in an empty scene, turned as its view says."""
    v = iconkit.ICONS[name]
    clear()
    iconkit.paints()
    v['fn']()
    if v['turn']:
        e = bpy.data.objects.new('turn', None)
        bpy.context.collection.objects.link(e)
        for o in list(bpy.data.objects):
            if o is not e and o.parent is None:
                o.parent = e
        e.rotation_euler = (0, 0, math.radians(v['turn']))
    bpy.context.view_layer.update()
    return v


def extent(v):
    """(x0, x1, y0, y1, nearest) of everything, in the camera's own axes."""
    R, U, B = (np.array(a) for a in axes(v))
    dg = bpy.context.evaluated_depsgraph_get()
    lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    for o in bpy.context.scene.objects:
        if o.type != 'MESH':
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', co)
        ev.to_mesh_clear()
        if not len(co):
            continue
        m = np.array(o.matrix_world)
        w = co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
        p = np.stack([w @ R, w @ U, w @ B], 1)
        lo, hi = np.minimum(lo, p.min(0)), np.maximum(hi, p.max(0))
    return lo[0], hi[0], lo[1], hi[1], hi[2]


def light(v):
    """A warm room: a white key from the upper left in front, a cream window behind it that the
    metals mirror, dark wood below, and a faint rim. No sky, so nothing turns blue."""
    sc = bpy.context.scene
    w = bpy.data.worlds.new('room')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    dot = nt.nodes.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = Vector((-0.42, -0.30, 0.86)).normalized()
    nt.links.new(tc.outputs['Generated'], dot.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = -1
    nt.links.new(dot.outputs['Value'], mr.inputs['Value'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.05, (0.10, 0.058, 0.034, 1)
    el[1].position, el[1].color = 1.0, (1.9, 1.72, 1.40, 1)
    for pos, c in ((0.40, (0.27, 0.18, 0.11, 1)), (0.60, (0.52, 0.42, 0.31, 1)), (0.80, (0.86, 0.76, 0.60, 1))):
        e = el.new(pos)
        e.color = c
    nt.links.new(mr.outputs['Result'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = v.get('ambient', 0.80)
    for name, energy, angle, d, col in (('key', v.get('key', 3.1), 14, iconkit.SUN, (1, 0.965, 0.90)),
                                        ('rim', 0.9, 20, Vector((0.75, 0.35, 0.55)), (1, 0.86, 0.66))):
        li = bpy.data.lights.new(name, 'SUN')
        li.energy, li.angle, li.color = energy, math.radians(angle), col
        ob = bpy.data.objects.new(name, li)
        ob.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.collection.objects.link(ob)


def film(v, box, samples):
    """Stand the camera and set the film. Returns nothing: the scene is ready to render."""
    sc = bpy.context.scene
    fw, fh = FILM[v['use']]
    R, U, B = axes(v)
    if v['frame']:
        span, cx, cz = v['frame']
        near = box[4]
        c = R * cx + U * cz
        width = span
    else:
        x0, x1, y0, y1, near = box
        pad = 1 - 2 * v.get('pad', PAD)
        width = max((x1 - x0) / pad, (y1 - y0) / pad * fw / fh)
        c = R * ((x0 + x1) / 2) + U * ((y0 + y1) / 2)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = width * max(1.0, fh / fw)
    cam.data.clip_end = 200
    bpy.context.collection.objects.link(cam)
    cam.matrix_world = Matrix.Translation(c + B * (near + 1.0)) @ Matrix((R, U, B)).transposed().to_4x4()
    sc.camera = cam
    # the depth window of the geometry pass: a line's step is a share of the picture, not of a unit
    geopass.DEPTH0, geopass.DEPTH_SPAN = 0.95, width * min(1.0, fh / fw) * v.get('deep', 1.7)
    sc.render.engine = 'CYCLES'
    sc.render.resolution_x, sc.render.resolution_y = fw, fh
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    cy = sc.cycles
    cy.samples, cy.use_denoising = samples, True
    cy.max_bounces, cy.sample_clamp_indirect = 6, 4
    dev = os.environ.get('HF_DEVICE', 'CPU')
    cy.device = 'CPU'
    if dev != 'CPU':
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = dev
        pr.get_devices()
        for d in pr.devices:
            d.use = d.type == dev
        cy.device = 'GPU'


def render(name, draft=False):
    v = iconkit.ICONS[name]
    box = None
    if v['like']:
        make(v['like'])
        box = extent({**iconkit.ICONS[v['like']]})
    make(name)
    own = extent(v)
    box = own if box is None else (*box[:4], own[4])
    light(v)
    film(v, box, 12 if draft else 64)
    sc = bpy.context.scene
    sc.render.resolution_percentage = 50 if draft else 100
    sc.render.use_persistent_data = True          # the second pass keeps the first one's meshes
    sc.render.filepath = str(OUT / f'{name}.png')
    bpy.ops.render.render(write_still=True)
    sc.cycles.samples, sc.cycles.use_denoising = 1, False
    geopass.render_pass(OUT / 'passes' / f'{name}.png')


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    draft = '--draft' in argv
    argv = [a for a in argv if a != '--draft']
    for f in sorted(HERE.glob('icon_*.py')):
        importlib.import_module(f.stem)
    names = []
    for a in argv or ['*']:
        hit = [n for n in iconkit.ICONS if n == a or (a.endswith('*') and n.startswith(a[:-1]))]
        if not hit:
            raise SystemExit(f'no icon called {a}')
        names += [n for n in hit if n not in names]
    for n in names:
        t = time.time()
        render(n, draft)
        print(f'ICON {n} {time.time() - t:.1f}s', flush=True)


if __name__ == '__main__':
    main()
