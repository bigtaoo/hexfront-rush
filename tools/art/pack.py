"""Packs every processed sprite (art/<group>/out/*.png) into the atlas pages the game loads:
src/assets/atlas-<n>.webp and atlas-<n>.json, n = 0, 1, ... (Pixi spritesheet format each; frame
names are the file stems: militia_blue, base_red, oak, ... and are unique across the pages). The
game (src/view/atlasPages.ts) picks up every page by its name, so a new page needs no code (D153).
usage: python tools/art/pack.py [--quality 90] [--max-h 4096] [--soon adept,...] [--late breaker,colossus,drake,ogre]
Three tiers, each starting pages of its own: the first pages hold what the menu draws (buildings,
props, the castle guards, the tutorial hand); the SOON troops (the six small ones) and the LATE
ones (the four big ones) come after, and the game loads them behind the menu (meta.first is false
on them, src/view/art.ts), the soon pages first. Each page also gets atlas-<n>-half.webp, the same page at half size,
for a phone short of memory (same json: the game reads it at resolution 0.5).
Shelf packing, tallest first, PAD transparent pixels around each frame so linear filtering and
mipmaps at the overview zoom do not bleed a neighbour in. Every frame goes in trimmed to its
opaque pixels and carries the canvas it was cut from (`trimmed` / `spriteSourceSize` /
`sourceSize`), which Pixi puts back: a cycle shares one canvas so the piece neither slides nor
resizes between frames (tools/art3d/sprite.py), and the empty margin that buys - the fallen
troop's canvas is twice as wide as the one it stands in - costs no atlas pixels. A texture pixel is 1 / PPU view units
(sprites.py TEX_K x the 38 px hex radius its TARGET heights are drawn against); the view reads
sizes straight from the frame heights."""
import argparse
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
# "ui" is the interface art drawn on the canvas rather than in the DOM (the tutorial hand):
# it rides the atlas so it needs no second request and no loading race, while art/ui/src ->
# public/ui/icons stays the route for anything an <img> shows (art/STYLE.md).
GROUPS = ("units", "buildings", "props", "ui")
# Each page is one texture, and a GL ES 3.0 phone is only promised 4096 px on a side - plenty of
# low-end Android reports exactly that, and a sheet over the cap cannot be uploaded at all (a blank
# game, not a slow one). So BOTH sides of every page stay inside 4096: the width is fixed at it
# (2048 stacked the frames 5128 px high), and once a page's rows would pass MAX_H the shelves go
# on in a new page (D153; until then the one sheet was full, 44 px left, and a new troop needs
# 270-640 rows). A page is cut to the rows it uses, so a second page costs only what is on it.
# Non-power-of-two is fine: Pixi 8 is WebGL2 / WebGPU only, and its batcher binds several textures
# at once, so the pages still draw in one call. `--max-h` lower than 4096 forces more pages, to
# try the multi-page path without any new art.
WIDTH = 4096
MAX_H = 4096
# even, and every slot rounded to even, so each frame starts on an even pixel and its edges fall on
# whole pixels of the half-size page too
PAD = 4
# The troops whose frames wait for pages of their own (by the name before the first "_"). The menu
# draws a demo match's board - buildings, props, the castle guards - and the troops were 85% of the
# pixels on the page it waited for: 1.5 MB before the menu, of which it drew a sixth. So the five
# small troops (SOON, with the healer since D266) and the big ones (LATE: the breaker, the colossus,
# the drake and the ogre, over half the atlas's pixels) come in behind the menu, the small ones first; a match waits for all (boot.ts
# artGate), a demo troop that walks out earlier shows nothing until its page is in.
SOON = ("adept", "bowman", "healer", "militia", "shield", "slinger")
LATE = ("breaker", "colossus", "drake", "ogre")
# The one troop the menu draws (the castle guards), so it rides the first page. Every other troop
# in art/units must be in SOON or LATE: one left out would land on the first page unnoticed and
# hold the menu back for its frames, so the pack stops instead.
FIRST = ("guard",)


