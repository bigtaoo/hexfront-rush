import { afterEach, describe, expect, it } from 'vitest';
import { PROJ } from '../sim/rules';
import type { Projectile } from '../sim/types';
import { installCanvas } from '../test/canvasFakes';
import { EffectLayer, flightHeight, floatBox, floaterAlpha, hurryOldest, launchPoint } from './effects';
import type { LiveBox } from './floatLayout';
import { setFxLevel } from './fx';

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
    // the first state drawn: fired and moved one step in the same tick (updateProjectiles runs
    // after whatever shot it), so life is already one down and px is still the launch point
    expect(flightHeight(at(PROJ.life - 1, 100, 0), 0)).toBe(PROJ.launchDy);
    expect(flightHeight(at(PROJ.life - 1, 100, 0), 1)).toBeCloseTo(PROJ.launchDy + (PROJ.aimDy - PROJ.launchDy) * 0.1, 10);
    expect(flightHeight(at(PROJ.life - 10, 1000, 900), 1)).toBe(PROJ.aimDy);
  });

  it('only comes down while it homes on a target walking away', () => {
    // the target backs off by a troop's step each tick; a shot is far faster than any troop (the
    // fastest walks 1 tile/s, about 1.7 hex radii, the slowest shot flies 10 radii/s), so the share
    // flown still grows and the height falls
    const step = 20; // over the fastest troop's step against the slowest shot's 100
    let last = Infinity;
    for (let k = 1; k <= 9; k++) {
      const pr = { x: k * 100, y: 0, px: (k - 1) * 100, py: 0, tx: 1000 + k * step, ty: 0, speed: 100, life: PROJ.life - k } as unknown as Projectile;
      const h = flightHeight(pr, 1);
      expect(h).toBeLessThan(last);
      last = h;
    }
  });

  it('is half way between them half way there, between two ticks too', () => {
    const mid = (PROJ.launchDy + PROJ.aimDy) / 2;
    expect(flightHeight(at(PROJ.life - 5, 500, 400), 1)).toBeCloseTo(mid, 10);
    expect(flightHeight(at(PROJ.life - 6, 600, 500), 0)).toBeCloseTo(mid, 10);
  });
});

describe('where a muzzle flash goes (D140)', () => {
  const at = (life: number, x: number, px: number): Projectile =>
    ({ x, y: 0, px, py: 0, tx: 1000, ty: 0, speed: 100, life }) as unknown as Projectile;

  it('is the launch point, not where the shot is when first drawn', () => {
    // first state: px is still the launch point, and so is what launchPoint gives at any alpha
    expect(launchPoint(at(PROJ.life - 1, 100, 0), 0)).toEqual({ x: 0, y: 0 });
    expect(launchPoint(at(PROJ.life - 1, 100, 0), 0.7).x).toBeCloseTo(0, 10);
    // first seen a tick late (a dropped frame): backed off two steps' worth along the path
    expect(launchPoint(at(PROJ.life - 2, 200, 100), 0.5).x).toBeCloseTo(0, 10);
  });

  it('backs off along the direction of the last step', () => {
    const pr = { x: 60, y: 80, px: 0, py: 0, tx: 600, ty: 800, speed: 100, life: PROJ.life - 1 } as unknown as Projectile;
    const l = launchPoint(pr, 1);
    expect(l.x).toBeCloseTo(0, 10);
    expect(l.y).toBeCloseTo(0, 10);
  });
});

describe('a label\'s fade', () => {
  it('holds for the first half of its life and fades on easeIn after', () => {
    expect(floaterAlpha(0, 1.2, null)).toBe(1);
    expect(floaterAlpha(0.6, 1.2, null)).toBe(1);
    // easeIn: half way through the fade still more than half there
    expect(floaterAlpha(0.9, 1.2, null)).toBeGreaterThan(0.5);
    expect(floaterAlpha(1.2, 1.2, null)).toBe(0);
  });

  it('runs out with its hurried exit, smoothly', () => {
    expect(floaterAlpha(0.1, 1.2, 0.22)).toBeCloseTo(1, 9);
    expect(floaterAlpha(0.1, 1.2, 0.11)).toBeGreaterThan(0.5);
    expect(floaterAlpha(0.1, 1.2, 0)).toBe(0);
  });
});

describe('a burst of dots', () => {
  installCanvas();
  afterEach(() => setFxLevel('high'));
  const count = (level: 'high' | 'low' | 'saver', n: number) => {
    setFxLevel(level);
    const fx = new EffectLayer();
    fx.burst(0, 0, '#fff', n);
    return (fx as unknown as { parts: unknown[] }).parts.length;
  };

  it('is scaled by the quality level like every picture effect', () => {
    expect(count('high', 20)).toBe(20);
    expect(count('low', 20)).toBe(Math.round(20 * 0.6));
    expect(count('saver', 20)).toBe(Math.round(20 * 0.35));
  });
});

describe('a label\'s box for the layout', () => {
  it('is wider for longer words and keyed by them', () => {
    installCanvas();
    const fx = new EffectLayer();
    fx.floater(1, 2, '+5', '#fff');
    fx.floater(1, 2, 'Guard down!', '#fff', 3);
    const out: LiveBox[] = [];
    fx.floatBoxes(out);
    expect(out.map((b) => b.key)).toEqual(['+5', 'Guard down!']);
    expect(out[1]!.w).toBeGreaterThan(out[0]!.w);
    expect(out[1]!.pri).toBe(3);
    expect(floatBox('+5').h).toBe(out[0]!.h);
    // sent off: it no longer stands in anyone's way
    out[0]!.evict();
    const again: LiveBox[] = [];
    fx.floatBoxes(again);
    expect(again.map((b) => b.key)).toEqual(['Guard down!']);
  });
});
