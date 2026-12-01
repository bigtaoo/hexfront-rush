// The rarity ring under an epic or legendary troop (unitView.ts). bdfea50 rewrote it as
// circle(0, 0, 1, _, color, s): a whole tile across and a stroke as wide as the troop, so every
// epic and legendary piece stood in a fat purple or gold crescent (D142). This pins its shape:
// a thin oval lying flat on the ground, a hair wider than the base plate it rings.

import { describe, expect, it } from 'vitest';
import { RING_RX, RING_RY, RING_W } from './unitView';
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
