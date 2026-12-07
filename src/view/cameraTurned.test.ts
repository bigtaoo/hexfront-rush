// The board lying on its side on a screen wider than tall (D186): forward is to the right for
// either side, a tap still lands on the hex under the finger, and the screen turning in the middle
// of a match keeps the same ground in view.

import { describe, expect, it } from 'vitest';
import { Engine } from '../sim/engine';
import { FP } from '../sim/fixed';
import { baseTile } from '../sim/map';
import { TEAM_BLUE, TEAM_RED } from '../sim/rules';
import { Camera } from './camera';
import { SQUASH, TURNED, UPRIGHT } from './viewConst';

const real = (): Engine => new Engine({ seed: 3, aiBlue: false, aiRed: false });
const match = (W: number, H: number, eng: Engine, team = TEAM_BLUE): Camera => {
  const c = new Camera();
  c.resize(W, H);
  c.setView(eng, team);
  c.update(eng, 1 / 60, false);
  return c;
};

describe('the board lying down (D186)', () => {
  it('lies down for a match on a wide screen, and only then', () => {
    const eng = real();
    for (const [W, H, want] of [[1920, 1080, true], [844, 390, true], [390, 844, false], [768, 1024, false]] as const)
      expect([W, H, match(W, H, eng).turned]).toEqual([W, H, want]);
    // the menu's backdrop stands upright beside the lobby's buttons, on any screen
    const c = match(1920, 1080, eng);
    c.update(eng, 1 / 60, true);
    expect(c.turned).toBe(false);
  });

  it("puts each side's own castle on the left and forward to the right", () => {
    const eng = real();
    for (const team of [TEAM_BLUE, TEAM_RED]) {
      const c = match(1280, 720, eng, team);
      const own = c.tv[baseTile(team)]!, foe = c.tv[baseTile(team === TEAM_BLUE ? TEAM_RED : TEAM_BLUE)]!;
      expect(own.x).toBeLessThan(foe.x - 15);
      // the two castles share a row of the screen give or take the map's odd-row offset
      expect(Math.abs(own.y - foe.y)).toBeLessThan(2);
      // a step towards the enemy is a step to the right; a step across the board is up or down
      const ahead = c.stepX(0, team === TEAM_BLUE ? -1000 : 1000);
      expect(ahead).toBeGreaterThan(0);
      expect(c.stepY(0, 1000)).toBe(0);
      expect(Math.abs(c.stepY(1000, 0))).toBe(1000);
    }
  });

  it('keeps every hex inside the bounds the camera clamps to', () => {
    const eng = real();
    for (const team of [TEAM_BLUE, TEAM_RED]) {
      const c = match(1280, 720, eng, team);
      expect(c.bounds).toBe(TURNED);
      for (const v of c.tv) {
        // flat-top on screen: a hex reaches 1 along and sqrt3/2 (foreshortened) across
        expect(v.x - 1).toBeGreaterThanOrEqual(TURNED.x0 - 1e-9);
        expect(v.x + 1).toBeLessThanOrEqual(TURNED.x1 + 1e-9);
        expect(v.y - 0.866 * SQUASH).toBeGreaterThanOrEqual(TURNED.y0 - 1e-9);
        expect(v.y + 0.866 * SQUASH).toBeLessThanOrEqual(TURNED.y1 + 1e-9);
      }
    }
  });

  it('takes a tap back to the tile it was drawn on, for either side', () => {
    const eng = real();
    for (const team of [TEAM_BLUE, TEAM_RED]) {
      const c = match(1366, 768, eng, team);
      for (const i of [0, 7, 160, eng.tiles.length - 1]) {
        const v = c.tv[i]!;
        const s = c.worldToScreen(v.x, v.y);
        const w = c.screenToWorld(s.x, s.y);
        expect(Math.abs(w.x - eng.tiles[i]!.x)).toBeLessThanOrEqual(2);
        expect(Math.abs(w.y - eng.tiles[i]!.y)).toBeLessThanOrEqual(2);
      }
    }
  });

  it('lifts what flies straight up the screen over the ground point', () => {
    const eng = real();
    for (const team of [TEAM_BLUE, TEAM_RED]) {
      const c = match(1280, 720, eng, team);
      const g = c.view(3000, 9000), a = c.air({ x: 0, y: 0 }, 3000, 9000 - 400, 400);
      expect(a.x).toBeCloseTo(g.x, 9);
      expect(g.y - a.y).toBeCloseTo((400 / FP) * SQUASH, 9);
    }
  });

  it('keeps the same ground in view when the screen turns mid-match', () => {
    const eng = real();
    const c = match(1280, 720, eng);
    for (let i = 0; i < 120; i++) c.update(eng, 1 / 60, false);
    const before = c.unview(c.cam!.x, c.cam!.y), tv = c.tv;
    c.resize(720, 1280);
    expect(c.turned).toBe(false);
    expect(c.bounds).toBe(UPRIGHT);
    expect(c.tv).not.toBe(tv); // a new layout, so the layers drawn from the old one are redone
    const after = c.unview(c.cam!.x, c.cam!.y);
    // the clamp may pull it in to the new edges, never far
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(3);
    c.resize(1280, 720);
    expect(c.turned).toBe(true);
  });
});
