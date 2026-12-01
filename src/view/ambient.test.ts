// The board's idle life (ambient.ts): it moves by the frame's dt, so a paused board holds still;
// the battery saver turns it off; the clouds come back in at the windward edge once off the board;
// and motes the camera has left behind come back where it looks (not while paused, when nothing
// could come back).

import { afterEach, describe, expect, it } from 'vitest';
import { installCanvas } from '../test/canvasFakes';
import { AmbientLayer, CLOUD_N, MOTE_N } from './ambient';
import type { Frame } from './frame';
import { setFxLevel } from './fx';
import type { Pt } from './viewConst';

installCanvas();

/** A board 20 by 30 view units, and a camera looking at all of it. */
const TV: Pt[] = [];
for (let x = 0; x <= 20; x += 2) for (let y = 0; y <= 30; y += 2) TV.push({ x, y });
const VIS = { x0: -1, x1: 21, y0: -1, y1: 31 };
const frame = (dt: number, vis = VIS): Frame => ({ dt, cam: { tv: TV }, vis, eng: { themeKey: 'meadow' } }) as unknown as Frame;

afterEach(() => setFxLevel('high'));

describe('the board idles', () => {
  it('fills the air and moves only while time passes', () => {
    const a = new AmbientLayer();
    a.update(frame(1 / 30));
    expect(a.count.clouds).toBe(CLOUD_N);
    expect(a.count.motes).toBe(MOTE_N);
    const before = a.cloudsAt();
    for (let i = 0; i < 60; i++) a.update(frame(0));
    expect(a.cloudsAt()).toEqual(before);
    a.update(frame(1 / 30));
    expect(a.cloudsAt()[0]!.x).toBeGreaterThan(before[0]!.x);
    a.destroy();
  });

  it('a flock crosses the board now and then, and is gone once over it', () => {
    const a = new AmbientLayer();
    let seen = 0;
    for (let i = 0; i < 30 * 60; i++) {
      a.update(frame(1 / 30));
      seen = Math.max(seen, a.count.birds);
    }
    expect(seen).toBeGreaterThanOrEqual(2);
    expect(seen).toBeLessThanOrEqual(4 * 2);
    a.destroy();
  });

  it('on a view wider than the board, a flock comes in and goes out out of sight, all of it', () => {
    // a landscape screen: the camera sees eight units of empty sky either side of the board
    const wide = { x0: -9, x1: 29, y0: -1, y1: 31 };
    const out = (p: Pt) => p.x < wide.x0 - 0.5 || p.x > wide.x1 + 0.5;
    const a = new AmbientLayer();
    let prev: Pt[] = [], crossed = 0;
    for (let i = 0; i < 30 * 120; i++) {
      a.update(frame(1 / 30, wide));
      const now = a.birdsAt();
      // every bird that appeared or vanished this frame was beyond the view's edge
      const gone = prev.filter((p) => !now.some((q) => Math.abs(q.x - p.x) < 0.2 && Math.abs(q.y - p.y) < 0.2));
      const born = now.filter((q) => !prev.some((p) => Math.abs(q.x - p.x) < 0.2 && Math.abs(q.y - p.y) < 0.2));
      for (const p of gone) expect(out(p), `vanished at ${p.x.toFixed(2)}`).toBe(true);
      for (const q of born) expect(out(q), `appeared at ${q.x.toFixed(2)}`).toBe(true);
      crossed += gone.length;
      prev = now;
    }
    expect(crossed).toBeGreaterThanOrEqual(4);
    a.destroy();
  });

  it('the battery saver hides all of it and moves nothing', () => {
    setFxLevel('saver');
    const a = new AmbientLayer();
    a.update(frame(1 / 30));
    expect(a.low.visible).toBe(false);
    expect(a.high.visible).toBe(false);
    const before = a.cloudsAt();
    a.update(frame(1 / 30));
    expect(a.cloudsAt()).toEqual(before);
    expect(a.count.motes).toBe(0);
    a.destroy();
  });

  it('the low tier thins the motes', () => {
    setFxLevel('low');
    const a = new AmbientLayer();
    a.update(frame(1 / 30));
    expect(a.count.motes).toBe(Math.round(MOTE_N * 0.5));
    a.destroy();
  });

  it('a cloud blown off the board comes back in at the windward edge', () => {
    const a = new AmbientLayer();
    // long enough at the wind's pace for every cloud to cross the board and wrap at least once
    for (let i = 0; i < 30 * 200; i++) a.update(frame(0.1));
    for (const c of a.cloudsAt()) {
      expect(c.x).toBeGreaterThan(-8);
      expect(c.x).toBeLessThan(20 + 8);
      expect(c.y).toBeGreaterThan(-6);
      expect(c.y).toBeLessThan(30 + 6);
    }
    a.destroy();
  });

  it('motes stay where the camera looks when it moves away', () => {
    const a = new AmbientLayer();
    for (let i = 0; i < 30; i++) a.update(frame(1 / 30));
    const far = { x0: 100, x1: 110, y0: 100, y1: 110 };
    for (let i = 0; i < 3; i++) a.update(frame(1 / 30, far));
    // every one now born in the new view (some still waiting to fade in)
    expect(a.count.motes).toBe(MOTE_N);
    const anyOld = (a as unknown as { motes: Pt[] }).motes.some((m) => m.x < 100 || m.y < 100);
    expect(anyOld).toBe(false);
    a.destroy();
  });

  it('a pan while paused leaves the air as it was, to move on once play resumes', () => {
    const a = new AmbientLayer();
    for (let i = 0; i < 30; i++) a.update(frame(1 / 30));
    const far = { x0: 100, x1: 110, y0: 100, y1: 110 };
    for (let i = 0; i < 10; i++) a.update(frame(0, far));
    // nothing would come back until play resumes, so nothing goes
    expect(a.count.motes).toBe(MOTE_N);
    a.update(frame(1 / 30, far));
    expect(a.count.motes).toBe(MOTE_N);
    const anyOld = (a as unknown as { motes: Pt[] }).motes.some((m) => m.x < 100 || m.y < 100);
    expect(anyOld).toBe(false);
    a.destroy();
  });
});
