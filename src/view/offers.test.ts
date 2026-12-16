import { describe, expect, it } from 'vitest';
import { Engine } from '../sim/engine';
import { TEAM_BLUE, TEAM_RED } from '../sim/rules';
import { installCanvas } from '../test/canvasFakes';
import { Camera } from './camera';
import { CardCover } from './cardCover';
import { rgbOf } from './color';
import { cardDim, cardUp, DIM_PRICE, DIM_TINT, DOT_K, DOT_TINT, priceFull, priceLook } from './offers';
import { SKINS } from './skins';
import { COL } from './viewConst';

installCanvas();

// The price under an offer's symbol is the one number a player reads while deciding, and it has
// been wrong in four directions. First a dull clay (#b9a487) on the plaque's own cream, unreadable
// (D70). Then a strong rust red -- readable, but on a board where most prices are out of reach it
// painted the map in the one colour the eye cannot ignore (D83). Then a carved brown, which read
// cleanly and said nothing at all (D84). All three were arguments about how far an unpayable price
// should step back, and all three were answers to a problem the plaque itself created: a dark
// number cut into a wooden card, over a board already full of wooden cards.
//
// The reference game (D:/new/ref) has no card: a cream symbol, a coin and a number, straight on the
// ground, and an out-of-reach price is simply red -- full strength, same dark outline as every
// other number. Half its board is red at once and it still reads, because the board is flat and
// nothing else on it is red. So these pin what is left: bright is what you can buy, red is what you
// cannot, nothing dims, and the red is never the red team's. See DECISIONS.md D87.

