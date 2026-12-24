import { describe, expect, it } from 'vitest';
import { EXPED_ECONOMY as E } from '../core/economy/exped';
import { KING, tierOf } from '../core/tierTable';
import { foeBase } from './foeBase';

describe('what the rivals of an expedition go by', () => {
  it('is the tier’s base, or `own` percent of the player’s power, up to the top tier’s', () => {
    expect(foeBase(1840, 1500)).toBe(1840);
    for (const own of [1100, 1800, 3230, E.strong.from]) expect(foeBase(1000, own)).toBeCloseTo((own * E.own) / 100);
    // nobody the arena still has a tier for is on the steeper part
    expect(E.strong.from).toBeGreaterThanOrEqual(tierOf(KING).base);
  });

  it('goes up with the player’s power, with no step anywhere, to `strong.own` percent and no further (D611)', () => {
    const pct = (own: number): number => (100 * foeBase(1000, own)) / own;
    for (let own = 1100; own <= 9000; own += 20) {
      expect(pct(own + 20)).toBeGreaterThanOrEqual(pct(own) - 1e-9);
      expect(pct(own + 20) - pct(own)).toBeLessThan(0.2);
    }
    expect(pct(E.strong.to)).toBeCloseTo(E.strong.own);
    expect(pct(9000)).toBeCloseTo(E.strong.own);
  });
});
