"""Which icons of the interface have no picture yet, and which pictures no name on the list.

  python tools/art3d/iconmissing.py            names the missing ones; exit code 1 if there are any

Reads the frozen list (src/app/meta/ui/iconList.ts) as text, so it needs neither node nor Blender.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = (ROOT / 'src/app/meta/ui/iconList.ts').read_text(encoding='utf8')
HAVE = {p.stem for p in (ROOT / 'src/app/meta/ui/icons').glob('*.webp')}


def names():
    """Every name on the list, the numbered series counted out."""
    single, series = SRC.split('export const ICON_SERIES', 1)
    single = single.split('export const ICONS', 1)[1]
    out = re.findall(r"^\s+'?(\w+)'?:\s*icon\(", single, re.M)
    lists = dict(re.findall(r'const (\w+)\s*(?::[^=]+)?=\s*(\[[^\]]*\])', SRC))
    body = series.split('type SeriesName', 1)[0]
    for key, start, what in re.findall(r"^\s+(\w+):\s*\{\s*use:\s*'\w+',\s*from:\s*(\d+),\s*names:\s*(\[[^\]]*\]|\w+)", body, re.M):
        n = len(re.findall(r"'[^']*'", what if what[0] == '[' else lists[what]))
        out += [f'{key}_{i + int(start)}' for i in range(n)]
    return out


if __name__ == '__main__':
    want = names()
    gone = [n for n in want if n not in HAVE]
    extra = sorted(HAVE - set(want))
    print(f'{len(want)} names, {len(HAVE)} pictures, {len(gone)} missing')
    for n in gone:
        print('  -', n)
    if extra:
        print('not on the list:', ' '.join(extra))
    sys.exit(1 if gone or extra else 0)
