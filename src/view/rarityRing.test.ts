// The rarity ring under an epic or legendary troop (unitView.ts). bdfea50 rewrote it as
// circle(0, 0, 1, _, color, s): a whole tile across and a stroke as wide as the troop, so every
// epic and legendary piece stood in a fat purple or gold crescent (D142). This pins its shape:
// a thin oval lying flat on the ground, a hair wider than the base plate it rings.

import { describe, expect, it } from 'vitest';
import { RING2_K, RING_RX, RING_RY, RING_W, ringCount, ringStuds } from './unitView';
import { BADGE_R, GEM_D, GEM_R, GEM_STEP, gemCount } from './buildingView';
import { LOOKB_UNIT_K } from './lookB';

describe('the rarity ring', () => {
  it('lies flat on the ground: an oval, not a circle', () => {
    expect(RING_RY / RING_RX).toBeLessThan(0.5);
  });

  it('is a thin line, not a band', () => {
    // in tile units; the troop itself is about one unit across
    expect(RING_W).toBeLessThanOrEqual(0.06);
    expect(RING_W / RING_RY).toBeLessThan(0.2);
  });

  it('hugs the base plate: just outside it, not out at the tile edge', () => {
    const plate = 0.95 * LOOKB_UNIT_K; // unitView's base plate radius per unit of size
    expect(RING_RX).toBeGreaterThan(plate);
    expect(RING_RX).toBeLessThan(plate * 1.15);
  });
});

describe('the rarity rings tell the tier by shape, not hue alone (D211)', () => {
  it('counts up with the tier: common none, rare one, epic two, legendary two with studs', () => {
    expect([0, 1, 2, 3].map(ringCount)).toEqual([0, 1, 2, 2]);
    expect([0, 1, 2, 3].map(ringStuds)).toEqual([false, false, false, true]);
  });

  it('the second ring sits clear of the first, still inside the tile', () => {
    const gap = (RING2_K - 1) * RING_RY; // the narrower axis
    expect(gap).toBeGreaterThan(RING_W * 1.5);
    expect(RING_RX * RING2_K).toBeLessThan(1.4);
  });
});

describe('a barracks shows its tier as a count of gems (D211)', () => {
  it('one gem per tier above common', () => {
    expect([0, 1, 2, 3].map(gemCount)).toEqual([0, 1, 2, 3]);
  });

  it('the gems sit on the rim, apart, and big enough to count from across the board', () => {
    expect(GEM_R).toBeGreaterThan(BADGE_R);
    expect(2 * GEM_R * Math.sin(GEM_STEP / 2)).toBeGreaterThan(2 * GEM_D); // the chord between two
    expect(GEM_D).toBeGreaterThanOrEqual(0.08); // ~2.5 screen px at play zoom, before the 3x of a phone
    expect(GEM_STEP).toBeLessThan(Math.PI / 2); // three stay on the lower half
  });
});
