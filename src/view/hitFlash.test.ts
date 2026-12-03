import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../sim/fixed';
import { HIT_FLASH } from '../sim/rules';
import { FLASH_S, hitFlash } from './hitFlash';

// The hit flash fades quickly instead of switching off after HIT_FLASH ticks (hitFlash.ts).

describe('hit flash', () => {
  it('is full the moment of the hit and gone by FLASH_S', () => {
    expect(hitFlash(10, 10, 0)).toBe(1);
    const end = Math.ceil(FLASH_S * TICK_RATE);
    expect(hitFlash(10 + end, 10, 0)).toBe(0);
    expect(hitFlash(9, 10, 0)).toBe(0); // before the hit (a replay sought back)
  });

  it('fades smoothly between ticks, never rising, fast at first', () => {
    let last = 2;
    for (let i = 0; i <= 60; i++) {
      const k = hitFlash(10, 10, i * 0.1);
      expect(k).toBeLessThanOrEqual(last);
      last = k;
    }
    // easeIn on what is left: a third of the way through, under half
    expect(hitFlash(10, 10, (FLASH_S * TICK_RATE) / 3)).toBeLessThan(0.5);
  });

  it('is no longer an on/off light: half way through the old flash it is partly faded', () => {
    const k = hitFlash(10 + Math.floor(HIT_FLASH / 2), 10, 0);
    expect(k).toBeGreaterThan(0.05);
    expect(k).toBeLessThan(0.95);
  });
});