const hsv = (hex: string): { h: number; s: number; v: number } => {
  const [r, g, b] = rgbOf(hex).map((c) => c / 255) as [number, number, number];
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) {
    if (mx === r) h = 60 * (((g - b) / d + 6) % 6);
    else if (mx === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  return { h, s: mx === 0 ? 0 : d / mx, v: mx };
};
const lum = (hex: string): number => {
  const ch = rgbOf(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
};

/** Every tile top the price can land on. */
const GROUND = SKINS.flatMap((sk) => sk.top.flatMap((pair) => [...pair]));

describe('an offer price', () => {
  it('keeps the affordable one bright and the rest red, both at full strength', () => {
    const rich = priceLook(100, 55);
    const poor = priceLook(54, 55);
    expect(rich.tint).toBe('#ffffff');
    expect(rich.afford).toBe(true);
    expect(poor.afford).toBe(false);
    // THE invariant: the bright side is the one the player can act on. If this ever flips back, a
    // board of prices nobody can pay becomes the loudest thing on screen again.
    expect(lum(rich.tint)).toBeGreaterThan(lum(poor.tint));
    // exactly affordable is affordable
    expect(priceLook(55, 55).tint).toBe(rich.tint);
    // and the look says nothing else: no fade, no dimmed coin, no rim to light (D87). A price you
    // cannot meet is still a price you have to read.
    expect(Object.keys(poor).sort()).toEqual(['afford', 'tint']);
  });

  it('paints the unpayable price a red no ground of ours wears', () => {
    const poor = priceLook(0, 55).tint;
    const p = hsv(poor);
    // a true red, not a warm brown, and the loudest colour in the frame after the border lines:
    // its contrast against a red desert is only 1.4, so it is the digits' own dark outline that
    // carries it -- what this pins is that it never reads as a patch of sand
    expect(p.h).toBeLessThan(15);
    expect(p.v).toBeGreaterThan(0.9);
    for (const c of GROUND) {
      expect(p.s - hsv(c).s, c).toBeGreaterThan(0.15);
    }
  });

  it("says it in red without ever wearing the red team's own colour", () => {
    const poor = priceLook(0, 1).tint;
    // a price is never read as a team mark: both of the team's tones are darker and duller
    expect(poor).not.toBe(COL.red);
    expect(poor).not.toBe(COL.redDark);
    expect(lum(poor)).toBeGreaterThan(lum(COL.redDark));
  });
});

// A price the player cannot pay yet rides in the layer UNDER the troops, so a soldier walking over
// a card hides a number nobody is deciding on (offers.ts CardView). That layer is under the
// buildings too, and a building never walks on: a castle on the tile one row down would cover the
// price of the card above it for the whole match -- and an unpayable price is exactly the one the
// player is saving towards. `CardCover.below` is what keeps the row up in that case.
describe('what can cover a price row', () => {
  const board = (local: number): { eng: Engine; cam: Camera } => {
    const eng = new Engine({ seed: 7, aiBlue: false, aiRed: false });
    const cam = new Camera();
    cam.resize(390, 844);
    cam.setView(eng, local);
    return { eng, cam };
  };
  /** A tile whose six neighbours are all bare, so the test sets the only thing standing near it. */
  const clearTile = (eng: Engine): number =>
    eng.tiles.find((t) => t.nb.length === 6 && !t.obst && !t.bld
      && t.nb.every((j) => !eng.tiles[j]!.obst && !eng.tiles[j]!.bld))!.i;

  it('is only what stands on the row below, never a neighbour beside it', () => {
    const { eng, cam } = board(TEAM_BLUE);
    const i = clearTile(eng);
    expect(new CardCover(eng, cam).below(i)).toBe(false);
    const y = cam.tv[i]!.y;
    const below = eng.tiles[i]!.nb.filter((j) => cam.tv[j]!.y > y);
    const beside = eng.tiles[i]!.nb.filter((j) => cam.tv[j]!.y === y);
    // a pointy-top hex has two neighbours a row down and two straight across
    expect(below).toHaveLength(2);
    expect(beside).toHaveLength(2);
    // a building 1.73 to the side cannot reach digits in the middle of this tile, so it does not
    // count; one a row down tops out inside the price row, so it does
    for (const j of beside) {
      eng.tiles[j]!.bld = 1;
      expect(new CardCover(eng, cam).below(i), `beside ${j}`).toBe(false);
      eng.tiles[j]!.bld = 0;
    }
    for (const j of below) {
      eng.tiles[j]!.bld = 1;
      expect(new CardCover(eng, cam).below(i), `below ${j}`).toBe(true);
      eng.tiles[j]!.bld = 0;
      // a tree is as tall as a barracks and hides a price just as well
      eng.tiles[j]!.obst = 'tree';
      expect(new CardCover(eng, cam).below(i), `tree ${j}`).toBe(true);
      eng.tiles[j]!.obst = '';
    }
    expect(new CardCover(eng, cam).below(i)).toBe(false);
  });

  it('reads "below" off the drawn board, so it holds for the red player too', () => {
    // the red side's view is a coordinate remap of the same map (camera.ts), so the tile that is a
    // row down for blue is a row UP for red -- and nothing there can cover anything
    const blue = board(TEAM_BLUE), red = board(TEAM_RED);
    const i = clearTile(blue.eng);
    const j = blue.eng.tiles[i]!.nb.find((k) => blue.cam.tv[k]!.y > blue.cam.tv[i]!.y)!;
    blue.eng.tiles[j]!.bld = 1;
    red.eng.tiles[j]!.bld = 1;
    expect(new CardCover(blue.eng, blue.cam).below(i)).toBe(true);
    expect(new CardCover(red.eng, red.cam).below(i)).toBe(false);
  });
});

// ui-fix B: a ring of red prices around the own castle read as clutter, so those step back. D165:
// they step back by colour, never by alpha (a see-through stamp over a soldier or the board read as
// a ghost), and the one invariant stays: what the player can buy is the bright one wherever it lies.
describe('how a card steps back', () => {
  it('dims only an unpayable card on the own land, never one that can be bought', () => {
    expect(cardDim(true, false)).toBe(true);
    expect(cardDim(true, true)).toBe(false);
    // on neutral ground the price being saved towards keeps full colour (D87)
    expect(cardDim(false, false)).toBe(false);
    expect(cardDim(false, true)).toBe(false);
  });

  it('dims by a darker colour that still reads against the board', () => {
    const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const t = DIM_TINT;
    const tl = lum((t >> 16) & 255, (t >> 8) & 255, t & 255);
    // darker than the cream face, but not sunk into the ink rim
    expect(tl).toBeLessThan(200);
    expect(tl).toBeGreaterThan(110);
    // the dim price is a red still, quieter than the bright one
    const [r, g] = rgbOf(DIM_PRICE);
    expect(r).toBeGreaterThan(g + 60);
    expect(r).toBeLessThan(0xf2);
  });

  it('puts a card under a figure, never behind a building below it', () => {
    // an unpayable card with nothing tall below lies under the troops
    expect(cardUp(false, false, false, false)).toBe(false);
    // a payable one rides over them, until a figure stands on it or reaches up from below
    expect(cardUp(true, false, false, false)).toBe(true);
    expect(cardUp(true, false, true, true)).toBe(false);
    expect(cardUp(true, false, false, true)).toBe(false);
    // a building below keeps it over, also while a soldier leaves that barracks or the guard stands
    // by that castle (under, the building hid it as long as one stood there)
    expect(cardUp(false, true, false, false)).toBe(true);
    expect(cardUp(false, true, false, true)).toBe(true);
    expect(cardUp(true, true, false, true)).toBe(true);
    // a figure on the card's own tile has it under, building below or not
    expect(cardUp(false, true, true, true)).toBe(false);
  });

  it('counts a soldier on the tile or on one drawn just below it', () => {
    const eng = new Engine({ seed: 7, aiBlue: false, aiRed: false });
    const cam = new Camera();
    cam.resize(390, 844);
    cam.setView(eng, TEAM_BLUE);
    const i = eng.tiles.find((t) => t.nb.length === 6)!.i;
    const y = cam.tv[i]!.y;
    const below = eng.tiles[i]!.nb.find((j) => cam.tv[j]!.y > y)!;
    const above = eng.tiles[i]!.nb.find((j) => cam.tv[j]!.y < y)!;
    expect(new CardCover(eng, cam).unitOver(new Set(), i)).toBe(false);
    expect(new CardCover(eng, cam).unitOver(new Set([i]), i)).toBe(true);
    expect(new CardCover(eng, cam).unitOver(new Set([below]), i)).toBe(true);
    expect(new CardCover(eng, cam).unitOver(new Set([above]), i)).toBe(false);
  });
});

describe('a price out of reach folds to a dot (D212)', () => {
  it('prints the number only while it can be paid, or while its card is flipping', () => {
    expect(priceFull(true, false, true)).toBe(true);
    expect(priceFull(false, false, true)).toBe(false);
    expect(priceFull(false, true, false)).toBe(true);
    expect(priceFull(true, true, false)).toBe(true);
  });

  it('follows the gold: the same card unfolds the moment the gold meets its price', () => {
    expect(priceFull(priceLook(99, 100).afford, false, true)).toBe(false);
    expect(priceFull(priceLook(100, 100).afford, false, true)).toBe(true);
  });

  it('a price in reach away from the picked spots folds too (D311)', () => {
    expect(priceFull(true, false, false)).toBe(false);
  });

  it('the dot is a smaller, grey coin: neither the price colour nor a team colour', () => {
    expect(DOT_K).toBeGreaterThan(0.3);
    expect(DOT_K).toBeLessThan(0.8);
    const r = (DOT_TINT >> 16) & 255, g = (DOT_TINT >> 8) & 255, b = DOT_TINT & 255;
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(24);
  });
});
