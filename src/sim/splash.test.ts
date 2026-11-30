// Where a splash is measured from (D140). A shot aims PROJ.aimDy above its target's feet (combat.fire)
// so the missile reads as hitting a body, not the ground under it; the splash used to be measured
// from that aim point too, so it reached aimDy further up the board than down it -- the same way for
// both teams, so no mirror test saw it, and only the golden hashes moved when it was fixed. These
// pin the intent: the reach is a circle round the target's feet, and the ring the view draws is the
// same circle.

import { describe, expect, it } from 'vitest';
import { fire } from './combat';
import { Engine } from './engine';
import { MID_ROW, TILE } from './hex';
import type { Tile } from './map';
import { PROJ, TEAM_BLUE, TEAM_RED, UNITS } from './rules';
import { updateProjectiles } from './troops';

const world = () => new Engine({ seed: 7, aiBlue: false, aiRed: false });

function clearing(e: Engine): Tile {
  const t = e.tiles.find((t) => t.r === MID_ROW && !t.obst && t.nb.every((n) => !e.tiles[n]!.obst));
  if (!t) throw new Error('no open tile on the middle row');
  return t;
}

/** Fires one splash shot from a blue adept a tile to the west at a red ogre on `c`, with red ogres
 *  standing `dy` north and south of the target's feet, and lands it. */
function land(dy: number) {
  const e = world();
  const c = clearing(e);
  const r = Math.round(UNITS.adept.splash! * TILE);
  const src = e.spawnUnit(TEAM_BLUE, 'adept', c.x - TILE, c.y, 0);
  const tg = e.spawnUnit(TEAM_RED, 'ogre', c.x, c.y, 0);
  const north = e.spawnUnit(TEAM_RED, 'ogre', c.x, c.y - dy, 0);
  const south = e.spawnUnit(TEAM_RED, 'ogre', c.x, c.y + dy, 0);
  e.events.length = 0;
  fire(e, src, tg, 20, 'orb', PROJ.unit, r, 1);
  for (let t = 0; t < PROJ.life + 2 && e.projs.length; t++) updateProjectiles(e);
  expect(e.projs.length).toBe(0);
  expect(tg.hp).toBeLessThan(tg.maxhp);
  return { e, c, r, north, south };
}

describe('a splash is measured from the target\'s feet (D140)', () => {
  it('reaches as far up the board as down it', () => {
    // just inside the radius on both sides: before D140 the south one was aimDy out of reach
    const { r, north, south } = land(Math.round(UNITS.adept.splash! * TILE) - 40);
    expect(r - 40).toBeGreaterThan(PROJ.aimDy); // or the test could not tell the two centres apart
    expect(north.hp).toBeLessThan(north.maxhp);
    expect(south.hp).toBeLessThan(south.maxhp);
  });

  it('and no further on either side', () => {
    // just outside: before D140 the north one was still aimDy inside
    const { north, south } = land(Math.round(UNITS.adept.splash! * TILE) + 40);
    expect(north.hp).toBe(north.maxhp);
    expect(south.hp).toBe(south.maxhp);
  });

  it('draws its ring round the same point, the same size', () => {
    const { e, c, r } = land(0);
    const ring = e.events.find((ev) => ev.type === 'ring') as unknown as { x: number; y: number; r: number } | undefined;
    expect(ring).toBeDefined();
    expect(ring!.x).toBe(c.x);
    expect(ring!.y).toBe(c.y);
    expect(ring!.r).toBe(r);
  });
});