def shelves(items: list, max_h: int) -> list[list[tuple]]:
    """Shelf packing, tallest first: a shelf's first frame is its tallest, so whether the shelf fits
    on this page is known the moment it is opened."""
    pages: list[list[tuple]] = [[]]
    x = y = shelf = 0
    for name, im, box, src in items:
        w, h = im.width + PAD * 2, im.height + PAD * 2
        w, h = w + w % 2, h + h % 2
        if h > max_h or w > WIDTH:
            raise SystemExit(f"{name} is {im.width}x{im.height}, more than a page holds")
        if x + w > WIDTH:
            x, y, shelf = 0, y + shelf, 0
        if y + h > max_h:
            pages.append([])
            x = y = shelf = 0
        pages[-1].append((name, im, box, src, x + PAD, y + PAD))
        x += w
        shelf = max(shelf, h)
    return [p for p in pages if p]


def late_index(pages: dict[int, dict]) -> dict:
    """What the game knows of the late pages before their tables are in (src/view/lateFrames.ts):
    `pages` is page number -> its json. It says so little because the troops are all alike; one that
    is not stops the pack here rather than show up as a troop that is not drawn."""
    troops, tags = {}, {}
    for n in sorted(pages):
        for name, f in pages[n]["frames"].items():
            troop, team, *rest = name.split("_", 2)
            tag = "_" + rest[0] if rest else ""
            tags.setdefault((troop, team), set()).add(tag)
            src, box = f["sourceSize"], f["spriteSourceSize"]
            t = troops.setdefault(troop, {"pages": [], "size": [src["w"], src["h"]]})
            if t["size"] != [src["w"], src["h"]]:
                raise SystemExit(f"{name}: its canvas is not its troop's {t['size']}")
            if n not in t["pages"]:
                t["pages"].append(n)
            if not tag:
                still = [box["x"], box["y"], box["w"], box["h"]]
                if t.setdefault("still", still) != still:
                    raise SystemExit(f"{name}: its still stands elsewhere than the other team's")
                t["pages"].remove(n)
                t["pages"].insert(0, n)
    all_tags = sorted(set().union(*tags.values())) if tags else []
    for (troop, team), has in tags.items():
        if sorted(has) != all_tags:
            raise SystemExit(f"{troop}_{team} lacks {', '.join(sorted(set(all_tags) - has))}, which another troop has")
    for troop in troops:
        if {team for k, team in tags if k == troop} != {"blue", "red"}:
            raise SystemExit(f"{troop} is not there in both colours")
    return {"pages": sorted(pages), "tags": all_tags, "troops": dict(sorted(troops.items()))}


