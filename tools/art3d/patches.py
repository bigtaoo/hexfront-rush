"""Cuts a building's moving-part frames down to patches the board lays over the still.

The barracks' door (`_o*`, D145) and the mine's cart (`_p*`, D146).

usage: python tools/art3d/patches.py <render dir> [--threshold 10] [--grow 2] [--dry]
The render dir holds toys.py's renders of the stills and their part cycles, one run:
    blender -b -P tools/art3d/toys.py -- <render dir> barracks1 barracks1@o mine mine@p ...
Each group goes through sprite.py exactly as the still always has (same area match, same
outline, same inner lines), into a scratch folder. Then every part frame is compared with the
still that came out beside it, and only the pixels that changed - the part, what it uncovers,
its shadow, grown by a couple of pixels - are kept, on a canvas the size of the committed still
and at the same place on it. pack.py trims the rest away and records the offset
(spriteSourceSize), so in the game a patch is a sprite with the still's own anchor laid on top of
the still, and a frame costs the atlas only the part's box, not a building's.

The re-made still is checked against the committed one before anything is written: a patch cut
against a still that is not the one on the board would draw a seam round the part. The renders
are deterministic (toys.py re-renders the committed barracks1_blue byte for byte), so a mismatch
means the model or the sprite step changed under the still, and the still wants re-making first.
"""
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'art' / 'buildings' / 'out'
# a part frame's name ends in its cycle letter and index: barracks1_blue_o2, mine_red_p0
PART = re.compile(r'_[op]\d+$')


def rgba(p: Path) -> np.ndarray:
    return np.asarray(Image.open(p).convert('RGBA')).astype(np.int16)


def place(made: np.ndarray, kept: np.ndarray):
    """Where the re-made still sits on the committed one (dx, dy), and how far apart they are.

    The sprite step trims a lone still to its ink and a cycle to the union of its frames, so the
    two canvases can differ by a pixel or two at the edges; the picture itself must not."""
    best = None
    h, w = min(made.shape[0], kept.shape[0]), min(made.shape[1], kept.shape[1])
    for dy in range(-4, 5):
        for dx in range(-4, 5):
            a = made[max(0, -dy):, max(0, -dx):]
            b = kept[max(0, dy):, max(0, dx):]
            hh, ww = min(a.shape[0], b.shape[0], h), min(a.shape[1], b.shape[1], w)
            d = np.abs(a[:hh, :ww] - b[:hh, :ww]).max(-1)
            # the picture's own pixels: an edge row that one canvas has and the other lacks
            # is empty in both, and must not decide the match
            score = float(d.mean())
            if best is None or score < best[2]:
                best = (dx, dy, score, int(d.max()))
    return best


def patch(still: np.ndarray, frame: np.ndarray, thr: int, grow: int) -> np.ndarray:
    """The pixels of `frame` that differ from `still` by more than `thr`, grown by `grow`: the
    largest connected piece only. A part is one piece (a door's leaf, hole and shadow); what
    else changes between two renders is a window's glint here and there, a few pixels the
    denoiser settled differently, and a patch carrying them would stretch its box across the
    house and pin the old glint over the still's."""
    d = np.abs(frame - still).max(-1) > thr
    m = Image.fromarray((d * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * grow + 1))
    lab, n = ndimage.label(np.asarray(m) > 0)
    if n == 0:
        return np.zeros_like(frame)
    keep = lab == (1 + int(np.argmax(ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)))))
    out = np.zeros_like(frame)
    out[keep] = frame[keep]
    return out


def main():
    args = sys.argv[1:]
    thr, grow, dry = 10, 2, '--dry' in args
    args = [a for a in args if a != '--dry']
    if '--threshold' in args:
        i = args.index('--threshold')
        thr = int(args[i + 1])
        del args[i:i + 2]
    if '--grow' in args:
        i = args.index('--grow')
        grow = int(args[i + 1])
        del args[i:i + 2]
    src = Path(args[0]).resolve()
    tmp = Path(tempfile.mkdtemp(prefix='patches'))
    try:
        subprocess.run([sys.executable, str(ROOT / 'tools/art3d/sprite.py'), str(src), str(tmp),
                        '--group', 'buildings'], check=True, cwd=ROOT)
        made = tmp / 'buildings' / 'out'
        total = 0
        for still in sorted(made.glob('*.png')):
            if PART.search(still.stem):
                continue
            kept_p = OUT / still.name
            kept = rgba(kept_p)
            mine = rgba(still)
            dx, dy, mean, worst = place(mine, kept)
            print(f'{still.stem}: re-made {mine.shape[1]}x{mine.shape[0]}, committed '
                  f'{kept.shape[1]}x{kept.shape[0]}, at ({dx},{dy}), mean {mean:.3f} worst {worst}')
            if worst > 24:
                sys.exit(f'{still.stem}: the re-made still is not the committed one; re-make it first')
            for fp in sorted(made.glob(f'{still.stem}_*.png')):
                if not PART.search(fp.stem) or fp.stem.rsplit('_', 1)[0] != still.stem:
                    continue
                p = patch(mine, rgba(fp), thr, grow)
                canvas = np.zeros_like(kept)
                # the patch onto the committed canvas, shifted by where the re-made still sits
                ys, xs = np.nonzero(p[..., 3])
                for y, x in zip(ys, xs):
                    cy, cx = y + dy, x + dx
                    if 0 <= cy < canvas.shape[0] and 0 <= cx < canvas.shape[1]:
                        canvas[cy, cx] = p[y, x]
                im = Image.fromarray(canvas.astype(np.uint8), 'RGBA')
                box = im.getbbox()
                w, h = (box[2] - box[0], box[3] - box[1]) if box else (0, 0)
                total += w * h
                print(f'  {fp.stem}: {w}x{h} at {box[:2] if box else None}')
                if not dry:
                    im.save(OUT / fp.name)
        print(f'patch area {total} px2 (the atlas has 4096 x its free rows)')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main()
