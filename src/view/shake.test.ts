import { afterEach, describe, expect, it } from 'vitest';
import { setFxLevel } from './fx';
import { setMotionPref } from './motion';
import { kickShake, SHAKE_CAP, shakePx } from './shake';

// The collapse shake (shake.ts): capped, halved below high quality, off with reduced motion, and
// kicked only by a building the player can see fall.

const cam = { W: 390, H: 844, hudTop: 60, hudBot: 120, scale: 50 };

afterEach(() => {
  setMotionPref(false);
  setFxLevel('high');
});

describe('screen shake', () => {
  it('never passes its cap, however much trauma piles up', () => {
    expect(shakePx(1)).toBe(SHAKE_CAP);
    expect(shakePx(5)).toBe(SHAKE_CAP);
    expect(shakePx(0)).toBe(0);
  });

  it('settles softly: half the trauma is well under half the shake', () => {
    expect(shakePx(0.5)).toBeLessThan(SHAKE_CAP / 2);
    expect(shakePx(0.5)).toBeGreaterThan(0);
  });

  it('is halved below the high quality level', () => {
    const full = shakePx(0.6);
    setFxLevel('low');
    expect(shakePx(0.6)).toBeCloseTo(full / 2, 9);
    setFxLevel('saver');
    expect(shakePx(0.6)).toBeCloseTo(full / 2, 9);
  });

  it('is nothing with reduced motion, and a collapse adds nothing to it', () => {
    setMotionPref(true);
    expect(shakePx(1)).toBe(0);
    expect(kickShake(0, 0.75, cam, 200, 400)).toBe(0);
  });

  it('is kicked by a collapse on the field, not by one off screen or under a bar', () => {
    expect(kickShake(0, 0.75, cam, 200, 400)).toBeCloseTo(0.75, 9);
    expect(kickShake(0.5, 0.75, cam, 200, 400)).toBe(1);
    expect(kickShake(0.2, 0.75, cam, -200, 400)).toBe(0.2);
    expect(kickShake(0.2, 0.75, cam, 200, 2000)).toBe(0.2);
    expect(kickShake(0.2, 0.75, cam, 200, 0)).toBe(0.2);
    // just past the edge, the building's own height still shows
    expect(kickShake(0, 0.5, cam, cam.W + 10, 400)).toBe(0.5);
  });
});
