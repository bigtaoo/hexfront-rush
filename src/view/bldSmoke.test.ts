// A hurt building smokes (bldSmoke.ts, D149): not while it is above half hp, a light puff under
// half, darker and more often under a quarter; never more than a puff or so a second; none while
// paused, and none on the battery saver. emitFx is swapped for a spy so the puffs can be counted.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../sim/engine';
import { TEAM_BLUE } from '../sim/rules';
import { installCanvas } from '../test/canvasFakes';
import { TILE_FOOT } from './art';
import { SMOKE, smokeGap, smokeLevel } from './bldSmoke';
import { BuildingView } from './buildingView';
import type { Frame } from './frame';
import { emitFx, setFxLevel } from './fx';
import { FX } from './fxPresets';

vi.mock('./fx', async (orig) => ({ ...(await orig<typeof import('./fx')>()), emitFx: vi.fn() }));

installCanvas();
const spy = vi.mocked(emitFx);
const puffs = (): string[] => spy.mock.calls.map((c) => c[0]).filter((n) => n.startsWith('bldSmoke'));

beforeEach(() => spy.mockClear());
afterEach(() => setFxLevel('high'));

describe('how badly a building smokes', () => {
  it('not at all from full hp down to half, then light, then heavy under a quarter', () => {
    expect(smokeLevel(1)).toBe(0);
    expect(smokeLevel(SMOKE.at)).toBe(0);
    expect(smokeLevel(SMOKE.at - 0.01)).toBe(1);
    expect(smokeLevel(SMOKE.heavyAt)).toBe(1);
    expect(smokeLevel(SMOKE.heavyAt - 0.01)).toBe(2);
    expect(smokeLevel(0.01)).toBe(2);
    // a fallen building is rubble, not a smoking house
    expect(smokeLevel(0)).toBe(0);
    expect(smokeLevel(NaN)).toBe(0);
  });

  it('puffs more often when it burns low, and never in step with its neighbour', () => {
    expect(smokeGap(2, 1)).toBeLessThan(smokeGap(1, 0));
    expect(smokeGap(1, 0)).toBeLessThan(smokeGap(1, 1));
  });

  it('is one soft puff an emit, never opaque: a siege of hurt buildings must not bury the board', () => {
    for (const name of ['bldSmoke', 'bldSmokeHeavy'] as const) {
      const body = FX[name].filter((p) => p.layer === 'air');
      expect(body.length, name).toBe(1);
      expect(body[0]!.n, name).toBe(1);
      expect(body[0]!.tex.every((t) => t.startsWith('puff')), name).toBe(true);
      expect(body[0]!.alpha!, name).toBeLessThanOrEqual(0.75);
      // it ends no wider than the building's chimney stack is tall: a puff, not a cloud
      expect(body[0]!.size[1] * body[0]!.grow!, name).toBeLessThanOrEqual(0.85);
    }
  });
});

describe('a hurt building on the board', () => {
  const view = (type: 'barracks' | 'mine' | 'base', hp: number) => {
    const eng = new Engine({ seed: 5, aiBlue: false, aiRed: false });
    const b = type === 'base'
      ? eng.blds.find((x) => x.type === 'base' && x.team === TEAM_BLUE)!
      : eng.addBuilding(TEAM_BLUE, type, eng.tiles.find((t) => !t.bld && !t.obst)!.i, type === 'barracks' ? { unit: 'militia', rarity: 0 } : null)!;
    b.hp = b.maxhp * hp;
    const bv = new BuildingView(b);
    const frame = (dt: number): Frame =>
      ({ eng, alpha: 0, dt, time: 0, ui: {}, cam: null, vis: { x0: -1e9, x1: 1e9, y0: -1e9, y1: 1e9 }, local: TEAM_BLUE }) as unknown as Frame;
    const run = (s: number, dt = 1 / 60) => {
      for (let t = 0; t < s; t += 1 / 60) bv.update(b, frame(dt));
    };
    return { b, bv, run };
  };

  it('does not smoke while it is whole or only scratched', () => {
    for (const type of ['barracks', 'mine', 'base'] as const) {
      view(type, 1).run(10);
      view(type, 0.6).run(10);
    }
    expect(puffs()).toEqual([]);
  });

  it('smokes about once a second and a bit under half hp, about twice as often under a quarter', () => {
    view('barracks', 0.4).run(30);
    const light = puffs();
    expect(light.every((n) => n === 'bldSmoke')).toBe(true);
    expect(light.length).toBeGreaterThanOrEqual(30 / SMOKE.every[1]);
    expect(light.length).toBeLessThanOrEqual(30 / SMOKE.every[0] + 1);
    spy.mockClear();
    view('barracks', 0.1).run(30);
    const heavy = puffs();
    expect(heavy.every((n) => n === 'bldSmokeHeavy')).toBe(true);
    expect(heavy.length).toBeGreaterThanOrEqual(30 / SMOKE.heavyEvery[1]);
    expect(heavy.length).toBeLessThanOrEqual(30 / SMOKE.heavyEvery[0] + 1);
  });

  it('rises off the upper body of the picture, not off its flags or its foot', () => {
    for (const type of ['barracks', 'mine', 'base'] as const) {
      spy.mockClear();
      const { bv, run } = view(type, 0.1);
      run(20);
      const top = (bv as unknown as { top: number }).top, tall = TILE_FOOT - top;
      const at = spy.mock.calls.filter((c) => c[0].startsWith('bldSmoke'));
      expect(at.length, type).toBeGreaterThan(10);
      for (const [, x, y] of at) {
        // below the top fifth (the flags and the castle's spires), above the lower half (the walls)
        expect(y - bv.root.position.y, type).toBeGreaterThan(top + tall * 0.2);
        expect(y - bv.root.position.y, type).toBeLessThan(TILE_FOOT - tall * 0.5);
        expect(Math.abs(x - bv.root.position.x), type).toBeLessThan(0.45);
      }
    }
  });

  it('does not puff on the frame it is hit under half, nor in step with its neighbours', () => {
    const vs = [view('barracks', 0.4), view('mine', 0.4), view('base', 0.4)];
    for (const v of vs) v.run(1 / 60);
    expect(puffs()).toEqual([]);
    // the three started together; their first puffs come at different moments
    const first: number[] = [];
    for (let i = 0; i < 60 * SMOKE.every[1] + 2; i++) {
      vs.forEach((v, k) => {
        const n = puffs().length;
        v.run(1 / 60);
        if (puffs().length > n && first[k] === undefined) first[k] = i;
      });
    }
    expect(first.filter((x) => x !== undefined).length).toBe(3);
    expect(new Set(first).size).toBeGreaterThan(1);
  });

  it('adds nothing while the game is paused, however long', () => {
    view('mine', 0.1).run(20, 0);
    expect(puffs()).toEqual([]);
  });

  it('shows none on the battery saver, and half as many on the low setting', () => {
    setFxLevel('saver');
    view('barracks', 0.1).run(20);
    expect(puffs()).toEqual([]);
    setFxLevel('low');
    view('barracks', 0.1).run(30);
    expect(puffs().length).toBeLessThanOrEqual((30 * 0.5) / SMOKE.heavyEvery[0] + 1);
    expect(puffs().length).toBeGreaterThan(0);
  });
});
