// The barracks draw (D263): within a rarity each kind comes up in proportion to its draw weight,
// the same seed draws the same troops, and every kind of the tier can come up.

import { describe, expect, it } from 'vitest';
import { Engine } from './engine';
import { UNITS, UNITS_BY_RARITY } from './rules';

const world = (seed = 7) => new Engine({ seed, aiBlue: false, aiRed: false });

describe('the barracks draw', () => {
  it('follows the draw weights within each rarity', () => {
    const e = world();
    const N = 22000;
    for (let r = 0; r < UNITS_BY_RARITY.length; r++) {
      const kinds = UNITS_BY_RARITY[r]!;
      const total = kinds.reduce((s, k) => s + UNITS[k].draw, 0);
      const seen = new Map<string, number>();
      for (let k = 0; k < N; k++) {
        const u = e.muster.pickUnit(r);
        seen.set(u, (seen.get(u) ?? 0) + 1);
      }
      expect([...seen.keys()].sort()).toEqual([...kinds].sort());
      for (const k of kinds) expect(Math.abs(seen.get(k)! / N - UNITS[k].draw / total), k).toBeLessThan(0.015);
    }
  });

  it('draws the same troops from the same seed', () => {
    const a = world(11), b = world(11);
    for (let k = 0; k < 200; k++) expect(a.muster.pickUnit(k % 4)).toBe(b.muster.pickUnit(k % 4));
  });

  it('gives the two support troops a smaller share than the rest of their tier', () => {
    expect(UNITS.healer.draw).toBeLessThan(UNITS.bowman.draw);
    expect(UNITS.breaker.draw).toBeLessThan(UNITS.ogre.draw);
  });
});
