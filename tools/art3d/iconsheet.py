"""An overview sheet of finished icons: each at its own size and at 40 px (cards and banners at the
size the interface shows them), on parchment and on walnut.

  python tools/art3d/iconsheet.py [--big=128] <out.png> name [name ...]     (a name may hold a *; a path is
                                                                 taken as it is: the older icons)
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
DIR = ROOT / 'src' / 'app' / 'meta' / 'ui' / 'icons'
LIGHT, DARK = (239, 222, 180), (74, 47, 29)


def main():
    args = sys.argv[1:]
    big = next((int(a[6:]) for a in args if a.startswith('--big=')), 128)
    out, *names = [a for a in args if not a.startswith('--')]
    files = []
    for n in names:
        files += [Path(n)] if n.endswith('.webp') else sorted(DIR.glob(f'{n}.webp'))
    ims = [(f.stem, Image.open(f).convert('RGBA')) for f in files]
    cw = max(int(im.width * big / im.height) for _, im in ims) + 12
    cw = max(cw, 100)
    ch = 2 * (big + 8) + 52 + 14
    cols = max(1, min(len(ims), 1560 // cw))
    rows = -(-len(ims) // cols)
    sheet = Image.new('RGB', (cols * cw, rows * ch), (24, 18, 14))
    d = ImageDraw.Draw(sheet)
    for i, (name, im) in enumerate(ims):
        x, y = i % cols * cw, i // cols * ch
        w = int(im.width * big / im.height)
        b = im.resize((w, big), Image.LANCZOS) if im.height != big else im
        small = im.resize((max(1, int(im.width * 40 / im.height)), 40), Image.LANCZOS)
        for k, bg in enumerate((LIGHT, DARK)):
            y0 = y + k * (big + 8)
            sheet.paste(bg, (x, y0, x + cw - 2, y0 + big + 8))
            sheet.paste(b, (x + (cw - w) // 2, y0 + 4), b)
            x1 = x + k * (cw // 2)
            y1 = y + 2 * (big + 8)
            sheet.paste(bg, (x1, y1, x1 + cw // 2 - (2 if k else 0), y1 + 50))
            sheet.paste(small, (x1 + (cw // 2 - small.width) // 2, y1 + 5), small)
        d.text((x + 4, y + ch - 13), name, fill=(230, 210, 170))
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out)


if __name__ == '__main__':
    main()
