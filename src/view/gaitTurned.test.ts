// Facing and depth on a board lying on its side (camera.ts `turned`, D186): the sim's x sign says
// nothing about left and right there, so the view reads them off the screen.

import { describe, expect, it } from 'vitest';
import { screenVy, turnedFace } from './gait';

describe('facing and depth on a board lying down (D186)', () => {
  it('reads depth off the sim x lying down and off its y standing up', () => {
    expect(screenVy(0, 500, false)).toBe(1);
    expect(screenVy(0, 500, true)).toBe(-1);
    expect(screenVy(0, 500, false, true)).toBe(0);
    expect(screenVy(-300, 0, true, true)).toBe(-1);
    expect(screenVy(0, 0, false, true)).toBe(0);
  });

  it('turns to a step that goes left or right on the screen, and keeps its facing otherwise', () => {
    expect(turnedFace(-1, 100, 0)).toBe(1);
    expect(turnedFace(1, -100, 30)).toBe(-1);
    // straight up or down the screen, or standing: as it was
    expect(turnedFace(-1, 10, 100)).toBe(-1);
    expect(turnedFace(1, 0, 0)).toBe(1);
  });
});
