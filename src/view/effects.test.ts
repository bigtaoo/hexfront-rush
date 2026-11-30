import { describe, expect, it } from 'vitest';
import { PROJ } from '../sim/rules';
import type { Projectile } from '../sim/types';
import { flightHeight, hurryOldest } from './effects';

// A big fight used to put six rising labels over the board at once -- damage, gold, "taken", a
// guard going down -- and none of them could be read. The field now carries a few at a time, and
// it is the oldest that leaves early: what just happened is always the more interesting of the two.

const list = (n: number) => Array.from({ length: n }, () => ({ rush: null as number | null }));

describe('the field\'s rising labels', () => {
  it('leaves a short list alone', () => {
    const l = list(5);
    hurryOldest(l, 5, 0.22);
    expect(l.every((e) => e.rush === null)).toBe(true);
  });

  it('hurries the oldest off, not the newest', () => {
    const l = list(8);
    hurryOldest(l, 5, 0.22);
    expect(l.map((e) => e.rush)).toEqual([0.22, 0.22, 0.22, null, null, null, null, null]);
  });

  it('does not restart a label that is already on its way out', () => {
    const l = list(7);
    hurryOldest(l, 5, 0.22);
    l[0]!.rush = 0.05;
    hurryOldest(l, 5, 0.22);
    expect(l[0]!.rush).toBe(0.05);
  });
});

describe('how high a projectile flies (D139)', () => {
  // 10 steps of 100 from a launch at y = -300 (launchDy over the shooter at 0) towards a target whose
  // aim point is 1000 further on
  const at = (life: number, x: number, px: number): Projectile =>
    ({ x, y: 0, px, py: 0, tx: 1000, ty: 0, speed: 100, life }) as unknown as Projectile;

  it('leaves at launchDy and arrives at aimDy', () => {
    expect(flightHeight(at(PROJ.life, 0, 0), 0)).toBe(PROJ.launchDy);
    expect(flightHeight(at(PROJ.life - 10, 1000, 900), 1)).toBe(PROJ.aimDy);
  });

  it('is half way between them half way there, between two ticks too', () => {
    const mid = (PROJ.launchDy + PROJ.aimDy) / 2;
    expect(flightHeight(at(PROJ.life - 5, 500, 400), 1)).toBeCloseTo(mid, 10);
    expect(flightHeight(at(PROJ.life - 6, 600, 500), 0)).toBeCloseTo(mid, 10);
  });
});
