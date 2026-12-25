import { describe, expect, it } from 'vitest';
import { installCanvas } from '../test/canvasFakes';
import { FRAMES } from './atlasPages';
import '../test/atlasTables'; // every page's table, the late ones' too
import { PPU, TILE_FOOT } from './art';
import { BADGE_R, badgeSpot, bldScale, BLD_BOX } from './buildingView';
import { CARD_BOX } from './offers';
import { SQUASH } from './viewConst';

// A building's badge -- the disc that shows what it makes, with the ring that fills toward the
// next coin or troop -- sits at the building's feet. On a barracks or a mine that is empty ground.
// On the castle it was not: the castle is the widest picture on the board and its gate is exactly
// what the middle of it is built around, so the coin and its ring were stamped across the arch,
// over the one part of the sprite the eye reads as a door. It stands at the castle's right-hand
// foot now. These hold that apart from two ways of undoing it: putting it back in the middle, and
// pushing it so far out that it hangs over the neighbouring tile's offer card. The mine's feet were
// not empty either: its cart stands there, and the badge hid it, tipping and all (D146); it wears
// the badge at its right-hand foot too, held clear of every frame of the cart. Nor were a barracks'
// feet: its door is there, and the badge covered the half of it that swings (D147).

installCanvas();
/** Half a tile's width in view units (a hex is 1.73 across). */
const HALF_TILE = 0.866;
/** Half the gate's width in view units, measured off the castle picture as drawn (1.35 wide). */
const GATE_HALF = 0.2;
/** How far apart two rows of hexes are, and the lane of bare ground to leave between two
 *  buildings. Where the card on a tile one row up reaches to comes from offers.ts itself
 *  (CARD_BOX), so these tests cannot drift from the card they are measuring against. */
const ROW = 1.5 * SQUASH, LANE = 0.35;
/** The badge's outer edge: the disc with its dark rim, and the ring drawn just outside it. */
const OUTER = BADGE_R + 0.06;
/** A frame's size in view units as the renderer sees it. artW/artH read Texture.width, which Pixi
 *  takes from `orig` -- the untrimmed canvas it restores from sourceSize -- while frame.w/h is the
 *  opaque box pack.py cropped to. 301 of the 315 frames are trimmed, so reading frame.w here would
 *  measure a box bldScale is never handed; the buildings only happen to be packed tight today. */
type AtlasFrame = {
  frame: { w: number; h: number };
  spriteSourceSize: { x: number; y: number; w: number; h: number };
  sourceSize: { w: number; h: number };
};
function box(f: { frame: { w: number; h: number }; sourceSize?: { w: number; h: number } }) {
  const s = f.sourceSize ?? f.frame;
  return { w: s.w / PPU, h: s.h / PPU };
}
/** The buildings in the atlas, by their drawn size in view units (tools/art3d packs them at PPU). */
const CAST = Object.entries(FRAMES)
  .filter(([n]) => /^(base|barracks[1-4]|mine|tower)_(blue|red)$/.test(n))
  .map(([n, f]) => {
    const { w, h } = box(f);
    const k = bldScale(n.split('_')[0]!.replace(/[1-4]$/, ''), w, h);
    return { name: n, base: n.startsWith('base'), w: w * k, h: h * k };
  });

