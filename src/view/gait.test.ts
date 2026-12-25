// The six-frame strike (bdfea50): `_a0` is the guard a troop holds between blows, `_a1.._a5` the
// blow itself, timed by STRIKE_T. art.ts asks the atlas for `_a5` alone and from then on asks for
// every one of the six; a name the atlas lacks falls back to the still without a word, so a piece
// re-rendered with a frame missing would freeze mid-swing -- and one re-rendered without `_a5`
// would quietly go back to the old four. So the roster comes from the game, not from the atlas.
// And the table's spacing is the point of it: a frame gone in 40 ms is not read at all.

import { describe, expect, it } from 'vitest';
import { FRAMES } from './atlasPages';
import '../test/atlasTables'; // every page's table, the late ones' too
import { UNIT_KEYS } from '../sim/rules';
import { STRIKE_FRAMES, STRIKE_S, STRIKE_T } from './gait';

const NAMES = new Set(Object.keys(FRAMES));
/** Every piece that fights on the board, the castle guard too, on both sides. */
const PIECES = [...UNIT_KEYS, 'guard'].flatMap((k) => [`${k}_blue`, `${k}_red`]);
/** `<piece>_<side>_a<i>`, the strike frames the atlas carries. */
const STRIKE_NAME = /^(.+_(?:blue|red))_a(\d+)$/;

describe('the six-frame strike', () => {
  it('is in the atlas whole, for every piece on both sides', () => {
    for (const base of PIECES) for (let i = 0; i < STRIKE_FRAMES; i++) expect(NAMES.has(`${base}_a${i}`), `${base}_a${i}`).toBe(true);
  });

  it('has no strike frame for a piece the game does not know, nor past the sixth', () => {
    for (const n of NAMES) {
      if (!/_a\d+$/.test(n)) continue;
      const m = STRIKE_NAME.exec(n);
      expect(m, n).not.toBeNull();
      expect(PIECES.includes(m![1]!), n).toBe(true);
      expect(Number(m![2]), n).toBeLessThan(STRIKE_FRAMES);
    }
  });

  it('plays the five action frames in order, ending at STRIKE_S', () => {
    // `_a0` is held, not timed: the table times `_a1.._a5`
    expect(STRIKE_T.length).toBe(STRIKE_FRAMES - 1);
    expect(STRIKE_T[STRIKE_T.length - 1]).toBe(STRIKE_S);
    for (let i = 1; i < STRIKE_T.length; i++) expect(STRIKE_T[i]!).toBeGreaterThan(STRIKE_T[i - 1]!);
  });

  it('holds every frame long enough to be seen, the cock and the hit longer than the lift before them', () => {
    const held = STRIKE_T.map((t, i) => t - (i ? STRIKE_T[i - 1]! : 0));
    for (const [i, h] of held.entries()) expect(h, `_a${i + 1}`).toBeGreaterThanOrEqual(0.04);
    // the wind-up is _a1 (the lift), _a2 (the cock) and _a3 (the hit): the cock and the hit are the
    // two poses an eye reads a blow from. _a4 and _a5 are the follow-through, held longer still.
    expect(held[1]!).toBeGreaterThan(held[0]!);
    expect(held[2]!).toBeGreaterThan(held[0]!);
  });
});
