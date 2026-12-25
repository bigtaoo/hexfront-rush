// The back views: a troop is drawn once, three-quarter from the front, and the board mirrors that
// one picture for left and right - so a piece marching up the board used to be drawn walking
// towards us. tools/art3d/pose.py renders a second set at yaw 180 + yaw (the still `_b0` and the
// walk `_u0.._u5`), walking up and to the left so the weapon hand leads (D168), and unitView picks
// between the two off the piece's movement in depth, mirroring the back set the other way round.

import { describe, expect, it } from 'vitest';
import { FRAMES } from './atlasPages';
import '../test/atlasTables'; // every page's table, the late ones' too
import { awayNext, BACK_FRAMES, backSign, screenVy, WALK_FRAMES } from './gait';

const NAMES = Object.keys(FRAMES);
/** Every troop picture the atlas carries a walk cycle for, `<troop>_<side>`. */
const WALKERS = NAMES.filter((n) => n.endsWith('_w0')).map((n) => n.slice(0, -3));
const typeOf = (base: string) => base.slice(0, base.lastIndexOf('_'));

describe('the back set in the atlas', () => {
  it('covers every troop that walks, both teams', () => {
    expect(WALKERS.length).toBeGreaterThan(10);
    // all nine, the colossus and the drake included: they were left out while the one atlas sheet
    // had no room for them, and came in once it went to pages (D154)
    for (const base of WALKERS) {
      expect(NAMES, `${base} still, seen from behind`).toContain(`${base}_b0`);
      for (let i = 0; i < BACK_FRAMES; i++) {
        expect(NAMES, `${base} walking away, frame ${i}`).toContain(`${base}_u${i}`);
      }
    }
  });

  it('includes the colossus and the drake', () => {
    for (const t of ['colossus', 'drake']) {
      expect(WALKERS.filter((b) => typeOf(b) === t).length, `${t}, both teams`).toBe(2);
    }
  });

  it('is as long as the walk it stands in for, and no longer', () => {
    expect(BACK_FRAMES).toBe(WALK_FRAMES);
    for (const base of WALKERS) expect(NAMES).not.toContain(`${base}_u${BACK_FRAMES}`);
  });
});

describe('awayNext', () => {
  it('turns a piece round only once it is clearly walking up the board', () => {
    expect(awayNext(false, -0.866)).toBe(true);     // a hex diagonal, up-screen
    expect(awayNext(true, 0.866)).toBe(false);      // the same diagonal, towards us
    expect(awayNext(false, 0)).toBe(false);         // it started facing us and has not set off
  });

  it('holds what it had while it is not walking in depth, standing included', () => {
    expect(awayNext(true, 0)).toBe(true);           // a pause on the way up is not a turn round
    expect(awayNext(true, -0.35)).toBe(true);
    expect(awayNext(false, -0.35)).toBe(false);
    expect(awayNext(true, 0.2)).toBe(true);
  });
});

describe('screenVy', () => {
  it('reads depth off the screen, so the red side, drawn upside down, turns it over (D152)', () => {
    expect(screenVy(0, -2, false)).toBe(-1);        // up the board, up a blue player's screen
    expect(screenVy(0, -2, true)).toBe(1);          // the same step comes DOWN a red player's
    expect(screenVy(3, 4, false)).toBeCloseTo(0.8);
    expect(screenVy(3, 4, true)).toBeCloseTo(-0.8);
    expect(awayNext(false, screenVy(0, 1, true))).toBe(true); // red's own army marching off
  });

  it('is zero for a piece that did not move', () => {
    expect(screenVy(0, 0, false)).toBe(0);
    expect(screenVy(0, 0, true)).toBe(0);
  });
});

describe('the castle guard', () => {
  it('carries a back to walk away on, both teams, now that it is used (D152)', () => {
    for (const t of ['blue', 'red']) {
      expect(NAMES).toContain(`guard_${t}_b0`);
      for (let i = 0; i < BACK_FRAMES; i++) expect(NAMES).toContain(`guard_${t}_u${i}`);
    }
  });
});

describe('backSign', () => {
  // the back frames are drawn walking up-LEFT and every front frame facing right: a piece walking
  // right shows its back set mirrored, one walking left shows it as drawn (D168)
  it('mirrors the back set for a piece going right, and only for one going right', () => {
    expect(backSign(1)).toBe(-1);
    expect(backSign(0.3)).toBe(-1);
    expect(backSign(-1)).toBe(1);
    expect(backSign(-0.3)).toBe(1);
  });

  it('is the opposite of the sign the front frames take', () => {
    for (const f of [-1, -0.5, 0.5, 1]) expect(backSign(f)).toBe(-Math.sign(f));
  });
});
