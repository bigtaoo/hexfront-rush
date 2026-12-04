import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../sim/fixed';
import { FLASH_GAP_S, FlashGate } from './flashGate';

const GAP = Math.round(FLASH_GAP_S * TICK_RATE);

/** How many flashes start over `ticks` ticks for a piece hit every `every` ticks. */
function starts(every: number, ticks: number): number {
  const g = new FlashGate();
  let n = 0, prev = 0, hitT = -1000;
  for (let t = 0; t < ticks; t++) {
    if (t % every === 0) hitT = t;
    const k = g.at(t, hitT, 0);
    if (k === 1 && prev !== 1) n++;
    prev = k;
  }
  return n;
}

describe('flash gate', () => {
  it('flashes on the first hit', () => {
    const g = new FlashGate();
    expect(g.at(0, -1000, 0)).toBe(0);
    expect(g.at(50, 50, 0)).toBe(1);
  });

  it('does not restart the flash for hits inside the gap', () => {
    const g = new FlashGate();
    g.at(10, 10, 0);
    const fading = g.at(12, 10, 0);
    expect(g.at(12, 12, 0)).toBe(fading);
    expect(g.at(10 + GAP, 10 + GAP, 0)).toBe(1);
  });

  it('a piece hit every 3 ticks for 10 s blinks about once per gap, not 100 times', () => {
    const n = starts(3, 10 * TICK_RATE);
    expect(n).toBeLessThanOrEqual(Math.ceil((10 * TICK_RATE) / GAP));
    expect(n).toBeGreaterThan(10 / FLASH_GAP_S / 2);
  });

  it('takes an earlier hit as it is (a replay sought backwards)', () => {
    const g = new FlashGate();
    g.at(100, 100, 0);
    expect(g.at(40, 40, 0)).toBe(1);
  });
});
