// A mine's cart (bldCart.ts, D146): it tips out as the mine pays, stands over while the coins jump,
// rocks back level without a jump and long before the next payout; a paused game holds it; and
// both sides' mine pictures have its frames in the atlas.

import { describe, expect, it } from 'vitest';
import { FRAMES } from './atlasPages';
import '../test/atlasTables'; // every page's table, the late ones' too
import { Engine } from '../sim/engine';
import { TICK_RATE } from '../sim/fixed';
import { BUILD, TEAM_BLUE } from '../sim/rules';
import { installCanvas } from '../test/canvasFakes';
import { CART, cartTip } from './bldCart';
import { partFrame } from './bldDoor';
import { BuildingView } from './buildingView';
import type { Frame } from './frame';

installCanvas();
const frames = FRAMES as Record<string, { frame: { w: number; h: number }; sourceSize: { w: number; h: number } }>;

describe("a mine's cart", () => {
  it('stands level at rest, and tips only over the last moments before a payout', () => {
    expect(cartTip(null, null)).toBe(0);
    expect(cartTip(3, null)).toBe(0);
    expect(cartTip(CART.inS, null)).toBe(0);
    expect(cartTip(0, null)).toBe(1);
    expect(cartTip(null, 0)).toBe(1);
    expect(cartTip(null, CART.holdS)).toBe(1);
    expect(cartTip(null, CART.holdS + CART.backS)).toBe(0);
  });

  it('moves without a jump, and is level long before the mine pays again', () => {
    const step = 1 / 60;
    let prev = 0;
    for (let left = CART.inS + 0.1; left >= 0; left -= step) {
      const o = cartTip(left, null);
      expect(Math.abs(o - prev)).toBeLessThan(0.3);
      prev = o;
    }
    for (let t = 0; t < 1; t += step) {
      const o = cartTip(null, t);
      expect(Math.abs(o - prev)).toBeLessThan(0.3);
      prev = o;
    }
    expect(prev).toBe(0);
    expect(CART.holdS + CART.backS + CART.inS).toBeLessThan(BUILD.mine.incomeEvery! / TICK_RATE / 2);
  });

  it('shows the nearest of its frames', () => {
    expect(partFrame(0, CART.frames)).toBe(0);
    expect(partFrame(1, CART.frames)).toBe(CART.frames);
    expect(partFrame(0.5, CART.frames)).toBe(2);
  });

  it('has its frames in the atlas for both sides, on the canvas of the picture', () => {
    for (const side of ['blue', 'red']) {
      const still = frames[`mine_${side}`];
      expect(still, `mine_${side}`).toBeDefined();
      for (let i = 0; i < CART.frames; i++) {
        const f = frames[`mine_${side}_p${i}`];
        expect(f, `mine_${side}_p${i}`).toBeDefined();
        expect(f!.sourceSize).toEqual(still!.sourceSize);
        expect(f!.frame.w * f!.frame.h).toBeLessThan(still!.frame.w * still!.frame.h * 0.25);
      }
    }
  });
});

describe("a mine's cart on the board", () => {
  it('tips as the mine pays, holds while paused, and is level again after', () => {
    const eng = new Engine({ seed: 5, aiBlue: false, aiRed: false });
    const ti = eng.tiles.find((t) => !t.bld && !t.obst)!.i;
    const b = eng.addBuilding(TEAM_BLUE, 'mine', ti, null);
    const bv = new BuildingView(b);
    const frame = (alpha: number): Frame =>
      ({ eng, alpha, dt: 0, time: 0, ui: {}, cam: null, vis: { x0: -1e9, x1: 1e9, y0: -1e9, y1: 1e9 }, local: TEAM_BLUE }) as unknown as Frame;
    bv.update(b, frame(0));
    expect(bv.partAt).toBe(0);
    // to the tick before it pays
    let guard = 0;
    while (b.timer < BUILD.mine.incomeEvery! - 1 && ++guard < 5000) {
      eng.step(null);
      bv.update(b, frame(0));
    }
    expect(b.timer).toBe(BUILD.mine.incomeEvery! - 1);
    bv.update(b, frame(0.95));
    expect(bv.partAt).toBe(CART.frames);
    for (let i = 0; i < 30; i++) bv.update(b, frame(0.95));
    expect(bv.partAt).toBe(CART.frames);
    // it pays: still over as the coins jump, level again after
    eng.step(null);
    bv.update(b, frame(0));
    expect(b.timer).toBe(0);
    expect(bv.partAt).toBe(CART.frames);
    for (let i = 0; i < Math.ceil((CART.holdS + CART.backS) * TICK_RATE) + 1; i++) {
      eng.step(null);
      bv.update(b, frame(0));
    }
    expect(bv.partAt).toBe(0);
  });
});