describe("a building's badge", () => {
  it('stands off the castle gate', () => {
    const at = badgeSpot('base');
    expect(at.x - BADGE_R).toBeGreaterThan(GATE_HALF);
  });

  it("stays on the castle's own tile", () => {
    expect(badgeSpot('base').x + OUTER).toBeLessThan(HALF_TILE);
  });

  it('stands at the same height on every building that wears one', () => {
    expect(badgeSpot('base').y).toBe(badgeSpot('mine').y);
    expect(badgeSpot('base').y).toBe(badgeSpot('barracks').y);
  });

  /** How far the badge, with its ring, stays from a moving part: the nearest point of each frame's
   *  opaque box, in view units, against the badge's centre, less the badge's outer radius. */
  function clearance(type: string, still: string, parts: string[]) {
    const frames = FRAMES as Record<string, AtlasFrame>;
    const at = badgeSpot(type);
    const { w, h } = box(frames[still]!);
    const k = bldScale(type, w, h);
    return parts.map((name) => {
      const f = frames[name]!;
      expect(f, name).toBeDefined();
      const s = f.spriteSourceSize, src = f.sourceSize;
      // the frame's opaque box in view units: anchored at the middle of its foot, like the picture
      const x0 = (s.x / src.w - 0.5) * w * k, x1 = ((s.x + s.w) / src.w - 0.5) * w * k;
      const y0 = TILE_FOOT - (1 - s.y / src.h) * h * k, y1 = TILE_FOOT - (1 - (s.y + s.h) / src.h) * h * k;
      const nx = Math.max(x0, Math.min(at.x, x1)), ny = Math.max(y0, Math.min(at.y, y1));
      return { name, gap: Math.hypot(at.x - nx, at.y - ny) - OUTER };
    });
  }

  it("stands clear of the mine's cart, level or tipped, and on the mine's own tile", () => {
    expect(badgeSpot('mine').x + OUTER).toBeLessThan(HALF_TILE);
    for (const side of ['blue', 'red']) {
      const parts = [0, 1, 2].map((i) => `mine_${side}_p${i}`);
      for (const { name, gap } of clearance('mine', `mine_${side}`, parts)) expect(gap, name).toBeGreaterThan(0);
    }
  });

  it("stands clear of a barracks' door, shut or open, on every tier, and on its own tile", () => {
    expect(badgeSpot('barracks').x + OUTER).toBeLessThan(HALF_TILE);
    for (let tier = 1; tier <= 4; tier++) {
      for (const side of ['blue', 'red']) {
        // the open frames' boxes take in the doorway itself, so they cover the shut door too
        const parts = [0, 1, 2].map((i) => `barracks${tier}_${side}_o${i}`);
        for (const { name, gap } of clearance('barracks', `barracks${tier}_${side}`, parts)) expect(gap, name).toBeGreaterThan(0);
      }
    }
  });
});

describe('how big a building is drawn', () => {
  it('has every building in the atlas', () => {
    // 7 pictures (castle, four barracks, mine, tower) per side
    expect(CAST.length).toBe(14);
  });

  it('keeps every ordinary building clear of the card one row up', () => {
    // The rule is on the constant, not on whatever the cast measures today: a picture of height H
    // tops out at TILE_FOOT - H, and the card one row up reaches down to -ROW + CARD_BOX.bottom.
    expect(TILE_FOOT - BLD_BOX.h).toBeGreaterThanOrEqual(-ROW + CARD_BOX.bottom);
    // What the art can still break is the clamp: four of the seven pictures are tall enough that
    // bldScale clips them to exactly BLD_H, so checking their own tops against the line above
    // would only compare BLD_H with itself -- on five frames it lands on it to the last bit.
    for (const b of CAST) if (!b.base) expect(b.h, b.name).toBeLessThanOrEqual(BLD_BOX.h + 1e-9);
  });

  it("lets the castle stand into the card's margin but never over its face", () => {
    // The castle is the one picture that breaks the rule above, because at this model's
    // proportions nothing shorter than 1.87 still comes out the widest building on its side. It
    // goes 0.50 behind the card's bottom edge, on 0.31 of its width (the two up-diagonal
    // neighbours sit at +/-0.866). What it may not reach is the face: the symbol row, and the
    // price -- which is only safe because offers.ts lifts a price row into offers.tags, over the
    // buildings (renderer.ts), whenever anything stands on the tile below it (coveredBelow). That
    // is the one thing this test depends on and cannot see: offers.test.ts pins it.
    for (const b of CAST) {
      if (!b.base) continue;
      expect(TILE_FOOT - b.h, b.name).toBeGreaterThanOrEqual(-ROW + CARD_BOX.glyphY);
    }
    expect(TILE_FOOT - BLD_BOX.baseH).toBeGreaterThanOrEqual(-ROW + CARD_BOX.glyphY);
  });

  it('leaves a lane of ground between two buildings side by side', () => {
    // neighbours sit 1.73 apart; a building wider than that reaches into the next one
    expect(BLD_BOX.w).toBeLessThanOrEqual(1.732 - LANE);
    expect(BLD_BOX.baseW).toBeLessThanOrEqual(1.732 - LANE);
    for (const b of CAST) expect(b.w, b.name).toBeLessThan(1.732 - LANE);
  });

  it('draws the castle as the biggest thing on the board', () => {
    // what the old per-picture box fit broke: fitting by total height punished the one picture
    // that carries a flag, so the castle came out narrower than a one-room hut
    for (const b of CAST) {
      if (b.base) continue;
      const castle = CAST.find((c) => c.name === `base_${b.name.split('_')[1]}`)!;
      expect(castle.w, b.name).toBeGreaterThan(b.w);
      expect(castle.h, b.name).toBeGreaterThan(b.h);
    }
  });
});
