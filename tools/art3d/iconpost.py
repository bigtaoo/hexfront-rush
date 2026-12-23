"""Turn the renders of icons.py into the pictures the interface loads.

  python tools/art3d/iconpost.py [name ...]       (all of art/ui/render without names)

For each: the inner lines from the geometry pass, one even dark-walnut line round the piece, a
little more colour, down to the size iconList.ts asks for, webp into src/app/meta/ui/icons/.
The renders already sit in their frame, so nothing is trimmed: a set keeps its common scale.
"""
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

import shade

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'ui' / 'render'
OUT = ROOT / 'src' / 'app' / 'meta' / 'ui' / 'icons'
SIZE = {'tile': (128, 128), 'nav': (128, 128), 'badge': (256, 256), 'hero': (512, 512),
        'banner': (720, 280), 'card': (192, 256)}
INK = np.array([58, 36, 22], np.float64)       # the dark walnut of the painted icons' own outline
# the line round the piece and the lines inside it, as a share of the picture's width
OUTER = {'tile': 0.024, 'nav': 0.024, 'badge': 0.015, 'hero': 0.010}
INNER = {'tile': 0.0085, 'nav': 0.0085, 'badge': 0.0060, 'hero': 0.0042, 'banner': 0.0016, 'card': 0.0045}
STEP, CREASE = 0.014, 58.0     # what counts as a step (share of the depth window) and as a fold (degrees)
QUALITY = {'tile': 88, 'nav': 88, 'badge': 86, 'hero': 84, 'banner': 80, 'card': 84}


def uses():
    """name -> size class, read from iconList.ts itself, numbered families included."""
    text = (ROOT / 'src/app/meta/ui/iconList.ts').read_text('utf8')
    out = {m[1]: m[2] for m in re.finditer(r"(\w+): icon\('(\w+)'", text)}
    out |= {m[1]: m[2] for m in re.finditer(r"^  (\w+): \{\s*use: '(\w+)', from:", text, re.M)}
    return out


def use_of(name, table):
    return table.get(name) or table[re.sub(r'_\d+$', '', name)]


def grade(rgb):
    """A little contrast about the middle and a little colour, as the painted icons have."""
    v = rgb / 255
    v = np.clip(v, 0, 1)
    s = v * v * (3 - 2 * v)
    v = v * 0.72 + s * 0.28
    g = v @ np.array([0.30, 0.59, 0.11])
    v = g[..., None] + (v - g[..., None]) * 1.12
    return np.clip(v, 0, 1) * 255


def inner_lines(rgb, geo, r):
    """Ink the steps and creases inside a picture; r = the line's width in render px. Not
    shade.inner_lines: that one asks how far a pixel lies behind its neighbour, and at the icons' low
    camera a flat top falls away that fast by itself, so tables and lids came out solid ink. Here the
    neighbour on the other side is asked too: a slope runs on through the pixel, a step does not."""
    nrm, dep, cov = geo
    valid = cov > 0.99
    r = max(1, round(r))
    h = max(1, r // 2)
    occl, crease = np.zeros_like(valid), np.zeros_like(valid)
    far = np.where(valid, dep, 9.0)
    for dy, dx in ((r, 0), (0, r), (h, h), (h, -h), (-r, 0), (0, -r), (-h, -h), (-h, h)):
        for f in (1.0, 0.5):
            a, b = round(dy * f), round(dx * f)
            near = np.roll(far, (a, b), (0, 1))
            back = np.roll(np.where(valid, dep, np.nan), (-a, -b), (0, 1))
            run = np.nan_to_num(back - dep, nan=0.0).clip(0)
            occl |= valid & (dep - near - run > STEP)
    for dy, dx in ((h, 0), (0, h), (h, h), (h, -h)):
        q, qv = np.roll(nrm, (dy, dx), (0, 1)), np.roll(valid, (dy, dx), (0, 1))
        crease |= valid & qv & ((nrm * q).sum(-1) < np.cos(np.radians(CREASE)))
    k = ndimage.gaussian_filter(np.where(occl, 0.80, np.where(crease, 0.34, 0.0)), 0.6)[..., None]
    return rgb * (1 - k) + INK * k


def finish(name, use):
    im = Image.open(SRC / f'{name}.png').convert('RGBA')
    w = im.width
    geo = shade.read_pass(SRC / 'passes' / f'{name}.png')
    a = np.asarray(im).astype(np.float64)
    a[..., :3] = grade(a[..., :3])
    a[..., :3] = inner_lines(a[..., :3], geo, INNER[use] * w)
    if use in OUTER:
        alpha = a[..., 3] / 255
        r = OUTER[use] * w
        d = ndimage.distance_transform_edt(alpha < 0.5)
        ring = np.clip(r + 0.5 - d, 0, 1)
        ring = np.maximum(ndimage.gaussian_filter(ring, w * 0.0016), alpha)
        rgb = a[..., :3] * alpha[..., None] + INK * (ring - alpha).clip(0)[..., None]
        a = np.dstack([rgb / np.maximum(ring, 1e-6)[..., None], ring * 255])
    else:
        alpha = a[..., 3:] / 255
        a = np.dstack([a[..., :3] * alpha + INK * (1 - alpha), np.full(alpha.shape[:2], 255.0)])
    # premultiplied, or the clear pixels' black bleeds into the edge
    pre = a.copy()
    pre[..., :3] *= a[..., 3:] / 255
    size = SIZE[use]
    ch = [np.asarray(Image.fromarray(pre[..., i].astype(np.float32)).resize(size, Image.LANCZOS)) for i in range(4)]
    al = np.clip(ch[3], 0, 255)
    rgb = np.dstack(ch[:3]) / np.maximum(al / 255, 1e-3)[..., None]
    out = np.dstack([np.clip(rgb, 0, 255), al])
    out = Image.fromarray((out + 0.5).clip(0, 255).astype(np.uint8), 'RGBA')
    if use not in OUTER:
        out = out.convert('RGB')
    OUT.mkdir(parents=True, exist_ok=True)
    f = OUT / f'{name}.webp'
    out.save(f, quality=QUALITY[use], method=6, alpha_quality=90)
    return f.stat().st_size


def main():
    table = uses()
    names = sys.argv[1:] or [p.stem for p in sorted(SRC.glob('*.png'))]
    names = [p.stem for n in names for p in sorted(SRC.glob(f'{n}.png'))]
    total = 0
    for n in names:
        k = finish(n, use_of(n, table))
        total += k
        print(f'{n:22s} {k / 1024:6.1f} KB')
    print(f'{len(names)} pictures, {total / 1024:.0f} KB')


if __name__ == '__main__':
    main()
