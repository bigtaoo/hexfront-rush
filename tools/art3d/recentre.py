"""Hang every troop's frames on the point it turns about (D170).

usage: python tools/art3d/recentre.py [units out dir, default art/units/out] [outline px, default 4]

The board anchors a troop at the middle of its canvas and mirrors it about that point to face the
other way. The middle used to be the middle of the still's opaque box, which a weapon held out in
front drags forward of the feet, so every mirror threw the figure across by twice the gap - the
guard by 70 texture px, 38% of his own height. art/units/axis.json (tools/art3d/axis.py) says where
the model's own turning axis lies across the still; this pads each troop's canvas on one side,
the same for every frame of that troop and team, until that axis is the middle.

Padding costs nothing on the GPU: pack.py trims every frame to its opaque pixels and keeps the
canvas only as an offset. It is idempotent (a troop already centred is left alone), and sprite.py
centres a fresh render the same way through `foot`, so this is only needed for frames made before.
"""
import json
import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
AXIS_FILE = ROOT / 'art' / 'units' / 'axis.json'
# The ink sprite.py draws round every piece, in texture px (sprite.py imports it from here, so
# the two cannot drift apart). It is not part of the model's span, so foot() takes it off.
OUTLINE_PX = 4


def axis() -> dict:
    """The turning axis of each troop, as a place across its still (axis.py)."""
    return json.loads(AXIS_FILE.read_text(encoding='utf-8')) if AXIS_FILE.exists() else {}


def foot(still: Image.Image, ox: float, px: int = OUTLINE_PX) -> float:
    """The x, in `still`'s pixels, of the point the model turns about.

    `ox` is that point's place across the model's span (-0.5 left edge .. 0.5 right edge); the
    still's opaque box is that span plus `px` of outline on each side."""
    b = still.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return (b[0] + b[2]) / 2 + ox * (b[2] - b[0] - 2 * px)


def padded(im: Image.Image, left: int, right: int) -> Image.Image:
    out = Image.new('RGBA', (im.width + left + right, im.height), (0, 0, 0, 0))
    out.paste(im, (left, 0))
    return out


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'art' / 'units' / 'out'
    px = int(sys.argv[2]) if len(sys.argv) > 2 else OUTLINE_PX   # what sprite.py drew them with
    ax = axis()
    if not ax:
        sys.exit(f'no {AXIS_FILE}: run blender -b -P tools/art3d/axis.py')
    groups: dict = {}
    for f in sorted(src.glob('*.png')):
        m = re.fullmatch(r'(?P<name>[a-z0-9]+)_(?P<team>blue|red)(?:_[a-z]\d+)?', f.stem)
        if m and m['name'] in ax:
            groups.setdefault(f"{m['name']}_{m['team']}", []).append(f)
    for base, paths in groups.items():
        sp = src / f'{base}.png'
        if not sp.exists():           # the still sets the axis for the whole set
            print(base, 'no still: skipped')
            continue
        still = Image.open(sp).convert('RGBA')
        off = foot(still, ax[base.rsplit('_', 1)[0]], px) - still.width / 2
        n = round(2 * abs(off))
        if n == 0:
            print(base, 'centred')
            continue
        for f in paths:
            im = Image.open(f).convert('RGBA')
            (padded(im, n, 0) if off < 0 else padded(im, 0, n)).save(f)
        print(base, f'{off:+.1f} px: padded {n} on the {"left" if off < 0 else "right"}, {len(paths)} frames')


if __name__ == '__main__':
    main()
