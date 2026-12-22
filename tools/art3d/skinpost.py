"""Turns skins.py's renders into the castle skins the game loads: one small file a skin, both sides in it.

usage: python tools/art3d/skinpost.py <render dir> [skin ...]

The default castle is in the same render dir: its crop box and its scale are found first, the way
sprite.py found them for the atlas (the opaque area of art/buildings/out/base_<team>.png), and every
skin is cut and scaled with exactly those. So a skin's picture is the default castle's canvas to the
pixel, and wearing one is a change of texture and nothing else. What would stick out is an error here,
not a shift on the board.

Out: art/castles/<skin>_<team>.png (kept, the masters) and src/assets/castles/<skin>.webp, the two
sides next to each other, blue on the left, GAP clear pixels between them.
"""
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from recentre import OUTLINE_PX                                              # noqa: E402
from shade import INK                                                        # noqa: E402
from sprite import MAX_GROW, TARGET, TEX_K, area, inner_lines, outline, read_pass, sized, union_box   # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
TEAMS = ('blue', 'red')
GAP = 4


def base_fit(src: Path, team: str):
    """The default castle's crop box and inner height, and the size of its sprite."""
    im = Image.open(src / f'base_{team}.png').convert('RGBA')
    old = Image.open(ROOT / f'art/buildings/out/base_{team}.png').convert('RGBA')
    box = union_box([im])
    crop, want = im.crop(box), area(old)
    full = TARGET['base'] * TEX_K
    lo, hi = (full - 2 * (OUTLINE_PX + 1)) // 2, round(full * MAX_GROW) - 2 * (OUTLINE_PX + 1)
    while lo < hi:
        mid = (lo + hi) // 2
        if area(sized(crop, mid, OUTLINE_PX)) < want:
            lo = mid + 1
        else:
            hi = mid
    new = sized(crop, lo, OUTLINE_PX)
    if abs(new.width - old.width) > 2 or abs(new.height - old.height) > 2:
        sys.exit(f'base_{team}: rendered {new.size}, the game has {old.size}: is the camera still the atlas one?')
    return box, lo, old.size


def skin(src: Path, name: str, team: str) -> Image.Image:
    box, inner, size = base_fit(src, team)
    im = Image.open(src / f'{name}_{team}.png').convert('RGBA')
    k = inner / (box[3] - box[1])                       # render pixels to sprite pixels
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    over = [round(q * k, 1) for q in (box[0] - x0, box[1] - y0, x1 - box[2], y1 - box[3])]
    if max(over) > 0.5:
        sys.exit(f'{name}_{team} sticks out of the default castle by (left, top, right, bottom) {over} px')
    geo = tuple(q[box[1]:box[3], box[0]:box[2]] for q in read_pass(src / 'passes' / f'{name}_{team}.png'))
    cut = inner_lines(im.crop(box), geo, im.crop(box).height / inner, INK)
    small = cut.resize((max(1, round(cut.width * k)), inner), Image.LANCZOS)
    big = outline(small, OUTLINE_PX, trim=False)
    ox, oy = (big.width - size[0]) // 2, (big.height - size[1]) // 2
    return big.crop((ox, oy, ox + size[0], oy + size[1]))


def main():
    src = Path(sys.argv[1])
    names = sys.argv[2:] or sorted({f.stem.rsplit('_', 1)[0] for f in src.glob('*.png')} - {'base'})
    masters, out = ROOT / 'art/castles', ROOT / 'src/assets/castles'
    masters.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    for name in names:
        ims = [skin(src, name, t) for t in TEAMS]
        w, h = ims[0].size
        sheet = Image.new('RGBA', (2 * w + GAP, h), (0, 0, 0, 0))
        for i, (t, im) in enumerate(zip(TEAMS, ims)):
            im.save(masters / f'{name}_{t}.png')
            sheet.paste(im, (i * (w + GAP), 0))
        f = out / f'{name}.webp'
        sheet.save(f, 'WEBP', quality=90, alpha_quality=100, method=6)
        print(name, ims[0].size, f'{f.stat().st_size / 1024:.1f} KB')


if __name__ == '__main__':
    main()
