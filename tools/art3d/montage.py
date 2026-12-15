"""A new troop at board size, next to troops the board already shows: the eye check before it ships.

usage: python tools/art3d/montage.py <name> [--with bowman,ogre] [--frames _w1,_w4,_a3,_u0]
Writes art/units/preview_<name>.png from art/units/out: one row per team (blue above red), each
the neighbours' stills, then the troop's still and the frames asked for, every sprite shrunk by
TEX_K (a texture pixel is 1/3 of a CSS pixel, tools/art/sprites.py) so it is the size it stands
on a hex at the default zoom, feet on one line, on the meadow board's green. A copy three times
up (nearest neighbour, so the pixels stay the board's) goes beside it as preview_<name>@3x.png.
"""
import argparse
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'art'))
from sprites import TEX_K                                                    # noqa: E402

OUT = ROOT / 'art' / 'units' / 'out'
GRASS = (104, 142, 70, 255)      # the meadow board's mid green
GAP = 10                         # board pixels between sprites
PAD = 8


def board(path: Path) -> Image.Image:
    im = Image.open(path).convert('RGBA')
    w, h = im.size
    # premultiplied, as the GPU filters: straight colour under clear pixels would rim it dark
    return im.convert('RGBa').resize((max(1, round(w / TEX_K)), max(1, round(h / TEX_K))),
                                     Image.BOX).convert('RGBA')


def row(names: list[str], name: str, frames: list[str], team: str) -> list[Image.Image]:
    stems = [f'{n}_{team}' for n in names] + [f'{name}_{team}{f}' for f in [''] + frames]
    return [board(OUT / f'{s}.png') for s in stems]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('name')
    ap.add_argument('--with', dest='others', default='bowman,ogre')
    ap.add_argument('--frames', default='_w1,_w4,_a3,_u0')
    a = ap.parse_args()
    others = [n for n in a.others.split(',') if n]
    frames = [f for f in a.frames.split(',') if f]
    rows = [row(others, a.name, frames, t) for t in ('blue', 'red')]
    w = max(sum(im.width for im in r) + GAP * (len(r) - 1) for r in rows) + PAD * 2
    hs = [max(im.height for im in r) for r in rows]
    sheet = Image.new('RGBA', (w, sum(hs) + GAP + PAD * 2), GRASS)
    y = PAD
    for r, h in zip(rows, hs):
        x = PAD
        for im in r:                          # every canvas is centred on its feet (axis.json):
            sheet.alpha_composite(im, (x, y + h - im.height))   # bottoms on one line
            x += im.width + GAP
        y += h + GAP
    dst = ROOT / 'art' / 'units' / f'preview_{a.name}.png'
    sheet.save(dst)
    sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(
        dst.with_name(f'preview_{a.name}@3x.png'))
    print('wrote', dst, sheet.size)


if __name__ == '__main__':
    main()
