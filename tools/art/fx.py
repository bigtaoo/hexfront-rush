"""Draws the effect sprites: src/assets/fx.webp + fx.json (Pixi spritesheet format).
usage: python tools/art/fx.py [--preview out.png]

Every effect on the board (src/view/fx.ts, presets in src/view/fxPresets.ts) is a handful of small
pictures thrown, grown, spun and faded by a particle layer. The pictures are drawn here in code and
not rendered in Blender, for two reasons:
- what they are is gradients and noise: a soft light, a puff of dust, a glint. A render of a 3D
  object adds nothing to a 30 px blob, and a formula can be re-tuned and re-drawn in a second;
- they live on their own small sheet, not the art atlas: the atlas pages (atlas-<n>.webp, D153) are
  filled up to the 4096 px a GL ES 3.0 phone is promised (tools/art/pack.py), and these need none of it.

They are all drawn in GREY: the particle layer tints each one (a warm gold light, the ground's own
dust colour, a team's spark), and a tint multiplies, so the white of a light becomes any colour and
the dark rim of a chip or a leaf stays dark under any of them - the same ink edge the rest of the
cast carries (art/STYLE.md). Nothing here is a cold blue-white beam: the colour is the preset's,
and the presets keep to the lamp-lit painted table.

Each shape is drawn at SS times its size and box-filtered down, so the hard edges (chips, leaves)
are antialiased like the sprites and the soft ones carry no banding.

Frames (name: size, what for):
  dot     32      sparks, embers, motes - a soft round with a solid core
  glow    64      light pools, an orb's halo - all falloff, no edge
  star    48      the glint on a chest or a crystal: four long rays, four short
  streak  48x16   a spark in flight, turned along its velocity
  puff0-2 64      dust and smoke: lumpy, lit from the upper left like everything on the table
  wisp    40x64   a rising thread of smoke
  chip0-1 20      wood chips and grit thrown up by a building or a landing, inked rim
  leaf0-1 24x16   a falling leaf, inked rim and a midrib
  flake   20      a snowflake
  ring    128     a shock ring lying on the ground (the layer squashes it with the board)
  hexglow 128     a tile lighting up from its centre (pointy-top, the board's own hex)
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SS = 4
WIDTH = 512
# padding round each frame: the sheet is mipmapped (effects are drawn far under their size at the
# overview zoom) and a neighbour must not bleed in at the smaller levels
PAD = 4
RNG = np.random.default_rng(7)


def grid(w: int, h: int):
    """Pixel-centre coordinates in -1..1 on the long side, at SS times the size."""
    W, H = w * SS, h * SS
    s = max(W, H) / 2
    y, x = np.mgrid[0:H, 0:W].astype(np.float64)
    return (x + 0.5 - W / 2) / s, (y + 0.5 - H / 2) / s


def finish(rgb, a, w: int, h: int) -> Image.Image:
    """Grey + alpha at SS size -> an RGBA frame at its size (alpha-weighted box filter)."""
    a = np.clip(a, 0, 1)
    rgb = np.clip(rgb, 0, 1) if np.ndim(rgb) else np.full_like(a, rgb)
    W, H = w * SS, h * SS
    a4 = a.reshape(H // SS, SS, W // SS, SS)
    c4 = (rgb * a).reshape(H // SS, SS, W // SS, SS)
    am = a4.mean(axis=(1, 3))
    cm = np.where(am > 1e-6, c4.mean(axis=(1, 3)) / np.maximum(am, 1e-6), 1.0)
    out = np.zeros((h, w, 4), np.uint8)
    g = np.clip(cm * 255 + 0.5, 0, 255).astype(np.uint8)
    out[..., 0] = out[..., 1] = out[..., 2] = g
    out[..., 3] = np.clip(am * 255 + 0.5, 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def dot():
    x, y = grid(32, 32)
    r = np.hypot(x, y)
    a = 1 - smooth(0.25, 1.0, r)
    return finish(1.0, a ** 1.4, 32, 32)


def glow():
    x, y = grid(64, 64)
    r = np.hypot(x, y)
    a = np.exp(-(r / 0.42) ** 2) * (1 - smooth(0.8, 1.0, r))
    return finish(1.0, a, 64, 64)


def star():
    x, y = grid(48, 48)
    r = np.hypot(x, y)
    long_ = np.exp(-(y / 0.045) ** 2) * np.clip(1 - np.abs(x), 0, 1) ** 2.2
    long_ = np.maximum(long_, np.exp(-(x / 0.045) ** 2) * np.clip(1 - np.abs(y), 0, 1) ** 2.2)
    u, v = (x + y) / math.sqrt(2), (x - y) / math.sqrt(2)
    short = np.exp(-(v / 0.035) ** 2) * np.clip(1 - np.abs(u) / 0.5, 0, 1) ** 2
    short = np.maximum(short, np.exp(-(u / 0.035) ** 2) * np.clip(1 - np.abs(v) / 0.5, 0, 1) ** 2)
    core = np.exp(-(r / 0.16) ** 2)
    a = np.maximum.reduce([long_, short * 0.7, core])
    return finish(1.0, a, 48, 48)


def streak():
    x, y = grid(48, 16)
    # a capsule along x, brighter and fuller at the head (+x)
    t = np.clip((x + 1) / 2, 0, 1)
    wide = 0.05 + 0.22 * t
    a = np.exp(-(y / wide) ** 2) * smooth(0.0, 0.35, t) * (1 - smooth(0.88, 1.0, t))
    return finish(1.0, a, 48, 16)


def blobs(x, y, n: int, spread: float, rmin: float, rmax: float):
    """A lumpy field: n soft balls scattered round the middle, summed."""
    f = np.zeros_like(x)
    for _ in range(n):
        cx, cy = RNG.normal(0, spread, 2)
        rr = RNG.uniform(rmin, rmax)
        f += np.exp(-(((x - cx) ** 2 + (y - cy) ** 2) / rr ** 2))
    return f


def puff(seed: int):
    global RNG
    RNG = np.random.default_rng(100 + seed)
    x, y = grid(64, 64)
    f = blobs(x, y, 7, 0.2, 0.22, 0.38)
    r = np.hypot(x, y)
    a = smooth(0.35, 1.1, f) * (1 - smooth(0.78, 0.98, r))
    # lit from the upper left: the lumps' upper-left sides catch the lamp
    gx, gy = np.gradient(f)
    shade = 0.86 + 0.6 * (-gx - gy) * SS
    shade = np.clip(shade, 0.62, 1.0)
    return finish(shade, a, 64, 64)


def wisp():
    global RNG
    RNG = np.random.default_rng(31)
    x, y = grid(40, 64)
    f = np.zeros_like(x)
    for i in range(6):
        cy = 0.75 - i * 0.3
        cx = 0.12 * math.sin(i * 1.7)
        f += np.exp(-(((x - cx) / 0.2) ** 2 + ((y - cy) / 0.24) ** 2))
    a = smooth(0.25, 1.0, f) * smooth(-1.0, -0.2, -np.abs(y)) * (0.45 + 0.55 * smooth(-1, 1, y))
    return finish(0.92, a, 40, 64)


def poly_mask(x, y, pts):
    """Inside-test of a convex polygon (counter-clockwise points), with the distance to its edge."""
    d = np.full_like(x, 1e9)
    inside = np.ones_like(x, bool)
    n = len(pts)
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
        ex, ey = x1 - x0, y1 - y0
        L = math.hypot(ex, ey)
        side = ((x - x0) * ey - (y - y0) * ex) / L     # >0 outside for CCW in y-down space
        inside &= side <= 0
        d = np.minimum(d, np.abs(side))
    return inside, d


def chip(kind: int):
    x, y = grid(20, 20)
    if kind == 0:   # a split of wood: a long four-sided shard
        pts = [(-0.85, -0.2), (0.6, -0.55), (0.9, 0.05), (-0.5, 0.45)]
    else:           # a pebble: a rounded six-sided stone
        pts = [(math.cos(a) * rr, math.sin(a) * rr * 0.8) for a, rr in
               zip(np.linspace(0, 2 * math.pi, 7)[:-1] + 0.3, (0.8, 0.7, 0.85, 0.75, 0.8, 0.7))]
    inside, d = poly_mask(x, y, pts)
    ink = 0.16
    a = inside.astype(float)
    shade = np.where(y < (0.15 * x - 0.05), 1.0, 0.72)      # a lit top face and a shaded side
    rgb = np.where(d < ink, 0.22, shade)
    return finish(rgb, a, 20, 20)


def leaf(kind: int):
    x, y = grid(24, 16)
    if kind == 0:   # almond
        a_ = (x / 0.95) ** 2 + (y / (0.42 * (1 - 0.35 * x))) ** 2
    else:           # round, a little blunt at the stem
        a_ = (x / 0.85) ** 2 + (y / 0.55) ** 2
    inside = a_ <= 1
    rim = a_ > 0.62
    rib = (np.abs(y + 0.04 * x) < 0.05) & (x > -0.85) & (x < 0.75)
    rgb = np.where(rim, 0.3, np.where(rib, 0.62, np.where(y < 0, 1.0, 0.84)))
    stem = (np.abs(y) < 0.06) & (x < -0.8) & (x > -1.0)
    a = (inside | stem).astype(float)
    rgb = np.where(stem, 0.3, rgb)
    return finish(rgb, a, 24, 16)


def flake():
    x, y = grid(20, 20)
    r = np.hypot(x, y)
    th = np.arctan2(y, x)
    arm = np.exp(-((np.abs(((th + math.pi / 6) % (math.pi / 3)) - math.pi / 6) * r) / 0.06) ** 2)
    a = np.maximum(arm * (1 - smooth(0.7, 0.95, r)), np.exp(-(r / 0.28) ** 2))
    return finish(1.0, a, 20, 20)


def ring():
    x, y = grid(128, 128)
    r = np.hypot(x, y)
    a = np.exp(-((r - 0.86) / 0.07) ** 2) + 0.35 * np.exp(-((r - 0.72) / 0.14) ** 2)
    a *= 1 - smooth(0.96, 1.0, r)
    return finish(1.0, a, 128, 128)


def hexglow():
    x, y = grid(128, 128)
    # pointy-top hex of circumradius 1: the distance to its edge from the three edge normals
    d = np.zeros_like(x)
    for k in range(3):
        ang = math.radians(k * 60)
        d = np.maximum(d, np.abs(x * math.cos(ang) + y * math.sin(ang)))
    d = d / (math.sqrt(3) / 2)         # 1 on the edge
    fill = 1 - smooth(0.55, 0.98, d)
    rim = np.exp(-((d - 0.86) / 0.08) ** 2) * (1 - smooth(0.94, 1.0, d))
    a = np.clip(0.45 * fill + 0.7 * rim, 0, 1)
    return finish(1.0, a, 128, 128)


def frames():
    return [
        ("dot", dot()), ("glow", glow()), ("star", star()), ("streak", streak()),
        ("puff0", puff(0)), ("puff1", puff(1)), ("puff2", puff(2)), ("wisp", wisp()),
        ("chip0", chip(0)), ("chip1", chip(1)), ("leaf0", leaf(0)), ("leaf1", leaf(1)),
        ("flake", flake()), ("ring", ring()), ("hexglow", hexglow()),
    ]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", help="also write every frame tinted, on the board's colours, to this png")
    args = ap.parse_args()
    items = sorted(frames(), key=lambda t: (-t[1].height, t[0]))
    x = y = shelf = 0
    place = {}
    for name, im in items:
        w, h = im.width + PAD * 2, im.height + PAD * 2
        if x + w > WIDTH:
            x, y, shelf = 0, y + shelf, 0
        place[name] = (x + PAD, y + PAD)
        x += w
        shelf = max(shelf, h)
    height = (y + shelf + 3) // 4 * 4
    sheet = Image.new("RGBA", (WIDTH, height), (0, 0, 0, 0))
    out = {}
    for name, im in items:
        px, py = place[name]
        sheet.paste(im, (px, py))
        out[name] = {"frame": {"x": px, "y": py, "w": im.width, "h": im.height}, "rotated": False,
                     "trimmed": False, "spriteSourceSize": {"x": 0, "y": 0, "w": im.width, "h": im.height},
                     "sourceSize": {"w": im.width, "h": im.height}}
    dst = ROOT / "src" / "assets"
    sheet.save(dst / "fx.webp", lossless=True, quality=100, method=6)
    meta = {"frames": out, "meta": {"image": "fx.webp", "format": "RGBA8888",
                                    "size": {"w": WIDTH, "h": height}, "scale": "1"}}
    (dst / "fx.json").write_text(json.dumps(meta, separators=(",", ":")), encoding="utf-8")
    kb = (dst / "fx.webp").stat().st_size // 1024
    print(f"{len(items)} frames, {WIDTH}x{height}, fx.webp {kb} KB")
    if args.preview:
        # every frame three times its size, on the summer meadow and on sand, tinted warm gold
        bgs = [(50, 112, 94), (214, 190, 140)]
        cell = 2 * 204
        pv = Image.new("RGB", (8 * cell // 2, 4 * cell // 2), (0, 0, 0))
        for bi, bg in enumerate(bgs):
            for i, (name, im) in enumerate(items):
                k = min(3.0, (cell // 2 - 8) / max(im.width, im.height))
                big = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
                tint = np.array(big, float)
                tint[..., 0] *= 1.0
                tint[..., 1] *= 0.86
                tint[..., 2] *= 0.55
                big = Image.fromarray(tint.astype(np.uint8), "RGBA")
                tile = Image.new("RGB", (cell // 2, cell // 2), bg)
                tile.paste(big, ((tile.width - big.width) // 2, (tile.height - big.height) // 2), big)
                pv.paste(tile, ((i % 8) * cell // 2, (bi * 2 + i // 8) * cell // 2))
        pv.save(args.preview)


if __name__ == "__main__":
    main()
