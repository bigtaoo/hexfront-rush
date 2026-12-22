// What a building brings at a level. The table is stood in for by one of the test's own, with halves
// and tenths in it: the calibration must be free to change the real one without a test having to follow.

import { describe, expect, it, vi } from 'vitest';
import { BUILDINGS } from '../core/metaState';

vi.mock('../core/economy/city', () => ({
  CITY_ECONOMY: {
    plans: [], crowns: [], steps: [5, 12, 20],
    castle: { hp: 2.5, guard: [10, 10, 40] },
    mine: { income: 0.4, gold: [15, 30, 50] },
    tower: { dmg: 3, towers: [0, 1, 2] },
    barracks: { hp: 0.5, rarity: [-1, 0, 1] },
  },
}));
const { each, gainOf, milestones, nextMilestone, NONE } = await import('./gains');

describe('what a level brings', () => {
  it('nothing at the first', () => {
    for (const b of BUILDINGS) expect(gainOf(b, 1)).toEqual({ level: 0, step: NONE[b] });
  });

  it('so much for each after it, fractions whole to the eye', () => {
    expect(BUILDINGS.map(each)).toEqual([2.5, 0.4, 3, 0.5]);
    expect([2, 4, 8, 30].map((lv) => gainOf('mine', lv).level)).toEqual([0.4, 1.2, 2.8, 11.6]);
    expect([2, 3, 30].map((lv) => gainOf('barracks', lv).level)).toEqual([0.5, 1, 14.5]);
  });

  it('a step\'s from its own level on, the whole of it and not on top of the last', () => {
    expect([4, 5, 11, 12, 19, 20, 30].map((lv) => gainOf('mine', lv).step)).toEqual([0, 15, 15, 30, 30, 50, 50]);
    expect([5, 12, 20].map((lv) => gainOf('barracks', lv).step)).toEqual([-1, 0, 1]);
  });
});

describe('the milestones', () => {
  it('are the steps that change something', () => {
    expect(milestones('mine')).toEqual([{ at: 5, value: 15 }, { at: 12, value: 30 }, { at: 20, value: 50 }]);
    // nothing yet at the first
    expect(milestones('tower')).toEqual([{ at: 12, value: 1 }, { at: 20, value: 2 }]);
    expect(milestones('barracks')).toEqual([{ at: 12, value: 0 }, { at: 20, value: 1 }]);
    // the same again at the second
    expect(milestones('castle')).toEqual([{ at: 5, value: 10 }, { at: 20, value: 40 }]);
  });

  it('the next one is above the level, and there is none after the last', () => {
    expect([1, 4, 5, 12, 19, 20, 30].map((lv) => nextMilestone('tower', lv)?.at ?? null)).toEqual([12, 12, 12, 20, 20, null, null]);
  });
});
