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
});
