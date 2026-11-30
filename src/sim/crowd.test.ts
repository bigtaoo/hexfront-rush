// Crowding must never beat walking. `separate()` keeps bodies apart, but the push it hands out is
// capped at half the troop's own stride and applied once a tick, as the sum of what leaned on it.
// Before that cap a single ally inside the bubble was worth about 95 units of push against a
// bowman's 40-unit step, and the pushes stacked once per neighbour: a troop in a column was shoved
// several strides a tick, walked nowhere, and stood on the same two tiles for the rest of the
// match. These two tests are that bug's fence — one on the arithmetic, one on the behaviour.

import { describe, expect, it } from 'vitest';
import { dist } from './fixed';
import { Engine } from './engine';
import { MID_ROW } from './hex';
import { baseTile, type Tile } from './map';
import { TEAM_BLUE, TEAM_RED, UNITS } from './rules';
import { updateUnits } from './troops';

const world = () => new Engine({ seed: 7, aiBlue: false, aiRed: false });

/** Open ground in the middle of the map, itself and all six neighbours clear: a push that lands on
 *  a rock is simply refused, which would make either test below pass for the wrong reason. */
function clearing(e: Engine): Tile {
  const t = e.tiles.find((t) => t.r === MID_ROW && !t.obst && t.nb.every((n) => !e.tiles[n]!.obst));
  if (!t) throw new Error('no open tile on the middle row');
  return t;
}

describe('crowding never outruns walking', () => {
  it('a troop leaned on from one side moves no further in a tick than a stride and a half', () => {
    const e = world();
    const c = clearing(e);
    const u = e.spawnUnit(TEAM_BLUE, 'bowman', c.x, c.y, 0);
    // All eight on the same side, so their pushes add instead of cancelling: the worst case the
    // old code had, and the one that flung troops across a tile in a single tick.
    for (let i = 1; i <= 8; i++) e.spawnUnit(TEAM_BLUE, 'bowman', c.x + i * 50, c.y, 0);
    const x0 = u.x, y0 = u.y;
    updateUnits(e);
    const speed = UNITS.bowman.speed;
    expect(dist(u.x - x0, u.y - y0)).toBeLessThanOrEqual(speed + Math.trunc(speed / 2) + 4);
  });

  it('a tile packed with troops still marches, every last one of them', () => {
    const e = world();
    const c = clearing(e);
    const N = 80, w = 9;
    for (let i = 0; i < N; i++) e.spawnUnit(TEAM_BLUE, 'bowman', c.x + (i % w) * 60 - 270, c.y + Math.trunc(i / w) * 60 - 270, 0);
    const goal = e.tiles[baseTile(TEAM_RED)]!;
    // Keyed by id, not by position: updateUnits compacts e.units the moment anything dies, and
    // then an index would pair each survivor with a neighbour's starting distance - a jam could
    // read as healthy. Nothing kills these eighty today, but the fence has to outlive that.
    const was = new Map(e.units.map((u) => [u.id, dist(goal.x - u.x, goal.y - u.y)]));
    for (let t = 0; t < 240; t++) updateUnits(e);
    const gained = e.units.map((u) => was.get(u.id)! - dist(goal.x - u.x, goal.y - u.y));
    // Eight seconds of walking is at most 9600 units. The slowest is the assertion that matters:
    // a jam pins individuals, not the group, and an average would hide it. Uncapped this crowd
    // left its slowest member 148 units better off than it started; capped, 4281.
    expect(Math.min(...gained)).toBeGreaterThan(3000);
  });
});