def pack(quality: int, max_h: int, soon: tuple[str, ...] = SOON, late: tuple[str, ...] = LATE) -> None:
    items = []
    unplaced = set()
    for g in GROUPS:
        for p in sorted((ROOT / "art" / g / "out").glob("*.png")):
            if g == "units" and p.stem.split("_")[0] not in (*FIRST, *soon, *late):
                unplaced.add(p.stem.split("_")[0])
                continue
            im = Image.open(p).convert("RGBA")
            box = im.getchannel("A").getbbox() or (0, 0, im.width, im.height)
            # only a troop's frames go by its name's tier: a prop or a building that shares a
            # troop's name ("shield") stays on the first page
            t = 0 if g != "units" else 2 if p.stem.split("_")[0] in late else 1 if p.stem.split("_")[0] in soon else 0
            items.append((p.stem, im.crop(box), box, im.size, t))
    if unplaced:
        raise SystemExit(f"troops in no tier: {', '.join(sorted(unplaced))} - add them to SOON or LATE (or --soon / --late)")
    items.sort(key=lambda t: (-t[1].height, t[0]))
    tier = lambda n: shelves([t[:4] for t in items if t[4] == n], max_h)
    first = tier(0)
    pages = first + tier(1) + tier(2)
    out = ROOT / "src" / "assets"
    out.mkdir(exist_ok=True)
    # last pack's pages (and the single sheet from before D153) go: a stale page left behind would
    # be loaded too and hand out a frame twice
    for old in [*out.glob("atlas-*.webp"), *out.glob("atlas-*.json"), out / "atlas.webp", out / "atlas.json"]:
        old.unlink(missing_ok=True)
    total = 0
    late_pages = {}
    for n, page in enumerate(pages):
        height = max(py + im.height + PAD for _n, im, _b, _s, _x, py in page)
        # The height is rounded to a multiple of four, not to a power of two: mipmaps work on any
        # size in WebGL2, and the power-of-two rule would have paid for 8192 rows, half of them empty
        # (~85 MB of texture memory on a phone instead of ~47).
        ph = (height + 3) // 4 * 4
        sheet = Image.new("RGBA", (WIDTH, ph), (0, 0, 0, 0))
        frames = {}
        for name, im, box, src, px, py in page:
            sheet.paste(im, (px, py))
            frames[name] = {
                "frame": {"x": px, "y": py, "w": im.width, "h": im.height},
                "rotated": False,
                "trimmed": (im.width, im.height) != src,
                "spriteSourceSize": {"x": box[0], "y": box[1], "w": im.width, "h": im.height},
                "sourceSize": {"w": src[0], "h": src[1]},
            }
        sheet.save(out / f"atlas-{n}.webp", "WEBP", quality=quality, method=6, alpha_quality=100)
        # the half page is filtered premultiplied, as the GPU would: straight colour under a clear
        # pixel would bleed a dark rim into every edge
        half = sheet.convert("RGBa").resize((WIDTH // 2, ph // 2), Image.BOX).convert("RGBA")
        half.save(out / f"atlas-{n}-half.webp", "WEBP", quality=quality, method=6, alpha_quality=100)
        meta = {"frames": frames, "meta": {"image": f"atlas-{n}.webp", "format": "RGBA8888",
                                           "size": {"w": WIDTH, "h": ph}, "scale": "1", "first": n < len(first)}}
        (out / f"atlas-{n}.json").write_text(json.dumps(meta, separators=(",", ":")), encoding="utf-8")
        if n >= len(first):
            late_pages[n] = meta
        kb = (out / f"atlas-{n}.webp").stat().st_size // 1024
        hkb = (out / f"atlas-{n}-half.webp").stat().st_size // 1024
        total += kb
        when = "first" if n < len(first) else "late"
        print(f"page {n} ({when}): {len(page)} frames, {WIDTH}x{ph} (used {height}), {max_h - height} px left, atlas-{n}.webp {kb} KB, half {hkb} KB")
    (out / "lateFrames.json").write_text(json.dumps(late_index(late_pages), separators=(",", ":")), encoding="utf-8")
    print(f"{len(items)} frames on {len(pages)} page(s), {total} KB")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    # 90, not 96: swept over the whole sheet, 96 -> 90 costs 0.2/255 of mean error at the size a
    # troop is actually drawn (a third of the texture on a 1x screen) and saves a quarter of the
    # file - 2225 KB -> 1632 KB, which is how the topple's 54 extra frames fit under what the
    # atlas weighed before them. Alpha stays lossless (alpha_quality 100).
    ap.add_argument("--quality", type=int, default=90)
    ap.add_argument("--max-h", type=int, default=MAX_H)
    ap.add_argument("--soon", default=",".join(SOON), help="troops on the pages loaded right after the menu ('' for none)")
    ap.add_argument("--late", default=",".join(LATE), help="troops on the pages loaded after those ('' for none)")
    a = ap.parse_args()
    names = lambda v: tuple(n for n in v.split(",") if n)
    pack(a.quality, a.max_h, names(a.soon), names(a.late))
