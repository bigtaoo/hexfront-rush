import { describe, expect, it } from 'vitest';
import { simPace } from './tickLoop';

// One pace for the sim and the view (tickLoop.ts): matchLoop.ts steps the sim at it and the renderer runs
// the effects at it, so a 4x replay's damage numbers live as many ticks as at 1x instead of piling up.

describe('sim pace', () => {
  it('is real time in a plain match', () => {
    expect(simPace('solo', 1, 1, 0)).toBe(1);
  });

  it('follows the replay speed, and only in a replay', () => {
    expect(simPace('watch', 4, 1, 0)).toBe(4);
    expect(simPace('watch', 0, 1, 0)).toBe(0);
    expect(simPace('solo', 4, 1, 0)).toBe(1);
  });

  it('follows the dev speed and the online catch-up together', () => {
    expect(simPace('solo', 1, 2, 0)).toBe(2);
    expect(simPace('online', 1, 1, 100)).toBe(2);
    expect(simPace('watch', 2, 3, 0)).toBe(6);
  });
});
