"""Where each troop turns: the point its sprite has to hang on, as a place across its still.

usage: blender -b -P tools/art3d/axis.py
Writes art/units/axis.json: for every troop, the world origin's place across the still's own
span on screen, -0.5 at its left edge, 0 at its middle, +0.5 at its right.

The board mirrors a troop to face the other way, and a mirror turns about the sprite's anchor.
toys.py turns the model about the world origin, which is where the model stands (its feet, and the
axis a head-on figure is symmetrical about). sprite.py used to centre a troop's canvas on the
still's opaque box instead, and a troop carries its weapon out in front, so that box sits forward of
the feet - a quarter of the guard's width, a sixth of the adept's. Every mirror then threw the
figure across by twice that, on one frame (D170). sprite.py and recentre.py read this file and put
the origin in the middle of the canvas, so the anchor is the foot again.

The value is pure geometry: the still is built and posed exactly as toys.py renders it, and the
camera's right is world x (toys.extent), so it does not depend on the camera's scale or film.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import toys                                                                  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'art' / 'units' / 'axis.json'


def main():
    axis = {}
    for name in sorted(toys.UNITS):
        toys.assemble(name, 'blue', None, 0)
        x0, x1, _y0, _y1 = toys.extent(toys.UNIT_ELEV)
        axis[name] = round((0.0 - (x0 + x1) / 2) / (x1 - x0), 4)
        print(name, axis[name], flush=True)
    OUT.write_text(json.dumps(axis, indent=1) + '\n', encoding='utf-8')
    print('wrote', OUT)


main()
