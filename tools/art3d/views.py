"""Look at a model from every side in one render: a contact sheet instead of a render per look.

usage: blender -b -P tools/art3d/views.py -- <out.png> <name>[@<kind><frame>] [options]
  --team blue         which team paint
  --focus armR.gear   fit every view to the parts whose pose group starts with this
  --solo              and hide everything else
  --res 420           tile size in pixels
  --samples 24        Cycles samples per tile
  --views game,front,left,right,back,top,high,below
  --hl forearm,hand.001   paint these parts flat magenta (base names match every copy), to find
                      what audit.py flagged

A sprite is only ever seen from the game's camera, but a part that reads right from there can still
be wrong - a string through the stock, a limb on the wrong side of the hand, a lid off its hinge -
and the only way to see that was another full render per guess. The tiles share the game's own
lights and materials (toys.scene), so the game tile is the sprite, and the others are the same
model turned. Each tile is labelled; the sheet is made by the system python (PIL), which Blender
does not ship.
"""
import math
import subprocess
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
import toys                                                                  # noqa: E402

# label: (yaw added to the game's own turn, camera elevation). "front" turns the model square to
# the camera, "left"/"right" show its own left and right side.
VIEWS = {
    'game': (0, toys.UNIT_ELEV),
    'front': ('abs0', 8),
    'left': ('abs-90', 8),
    'right': ('abs90', 8),
    'back': ('abs180', 8),
    'top': (0, 89),
    'high': (0, 50),
    'below': (0, -25),
}


def opts(argv):
    o = {'team': 'blue', 'focus': None, 'solo': False, 'res': 420, 'samples': 24, 'hl': '',
         'views': 'game,front,left,right,back,top,high,below'}
    pos = []
    it = iter(argv)
    for a in it:
        if a == '--solo':
            o['solo'] = True
        elif a.startswith('--'):
            o[a[2:]] = next(it)
        else:
            pos.append(a)
    return pos, o


def extent(elev, objs):
    e = math.radians(elev)
    up = Vector((0.0, math.sin(e), math.cos(e)))
    dg = bpy.context.evaluated_depsgraph_get()
    xs, ys = [], []
    for o in objs:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        for v in me.vertices:
            p = o.matrix_world @ v.co
            xs.append(p.x)
            ys.append(p.dot(up))
        ev.to_mesh_clear()
    return min(xs), max(xs), min(ys), max(ys)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:]
    pos, o = opts(argv)
    out = Path(pos[0]).resolve()
    spec = pos[1]
    name, _, pk = spec.partition('@')
    kind, i = (pk[0], int(pk[1:] or 0)) if pk else (None, 0)
    tiles = Path(str(out.with_suffix('')) + '_tiles')
    tiles.mkdir(parents=True, exist_ok=True)
    res, samples = int(o['res']), int(o['samples'])
    labels = []
    for label in o['views'].split(','):
        yaw, elev = VIEWS[label]
        toys.assemble(name, o['team'], kind, i)
        pivot = next(ob for ob in bpy.context.scene.objects if ob.type == 'EMPTY'
                     and ob.parent is None)
        if isinstance(yaw, str):
            # the model's own front is -y: an absolute turn of 0 shows it square on
            pivot.rotation_euler.z = math.radians(float(yaw[3:]))
        else:
            pivot.rotation_euler.z += math.radians(yaw)
        bpy.context.view_layer.update()
        meshes = [ob for ob in bpy.context.scene.objects if ob.type == 'MESH']
        part = [ob for ob in meshes if o['focus'] and str(ob.get('grp', '')).startswith(o['focus'])]
        if o['solo'] and part:
            for ob in meshes:
                if ob not in part:
                    ob.hide_render = True
        highlight(meshes, [h for h in o['hl'].split(',') if h])
        fit = extent(elev, part or meshes)
        toys.scene(1.0, elev, fit)
        sc = bpy.context.scene
        sc.cycles.samples = samples
        sc.render.resolution_x = sc.render.resolution_y = res
        p = tiles / f'{label}.png'
        sc.render.filepath = str(p)
        bpy.ops.render.render(write_still=True)
        labels.append((label, str(p)))
        print('view', label, flush=True)
    sheet(out, labels, spec + (f'  [{o["focus"]}]' if o['focus'] else ''))


def highlight(meshes, names):
    if not names:
        return
    m = bpy.data.materials.new('hl')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (1.0, 0.0, 0.8, 1.0)
    outn = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(em.outputs[0], outn.inputs[0])
    for ob in meshes:
        b = ob.name.split('.')[0] if ob.name.rsplit('.', 1)[-1].isdigit() else ob.name
        if ob.name in names or b in names:
            ob.data.materials.clear()
            ob.data.materials.append(m)


MONTAGE = r'''
import sys, json
from PIL import Image, ImageDraw
out, title, labels = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
ims = [(l, Image.open(p).convert('RGBA')) for l, p in labels]
w, h = ims[0][1].size
cols = 4 if len(ims) > 4 else len(ims)
rows = (len(ims) + cols - 1) // cols
sh = Image.new('RGB', (cols * w, rows * h + 28), (214, 209, 198))
d = ImageDraw.Draw(sh)
d.text((8, 8), title, fill=(30, 30, 30))
for k, (l, im) in enumerate(ims):
    x, y = (k % cols) * w, (k // cols) * h + 28
    sh.paste(im, (x, y), im)
    d.rectangle((x, y, x + w - 1, y + h - 1), outline=(150, 145, 135))
    d.text((x + 6, y + 4), l, fill=(20, 20, 20))
sh.save(out)
print('sheet', out)
'''


def sheet(out, labels, title):
    import json
    subprocess.run(['python', '-c', MONTAGE, str(out), title, json.dumps(labels)], check=True)


main()
