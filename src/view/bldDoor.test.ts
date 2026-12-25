// A barracks' door (bldDoor.ts, D145): it opens as a troop comes due, stands open while the troop's
// light flies out, and shuts, all without a jump; a team at its cap does not leave it gaping; a
// paused game holds it; and every barracks picture has its door frames in the atlas.

import { describe, expect, it } from 'vitest';
import { FRAMES } from './atlasPages';
import '../test/atlasTables'; // every page's table, the late ones' too
import { Engine } from '../sim/engine';
import { TICK_RATE } from '../sim/fixed';
import { TEAM_BLUE, UNITS } from '../sim/rules';
import { installCanvas } from '../test/canvasFakes';
import { BIRTH } from './birth';
import { DOOR, doorFrame, doorHeld, doorOpen } from './bldDoor';
import { PUSH_S } from './bldIdle';
import { BuildingView } from './buildingView';
import type { Frame } from './frame';

installCanvas();
const frames = FRAMES as Record<string, { frame: { w: number; h: number }; sourceSize: { w: number; h: number } }>;

describe("a barracks' door", () => {
  it('is shut at rest, and opens only over the last moments before a troop', () => {
    expect(doorOpen(null, null)).toBe(0);
    expect(doorOpen(5, null)).toBe(0);
    expect(doorOpen(DOOR.openS, null)).toBe(0);
    expect(doorOpen(0, null)).toBe(1);
    expect(doorOpen(null, PUSH_S)).toBe(0);
    expect(doorOpen(null, DOOR.holdS + DOOR.closeS)).toBe(0);
  });

  it('stands open while the light flies out of it, and is shut before the push is over', () => {
    for (let t = 0; t <= BIRTH.fly; t += 0.01) expect(doorOpen(null, t)).toBe(1);
    expect(DOOR.holdS + DOOR.closeS).toBeLessThanOrEqual(PUSH_S);
    // and the swing shut is over long before the next troop could make it open again
    const quickest = Math.min(...Object.values(UNITS).map((u) => u.spawn)) / TICK_RATE;
    expect(DOOR.holdS + DOOR.closeS + DOOR.openS).toBeLessThan(quickest);
  });

  it('moves without a jump, whichever way it goes', () => {
    const step = 1 / 60, lim = 0.25;
    let prev = doorOpen(DOOR.openS + 0.1, null);
    for (let left = DOOR.openS + 0.1; left >= 0; left -= step) {
      const o = doorOpen(left, null);
      expect(Math.abs(o - prev)).toBeLessThan(lim);
      prev = o;
    }
    for (let t = 0; t < PUSH_S; t += step) {
      const o = doorOpen(null, t);
      expect(Math.abs(o - prev)).toBeLessThan(lim);
      prev = o;
    }
    expect(prev).toBe(0);
  });

  it('shuts slowly when the troop waits at the cap, and opens quickly from there when it leaves', () => {
    expect(doorHeld(0)).toBe(1);
    expect(doorHeld(DOOR.waitS)).toBe(1);
    expect(doorHeld(DOOR.waitS + DOOR.relaxS)).toBe(0);
    expect(doorHeld(99)).toBe(0);
    for (let t = 0; t < 2; t += 1 / 60) expect(Math.abs(doorHeld(t + 1 / 60) - doorHeld(t))).toBeLessThan(0.1);
    // the troop leaves after the door has shut: it starts shut and is open again while the light flies
    expect(doorOpen(null, 0, 0)).toBe(0);
    expect(doorOpen(null, DOOR.quickS, 0)).toBe(1);
    expect(DOOR.quickS).toBeLessThan(BIRTH.fly / 2);
    expect(doorOpen(null, 0, 0.4)).toBeCloseTo(0.4, 9);
  });

  it('shows the nearest of its frames, the picture itself when shut', () => {
    expect(doorFrame(0)).toBe(0);
    expect(doorFrame(0.1)).toBe(0);
    expect(doorFrame(1)).toBe(DOOR.frames);
    expect(doorFrame(-1)).toBe(0);
    expect(doorFrame(2)).toBe(DOOR.frames);
  });

  it('has its frames in the atlas for every barracks, both sides, on the canvas of the picture', () => {
    for (let tier = 1; tier <= 4; tier++) {
      for (const side of ['blue', 'red']) {
        const still = frames[`barracks${tier}_${side}`];
        expect(still, `barracks${tier}_${side}`).toBeDefined();
        for (let i = 0; i < DOOR.frames; i++) {
          const f = frames[`barracks${tier}_${side}_o${i}`];
          expect(f, `barracks${tier}_${side}_o${i}`).toBeDefined();
          // a patch over the still: the still's size once restored, a fraction of it in the atlas
          expect(f!.sourceSize).toEqual(still!.sourceSize);
          expect(f!.frame.w * f!.frame.h).toBeLessThan(still!.frame.w * still!.frame.h * 0.25);
        }
      }
    }
  });
});

describe("a barracks' door on the board", () => {
  const view = () => {
    const eng = new Engine({ seed: 5, aiBlue: false, aiRed: false });
    const ti = eng.tiles.find((t) => !t.bld && !t.obst)!.i;
    const b = eng.addBuilding(TEAM_BLUE, 'barracks', ti, { unit: 'militia', rarity: 0 });
    const bv = new BuildingView(b);
    const frame = (alpha: number): Frame =>
      ({ eng, alpha, dt: 0, time: 0, ui: {}, cam: null, vis: { x0: -1e9, x1: 1e9, y0: -1e9, y1: 1e9 }, local: TEAM_BLUE }) as unknown as Frame;
    return { eng, b, bv, frame };
  };

  it('opens for a troop, holds still while paused, and is shut again after it', () => {
    const { eng, b, bv, frame } = view();
    expect(b).toBeDefined();
    bv.update(b, frame(0));
    expect(bv.partAt).toBe(0);
    // to the tick the troop is due
    let guard = 0;
    while (b.spawnT > 1 && ++guard < 5000) {
      eng.step(null);
      bv.update(b, frame(0));
    }
    bv.update(b, frame(0.9));
    expect(bv.partAt).toBe(DOOR.frames);
    // paused there: the same frame, however many times it is drawn
    for (let i = 0; i < 30; i++) bv.update(b, frame(0.9));
    expect(bv.partAt).toBe(DOOR.frames);
    // it leaves, and the door shuts behind it
    const opened: number[] = [];
    for (let i = 0; i < Math.ceil(PUSH_S * TICK_RATE) + 2; i++) {
      eng.step(null);
      bv.update(b, frame(0));
      opened.push(bv.partAt);
    }
    expect(opened[0]).toBe(DOOR.frames);
    expect(opened.at(-1)).toBe(0);
  });
});
