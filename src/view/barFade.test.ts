import { describe, expect, it } from 'vitest';
import { BAR_FADE, BAR_HOLD, barAlpha } from './barFade';

describe('a health bar shows while its troop is being fought (D313)', () => {
  it('never at full health', () => {
    expect(barAlpha(1, 0)).toBe(0);
  });
  it('fully for BAR_HOLD seconds after a hit, then fades out over BAR_FADE', () => {
    expect(barAlpha(0.5, 0)).toBe(1);
    expect(barAlpha(0.5, BAR_HOLD)).toBe(1);
    expect(barAlpha(0.5, BAR_HOLD + BAR_FADE / 2)).toBeCloseTo(0.5);
    expect(barAlpha(0.5, BAR_HOLD + BAR_FADE)).toBe(0);
    expect(barAlpha(0.5, 1000)).toBe(0);
  });
});
