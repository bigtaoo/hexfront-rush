import { describe, expect, it } from 'vitest';
import { BIG_TIERS, KING, SMALL_TIERS, TIERS, nextBig, tierOf } from './tierTable';

describe('the tier table', () => {
  it('has as many small tiers in every big one below king as it says', () => {
    for (const big of BIG_TIERS) expect(TIERS.filter((t) => t.big === big).length).toBe(big === 'king' ? 1 : SMALL_TIERS);
    for (const t of TIERS) expect(BIG_TIERS[Math.floor(t.rank / SMALL_TIERS)]).toBe(t.big);
  });

  it('names the steps down to I, and the big tier after', () => {
    expect([0, 1, 2, 3, KING].map((r) => tierOf(r).step)).toEqual([3, 2, 1, 3, 0]);
    expect([0, 2, 3, KING - 1, KING].map((r) => nextBig(r).rank)).toEqual([3, 3, 6, KING, KING]);
  });
});
