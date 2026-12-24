// Where and as what the view draws the traits' events (D605, D606): the sim sends a kind and a
// place, and a kind the tables miss would fall back to a plain hit without a word.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FP } from '../sim/fixed';
import { PROJ } from '../sim/rules';
import type { SimEvent } from '../sim/types';
import { EventFx } from './eventFx';
import { fxRouter } from './fxRouter';

const played: { name: string; x: number; y: number; scale?: number }[] = [];
const layer = { emit: (name: string, x: number, y: number, o?: { scale?: number }) => played.push({ name, x, y, scale: o?.scale }) };

/** A board seen from blue's side (turn 1) or red's (-1), with the lift only red needs (camera.ts). */
function seen(turn: 1 | -1, e: Partial<SimEvent>): (typeof played)[number] {
  const cam = { view: (x: number, y: number) => ({ x: (x / FP) * turn, y: (y / FP) * turn }), liftX: () => 0, liftY: (dy: number) => (turn < 0 ? -2 * Math.abs(dy) : 0) };
  const fx = new EventFx(cam as never, {} as never, {} as never, {} as never, {} as never);
  fx.on(e as SimEvent, null, 1, 0);
  expect(played).toHaveLength(1);
  return played[0]!;
}

describe('the traits\' events', () => {
  const was = fxRouter.current;
  beforeEach(() => { played.length = 0; fxRouter.current = layer as never; });
  afterEach(() => { fxRouter.current = was; });

  it('a stopped blow shows at the shield, over the feet, from either side of the board', () => {
    expect(PROJ.aimDy).not.toBe(0);
    for (const turn of [1, -1] as const) {
      played.length = 0;
      const p = seen(turn, { type: 'hit', kind: 'block', x: 2 * FP, y: 3 * FP });
      expect(p.name).toBe('hitBlock');
      expect(p.x).toBeCloseTo(2 * turn);
      expect(3 * turn - p.y, `side ${turn}`).toBeCloseTo(0.5);
    }
  });

  it('each splash has its own look, as wide as what it hurt', () => {
    const want: Record<string, string> = { rise: 'splashRise', fire: 'splashFire', fall: 'splashFall', sweep: 'splashSweep', tower: 'splashTower', orb: 'splash' };
    for (const [kind, name] of Object.entries(want)) {
      played.length = 0;
      const p = seen(1, { type: 'ring', kind, x: 0, y: 0, r: 2 * FP } as Partial<SimEvent>);
      expect(p.name, kind).toBe(name);
      expect(p.scale, kind).toBeCloseTo(4);
    }
  });
});
