// A paused game draws frames with dt = 0, and two effects used to keep firing through them
// (7b58330): the flip's opening light was keyed on "the flip is at t = 0", which a paused flip is
// for as long as the pause lasts, and the birth orb shed a spark trail per FRAME, so a paused
// orb piled sparks up on one spot (and a 144 Hz screen shed twice what a 60 Hz one did). Both now
// count time, not frames. emitFx is swapped for a spy so the emits can be counted headless.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Container, type Application } from 'pixi.js';
import { Engine } from '../sim/engine';
import { TEAM_BLUE } from '../sim/rules';
import { installCanvas } from '../test/canvasFakes';
import { BIRTH, BirthFx } from './birth';
import { BuildingView } from './buildingView';
import type { Frame } from './frame';
import { emitFx } from './fx';
import { Renderer } from './renderer';

vi.mock('./fx', async (orig) => ({ ...(await orig<typeof import('./fx')>()), emitFx: vi.fn() }));

installCanvas();
const spy = vi.mocked(emitFx);
const fired = (name: string): number => spy.mock.calls.filter((c) => c[0] === name).length;

beforeEach(() => {
  spy.mockClear();
  vi.restoreAllMocks();
});

describe('a paused game does not pile effects up', () => {
  it("a flip's opening light plays once, however long the game is paused on it", () => {
    const app = { stage: new Container(), screen: { width: 390, height: 844 }, renderer: { background: { color: 0 }, resolution: 2 } };
    const r = new Renderer(app as unknown as Application);
    const eng = new Engine({ seed: 5, aiBlue: false, aiRed: false });
    r.setView(eng, TEAM_BLUE);
    r.draw(eng, 0, 1 / 30);
    const ti = eng.tiles.find((t) => !t.bld && !t.obst)!.i;
    spy.mockClear();
    r.flipCard(ti);
    for (let i = 0; i < 30; i++) r.draw(eng, 0, 0);
    expect(fired('flipStart')).toBe(1);
    // and it plays out from there once the game goes on, without lighting again
    for (let i = 0; i < 40; i++) r.draw(eng, 0, 1 / 30);
    expect(fired('flipStart')).toBe(1);
    // the next flip of the same card is a new flip, and lights again
    r.flipCard(ti);
    r.draw(eng, 0, 0);
    expect(fired('flipStart')).toBe(2);
  });

  it('an orb in flight sheds no sparks while paused, and does once the game runs', () => {
    const fx = new BirthFx();
    const eng = new Engine({ seed: 5, aiBlue: false, aiRed: false });
    const u = eng.spawnUnit(TEAM_BLUE, 'militia', 0, 0, 0);
    u.bar = 1; // trained: it flies from its barracks door, no sky delay
    const door = { x: -2, y: 0 }, p = { x: 0, y: 0 };
    // the most generous roll there is: if anything sheds at dt = 0, this does
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const mid = BIRTH.fly / 2;
    for (let i = 0; i < 30; i++) {
      fx.begin(0);
      expect(fx.step(u, mid, p, door)).toBeLessThan(0); // still in the air
    }
    expect(fired('trail')).toBe(0);
    fx.begin(1 / 60);
    fx.step(u, mid + 1 / 60, p, door);
    expect(fired('trail')).toBe(1);
  });

  it("a castle's payout jumps once, and a paused castle holds its hop without paying again", () => {
    const eng = new Engine({ seed: 5, aiBlue: false, aiRed: false });
    const b = eng.blds.find((x) => x.type === 'base' && x.team === TEAM_BLUE)!;
    const bv = new BuildingView(b);
    const bob = (bv as unknown as { bob: { scale: { x: number; y: number } } }).bob;
    const frame = (alpha: number, time: number): Frame =>
      ({ eng, alpha, dt: 0, time, ui: {}, cam: null, vis: { x0: -1e9, x1: 1e9, y0: -1e9, y1: 1e9 }, local: TEAM_BLUE }) as unknown as Frame;
    bv.update(b, frame(0, 0));
    spy.mockClear();
    // run the match to just before the castle's next payout, drawing every tick as the game does
    let guard = 0, prev = b.timer;
    for (; ++guard < 1000; prev = b.timer) {
      eng.step(null);
      if (b.timer < prev) break; // it paid on this tick: the next frame sees it
      bv.update(b, frame(0, 0.5));
    }
    expect(b.timer).toBe(0);
    expect(fired('coinHop')).toBe(0);
    eng.step(null); // a tick into the hop, so it is off rest
    bv.update(b, frame(0.5, 1));
    expect(fired('coinHop')).toBe(1);
    const y = bob.scale.y;
    expect(y).toBeGreaterThan(1);
    for (let i = 0; i < 30; i++) bv.update(b, frame(0.5, 1)); // paused
    expect(fired('coinHop')).toBe(1);
    expect(bob.scale.y).toBe(y);
    // it settles, and pays again on the next payout only
    for (let i = 0; i < 30; i++) {
      eng.step(null);
      bv.update(b, frame(0, 1));
    }
    expect(bob.scale.y).toBe(1);
    expect(fired('coinHop')).toBe(1);
  });
});
