// The menu's camera under the new home: the castles in the part of the screen it leaves free.

import { describe, expect, it } from 'vitest';
import { Engine } from '../sim/engine';
import { baseTile } from '../sim/map';
import { TEAM_BLUE, TEAM_RED } from '../sim/rules';
import { castleBox, type Rect } from './backdropFrame';
import { Camera } from './camera';

describe('the backdrop under the new home (D411)', () => {
  const boxes = (c: Camera): { far: Rect; near: Rect } => {
    const f = { scale: c.scale, x: (c.W / 2 - c.ox) / c.scale, y: (c.H / 2 - c.oy) / c.scale };
    const [far, near] = [TEAM_BLUE, TEAM_RED].map((t) => castleBox(c.tv[baseTile(t)]!, c.W, c.H, f)).sort((a, b) => a.y - b.y);
    return { far: far!, near: near! };
  };
  const real = (): Engine => new Engine({ seed: 3, aiBlue: false, aiRed: false });
  const fresh = (W: number, H: number): Camera => {
    const c = new Camera();
    c.resize(W, H);
    return c;
  };
  /** The menu's camera at rest with the board's part of the screen set. */
  const held = (W: number, H: number, hold: Rect | null): Camera => {
    const c = fresh(W, H), eng = real();
    c.demoHold = hold;
    c.setView(eng, TEAM_BLUE);
    for (let i = 0; i < 240; i++) c.update(eng, 1 / 60, true);
    return c;
  };
  const within = (b: Rect, hold: Rect): boolean => b.x >= hold.x - 1 && b.y >= hold.y - 1 && b.x + b.w <= hold.x + hold.w + 1 && b.y + b.h <= hold.y + hold.h + 1;

  it('shows the castle to be taken, whole, in the part the home leaves free, on every shape of screen', () => {
    for (const [W, H, hold] of [
      [360, 640, { x: 0, y: 56, w: 292, h: 300 }], [390, 844, { x: 0, y: 56, w: 322, h: 500 }],
      [640, 360, { x: 68, y: 48, w: 300, h: 300 }], [844, 390, { x: 68, y: 48, w: 420, h: 330 }],
      [1280, 720, { x: 0, y: 60, w: 1212, h: 360 }],
    ] as [number, number, Rect][]) expect([W, H, within(boxes(held(W, H, hold)).far, hold)]).toEqual([W, H, true]);
  });

  it('shows both castles where the part is tall enough for them', () => {
    const hold = { x: 0, y: 60, w: 390, h: 700 }, c = held(390, 844, hold), b = boxes(c);
    expect([within(b.far, hold), within(b.near, hold)]).toEqual([true, true]);
    expect(c.scale).toBeLessThanOrEqual(c.coverScale);
  });

  it('leaves the old lobby\'s frame as it was', () => {
    // what the camera of 0.7.4 comes to rest at on these screens
    for (const [W, H, ...was] of [[390, 844, 23.075, -74.783, 40.061], [844, 390, 28.51, 88.677, -276.895], [1280, 720, 27.835, 326.633, -88.979]] as [number, number, number, number, number][]) {
      const c = held(W, H, null);
      [c.scale, c.ox, c.oy].forEach((v, i) => expect(v).toBeCloseTo(was[i]!, 2));
    }
  });
});
