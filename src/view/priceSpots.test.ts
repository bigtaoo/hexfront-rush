import { describe, expect, it } from 'vitest';
import { FRONT_K, KEEP_K, NEAR, PER_KIND, PriceSpots, RING_KEEP } from './priceSpots';

const pick = (sp: PriceSpots, cards: [tile: number, kind: number, d2: number, front: boolean][]): number[] => {
  sp.begin();
  for (const c of cards) sp.offer(...c);
  sp.pick();
  return [...sp.lit].sort((a, b) => a - b);
};

/** A squared distance just past the ring, plus `k`. */
const far = (k: number): number => (NEAR * RING_KEEP + 0.2) ** 2 + k;

describe('which cards print their price (D311, D342)', () => {
  it('every card in reach inside the ring prints it, whatever its kind', () => {
    expect(NEAR).toBeGreaterThanOrEqual(2);
    expect(NEAR).toBeLessThanOrEqual(3);
    const sp = new PriceSpots();
    const ring: [number, number, number, boolean][] = [];
    for (let i = 0; i < 12; i++) ring.push([i, 2, (i / 12) * NEAR * NEAR, false]);
    expect(pick(sp, ring)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('past the ring, PER_KIND cards of each kind, the nearest ones', () => {
    expect(PER_KIND).toBe(2);
    const sp = new PriceSpots();
    const got = pick(sp, [
      [1, 5, far(1), false], [2, 5, far(4), false], [3, 5, far(9), false], [4, 5, far(16), false],
      [5, 2, far(25), false], [6, 3, far(36), false], [7, 3, far(2), false], [8, 3, far(49), false],
    ]);
    expect(got).toEqual([1, 2, 5, 6, 7]);
  });

  it('two kinds at one price keep two numbers each: a tower does not take the 100 barracks’ (D342)', () => {
    // tower (1) and the 100 barracks (3) both cost 100; D311 picked two between them
    const sp = new PriceSpots();
    const got = pick(sp, [[1, 1, far(1), false], [2, 1, far(2), false], [3, 3, far(3), false], [4, 3, far(4), false]]);
    expect(got).toEqual([1, 2, 3, 4]);
  });

  it('the ring’s cards do not use up their kind’s picks beyond it', () => {
    const sp = new PriceSpots();
    expect(pick(sp, [[1, 2, 1, false], [2, 2, 2, false], [3, 2, far(1), false], [4, 2, far(2), false], [5, 2, far(3), false]]))
      .toEqual([1, 2, 3, 4]);
  });

  it('a card on open ground counts as nearer: the front wins over the own back yard', () => {
    expect(FRONT_K).toBeLessThan(1);
    const sp = new PriceSpots();
    expect(pick(sp, [[1, 5, far(4), false], [2, 5, far(5), false], [3, 5, far(6), true]])).toEqual([1, 3]);
  });

  it('a card that printed last frame keeps it against one only a little nearer', () => {
    expect(KEEP_K).toBeLessThan(1);
    const sp = new PriceSpots();
    // all well past the ring, so only the kind's picks decide
    const d = far(0) * 3;
    expect(pick(sp, [[1, 5, d * 1.0, false], [2, 5, d * 1.25, false], [3, 5, d * 1.5, false]])).toEqual([1, 2]);
    // the camera drifts: tile 3 is now a touch nearer than tile 2, which still keeps its number
    expect(pick(sp, [[1, 5, d * 1.0, false], [2, 5, d * 1.25, false], [3, 5, d * 1.2, false]])).toEqual([1, 2]);
    // ...until it is clearly nearer
    expect(pick(sp, [[1, 5, d * 1.0, false], [2, 5, d * 1.25, false], [3, 5, d * 0.5, false]])).toEqual([1, 3]);
  });

  it('a card at the ring’s edge does not blink as the camera drifts across it', () => {
    const sp = new PriceSpots();
    const edge = NEAR * NEAR;
    // inside: printed; then two more of its kind come nearer beyond the ring...
    expect(pick(sp, [[1, 5, edge * 0.98, false]])).toEqual([1]);
    // ...and it drifts a little out: still inside the ring by its hysteresis
    expect(RING_KEEP).toBeGreaterThan(1);
    expect(RING_KEEP).toBeLessThan(1 / KEEP_K);
    expect(pick(sp, [[1, 5, edge * 1.2, false], [2, 5, far(0), false], [3, 5, far(0.1), false]])).toEqual([1, 2, 3]);
    // a card that was not lit is outside at that distance: it takes one of its kind's two picks
    expect(pick(new PriceSpots(), [[1, 5, edge * 1.2, false], [2, 5, far(0), false], [3, 5, far(0.1), false]])).toEqual([1, 2]);
  });

  it('takes as many cards as a board holds, and nothing is left over from the last frame', () => {
    const sp = new PriceSpots();
    const many: [number, number, number, boolean][] = [];
    for (let i = 0; i < 300; i++) many.push([i, i % 3, far(i), false]);
    expect(pick(sp, many)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(pick(sp, [])).toEqual([]);
  });
});
