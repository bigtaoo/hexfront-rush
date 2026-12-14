// The rising labels' plate (floatTag.ts, D214): every label stands on the same dark ink, so its own
// colour reads on snow, sand, grass and on red or blue ground alike.

import { describe, expect, it } from 'vitest';
import { FLOAT_INK, PLATE_FILL, PLATE_H, PLATE_PAD, plateW } from './floatTag';

const alphaOf = (rgba: string): number => Number(rgba.match(/rgba\([^)]*,\s*([\d.]+)\)/)![1]);
const rgbOf = (rgba: string): number[] => rgba.match(/\d+/g)!.slice(0, 3).map(Number);

describe('a rising label', () => {
  it('has an outline that is ink, not a see-through shadow', () => {
    expect(alphaOf(FLOAT_INK)).toBeGreaterThanOrEqual(0.9);
    expect(Math.max(...rgbOf(FLOAT_INK))).toBeLessThan(40);
  });

  it('stands on a dark plate that hides most of the board under it', () => {
    expect(alphaOf(PLATE_FILL)).toBeGreaterThanOrEqual(0.55);
    expect(alphaOf(PLATE_FILL)).toBeLessThan(0.85); // it is a plate, not a hole in the board
    expect(Math.max(...rgbOf(PLATE_FILL))).toBeLessThan(40);
  });

  it('the plate holds the words with a margin and comes in a few shared widths', () => {
    expect(PLATE_H).toBeGreaterThan(1);
    const h = 0.42;
    for (const w of [0.3, 0.91, 1.7, 2.52]) {
      const pw = plateW(w, h);
      expect(pw).toBeGreaterThanOrEqual(w + 2 * PLATE_PAD * h);
      expect(pw).toBeLessThan(w + 2 * PLATE_PAD * h + 0.051);
      expect(Math.abs(pw / 0.05 - Math.round(pw / 0.05))).toBeLessThan(1e-9);
    }
  });
});
