import { describe, expect, it } from 'vitest';
import { FRONT_K, KEEP_K, PER_COST, PriceSpots } from './priceSpots';

const pick = (sp: PriceSpots, cards: [tile: number, cost: number, d2: number, front: boolean][]): number[] => {
  sp.begin();
  for (const c of cards) sp.offer(...c);
  sp.pick();
  return [...sp.lit].sort((a, b) => a - b);
};

describe('only the cards nearest the middle print their price (D311)', () => {
  it('picks PER_COST cards of each price, the nearest ones', () => {
    expect(PER_COST).toBe(2);
    const sp = new PriceSpots();
    const got = pick(sp, [
      [1, 35, 1, false], [2, 35, 4, false], [3, 35, 9, false], [4, 35, 16, false],
      [5, 50, 25, false], [6, 100, 36, false], [7, 100, 2, false], [8, 100, 49, false],
    ]);
    expect(got).toEqual([1, 2, 5, 6, 7]);
  });

  it('a card on open ground counts as nearer: the front wins over the own back yard', () => {
    expect(FRONT_K).toBeLessThan(1);
    const sp = new PriceSpots();
    expect(pick(sp, [[1, 35, 4, false], [2, 35, 5, false], [3, 35, 6, true]])).toEqual([1, 3]);
  });

  it('a card that printed last frame keeps it against one only a little nearer', () => {
    expect(KEEP_K).toBeLessThan(1);
    const sp = new PriceSpots();
    expect(pick(sp, [[1, 35, 4, false], [2, 35, 5, false], [3, 35, 6, false]])).toEqual([1, 2]);
    // the camera drifts: tile 3 is now a touch nearer than tile 2, which still keeps its number
    expect(pick(sp, [[1, 35, 4, false], [2, 35, 5, false], [3, 35, 4.8, false]])).toEqual([1, 2]);
    // ...until it is clearly nearer
    expect(pick(sp, [[1, 35, 4, false], [2, 35, 5, false], [3, 35, 1, false]])).toEqual([1, 3]);
  });

  it('takes as many cards as a board holds, and nothing is left over from the last frame', () => {
    const sp = new PriceSpots();
    const many: [number, number, number, boolean][] = [];
    for (let i = 0; i < 300; i++) many.push([i, 35 + (i % 3) * 15, i, false]);
    expect(pick(sp, many)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(pick(sp, [])).toEqual([]);
  });
});
