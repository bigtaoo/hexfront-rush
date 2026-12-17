// Razing every building (D343): the castle falling no longer ends the match, the last building
// does; the castle's guard falls with it for good; the enemy's troops march on what is left; and
// the field they march down is a cache a restored engine rebuilds to the same hash.

import { describe, expect, it } from 'vitest';
import { Engine } from './engine';
import { GUARD, PHASE_END, TEAM_BLUE, TEAM_RED } from './rules';
import { baseTile } from './map';
import type { Building } from './types';

const fresh = (ai = false) => new Engine({ seed: 31, aiBlue: ai, aiRed: ai });

/** A free tile, scanning from `from`. */
function freeTile(e: Engine, from = 0): number {
  for (let i = from; i < e.tiles.length; i++) {
    const t = e.tiles[i]!;
    if (!t.obst && !t.bld) return i;
  }
  throw new Error('no free tile');
}

const castle = (e: Engine, team: number): Building => e.blds.find((b) => b.type === 'base' && b.team === team)!;
const raze = (e: Engine, b: Building) => e.combat.damage(b, b.maxhp * 99, b.team === TEAM_BLUE ? TEAM_RED : TEAM_BLUE, 1);

describe('razing every building (D343)', () => {
  it('the castle alone does not end the match while another building stands; the last one does', () => {
    const e = fresh();
    const mine = e.addBuilding(TEAM_BLUE, 'mine', freeTile(e), null);
    raze(e, castle(e, TEAM_BLUE));
    expect(e.phase).not.toBe(PHASE_END);
    expect(e.result).toBeFalsy();
    expect(e.remnants.castleOf(TEAM_BLUE)).toBeNull();
    expect(e.remnants.standing(TEAM_BLUE)).toBe(1);
    raze(e, mine);
    expect(e.phase).toBe(PHASE_END);
    expect(e.result?.winner).toBe(TEAM_RED);
    expect(e.result?.reason).toBe('razed');
  });

  it('a side that still has its castle is not beaten by losing everything else', () => {
    const e = fresh();
    const barracks = e.addBuilding(TEAM_RED, 'barracks', freeTile(e), { unit: 'militia', rarity: 0 });
    raze(e, barracks);
    expect(e.phase).not.toBe(PHASE_END);
    expect(e.remnants.standing(TEAM_RED)).toBe(1);
  });

  it('the guard falls with its castle and never comes back', () => {
    const e = fresh();
    e.addBuilding(TEAM_BLUE, 'mine', freeTile(e), null);
    expect(e.guards[TEAM_BLUE]!.dead).toBeFalsy();
    raze(e, castle(e, TEAM_BLUE));
    expect(e.guards[TEAM_BLUE]!.dead).toBeTruthy();
    for (let i = 0; i < GUARD.respawn * 3; i++) e.step(null);
    expect(e.phase).not.toBe(PHASE_END);
    expect(e.guards[TEAM_BLUE]!.dead).toBeTruthy();
    expect(e.guards[TEAM_RED]!.dead).toBeFalsy();
  });

  it('the enemy marches on the castle while it stands, then on the nearest building left', () => {
    const e = fresh();
    const far = e.addBuilding(TEAM_BLUE, 'mine', freeTile(e), null);
    expect(e.remnants.goalField(TEAM_BLUE)).toBe(e.flow[TEAM_BLUE]);
    raze(e, castle(e, TEAM_BLUE));
    const f = e.remnants.goalField(TEAM_BLUE);
    expect(f).not.toBe(e.flow[TEAM_BLUE]);
    expect(f[far.tile]).toBe(0);
    expect(f[baseTile(TEAM_BLUE)]).toBeGreaterThan(0);
    // a second building nearer the rubble takes over the tiles around it
    const near = e.addBuilding(TEAM_BLUE, 'mine', freeTile(e, baseTile(TEAM_BLUE) + 1), null);
    const g = e.remnants.goalField(TEAM_BLUE);
    expect(g[near.tile]).toBe(0);
    expect(g[baseTile(TEAM_BLUE)]).toBeLessThanOrEqual(f[baseTile(TEAM_BLUE)]!);
  });

  it('a restored engine plays on to the same hash after a castle fell', () => {
    const e = fresh(true);
    e.addBuilding(TEAM_BLUE, 'mine', freeTile(e), null);
    for (let i = 0; i < 300; i++) e.step(null);
    raze(e, castle(e, TEAM_BLUE));
    for (let i = 0; i < 60; i++) e.step(null);
    const copy = Engine.restore(JSON.parse(JSON.stringify(e.snapshot())));
    for (let i = 0; i < 1500 && e.phase !== PHASE_END; i++) {
      e.step(null);
      copy.step(null);
    }
    expect(copy.hash()).toBe(e.hash());
  });
});
