// Fighting (combat.ts), the parts the golden hashes pin but do not describe: the troop cap and
// which barracks fills a freed slot, what a building's fall leaves behind, the castle ending the
// match, and who may claim a tile.

import { describe, expect, it } from 'vitest';
import { Engine } from './engine';
import { LAND_HOLD, PHASE_END, TEAM_BLUE, TEAM_NONE, TEAM_RED, UNIT_CAP, type UnitKey } from './rules';
import { baseTile } from './map';
import type { Building } from './types';

const fresh = () => new Engine({ seed: 31, aiBlue: false, aiRed: false });

/** A free tile of the team's half, nowhere near the castle. */
function freeTile(e: Engine, from = 0): number {
  for (let i = from; i < e.tiles.length; i++) {
    const t = e.tiles[i]!;
    if (!t.obst && !t.bld) return i;
  }
  throw new Error('no free tile');
}

/** A barracks that will train `unit` the moment updateBuildings looks at it. */
function readyBarracks(e: Engine, team: number, unit: UnitKey, rarity: number, from: number): Building {
  const b = e.addBuilding(team, 'barracks', freeTile(e, from), { unit, rarity });
  b.spawnT = 0;
  return b;
}

const aliveOf = (e: Engine, team: number) => e.units.filter((u) => u.alive && u.team === team).length;

describe('the troop cap', () => {
  it('stops a barracks, and the freed slot goes to the rarest one waiting', () => {
    const e = fresh();
    const common = readyBarracks(e, TEAM_BLUE, 'militia', 0, 0);
    const best = readyBarracks(e, TEAM_BLUE, 'colossus', 3, common.tile + 1);
    while (aliveOf(e, TEAM_BLUE) < UNIT_CAP) e.combat.spawnUnit(TEAM_BLUE, 'militia', 1000, 1000, 0);
    expect(aliveOf(e, TEAM_BLUE)).toBe(UNIT_CAP);

    e.combat.updateBuildings();
    expect(aliveOf(e, TEAM_BLUE)).toBe(UNIT_CAP); // full: nobody trains
    expect(best.spawnT).toBe(0); // and the timer stays run out, so a slot fills at once

    e.units.find((u) => u.alive)!.alive = 0;
    common.spawnT = 0;
    best.spawnT = 0;
    e.combat.updateBuildings();
    expect(aliveOf(e, TEAM_BLUE)).toBe(UNIT_CAP);
    expect(e.units.at(-1)!.type).toBe('colossus'); // the better troop, not the first barracks
    expect(best.spawnT).toBeGreaterThan(0);
    expect(common.spawnT).toBe(0); // still waiting its turn
  });

  it('belongs to one side: a full blue army does not stop red', () => {
    const e = fresh();
    const red = readyBarracks(e, TEAM_RED, 'militia', 0, 0);
    while (aliveOf(e, TEAM_BLUE) < UNIT_CAP) e.combat.spawnUnit(TEAM_BLUE, 'militia', 1000, 1000, 0);
    e.combat.updateBuildings();
    expect(aliveOf(e, TEAM_RED)).toBe(1);
    expect(red.spawnT).toBeGreaterThan(0);
  });
});

describe('a building falls', () => {
  it('leaves rubble the other side holds, and takes its card back', () => {
    const e = fresh();
    const ti = freeTile(e);
    const b = e.addBuilding(TEAM_BLUE, 'mine', ti, null);
    const t = e.tiles[ti]!;
    expect(t.owner).toBe(TEAM_BLUE);
    expect(e.team[TEAM_BLUE]!.open[ti]).toBe(1);

    e.events.length = 0;
    e.combat.damage(b, b.maxhp * 99, TEAM_RED, 1);
    expect(b.alive).toBe(0);
    expect(t.bld).toBe(0);
    expect(t.rubble).toBe(1);
    expect(t.owner).toBe(TEAM_RED);
    expect(e.team[TEAM_BLUE]!.open[ti]).toBe(0);
    expect(e.blds).not.toContain(b);
    expect(e.ent(b.id)).toBeFalsy();
    expect(e.events.map((x) => x.type)).toContain('bldDown');
  });

  it('takes twice as long from a troop with no siege strength', () => {
    const e = fresh();
    const plain = e.addBuilding(TEAM_BLUE, 'mine', freeTile(e), null);
    const hard = e.addBuilding(TEAM_RED, 'mine', freeTile(e, plain.tile + 1), null);
    e.combat.damage(plain, 100, TEAM_RED, 1);
    e.combat.damage(hard, 100, TEAM_BLUE, 2);
    expect(plain.maxhp - plain.hp).toBe((hard.maxhp - hard.hp) / 2);
  });

  it('the last building ends the match for the side that broke it (here the castle, D343)', () => {
    const e = fresh();
    const home = e.blds.find((b) => b.type === 'base' && b.team === TEAM_BLUE)!;
    expect(home.tile).toBe(baseTile(TEAM_BLUE));
    e.combat.damage(home, home.maxhp * 99, TEAM_RED, 1);
    expect(e.phase).toBe(PHASE_END);
    expect(e.result?.winner).toBe(TEAM_RED);
    expect(e.result?.reason).toBe('razed');
  });
});

describe('claiming a tile', () => {
  it('takes open ground, never a rock and never the ground an enemy building stands on', () => {
    const e = fresh();
    const open = e.tiles[freeTile(e)]!;
    open.owner = TEAM_NONE;
    e.combat.claimTile(TEAM_RED, open);
    expect(open.owner).toBe(TEAM_RED);

    const rock = e.tiles.find((t) => t.obst)!;
    const was = rock.owner;
    e.combat.claimTile(TEAM_RED, rock);
    expect(rock.owner).toBe(was);

    const theirs = e.tiles[e.addBuilding(TEAM_BLUE, 'mine', freeTile(e, open.i + 1), null).tile]!;
    e.combat.claimTile(TEAM_RED, theirs);
    expect(theirs.owner).toBe(TEAM_BLUE);
  });

  it('a tile under your own building is still yours to stand on', () => {
    const e = fresh();
    const mine = e.tiles[e.addBuilding(TEAM_RED, 'mine', freeTile(e), null).tile]!;
    mine.owner = TEAM_NONE;
    e.combat.claimTile(TEAM_RED, mine);
    expect(mine.owner).toBe(TEAM_RED);
  });
});

describe('where a trained troop stands (D180)', () => {
  /** A blue barracks on an inland tile whose six neighbours are all open ground. */
  function inland(e: Engine): Building {
    const home = e.tiles.find((t, i) => i > 20 && !t.obst && !t.bld && t.nb.length === 6 &&
      t.nb.every((n) => !e.tiles[n]!.obst && !e.tiles[n]!.bld && !e.tiles[n]!.rubble))!;
    const b = e.addBuilding(TEAM_BLUE, 'barracks', home.i, { unit: 'militia', rarity: 0 });
    for (const n of home.nb) e.tiles[n]!.owner = TEAM_BLUE;
    e.units.length = 0;
    return b;
  }
  const train = (e: Engine, b: Building) => {
    b.spawnT = 0;
    e.combat.updateBuildings();
    return e.units.at(-1)!;
  };

  it('is the centre of a free tile beside the barracks, the one nearest the enemy castle', () => {
    const e = fresh();
    const b = inland(e);
    const u = train(e, b);
    const t = e.tileAt(u.x, u.y)!;
    expect(e.tiles[b.tile]!.nb).toContain(t.i);
    expect([u.x, u.y]).toEqual([t.x, t.y]);
    expect(u.tile).toBe(t.i);
    const field = e.flow[TEAM_RED]!;
    expect(field[t.i]).toBe(Math.min(...e.tiles[b.tile]!.nb.map((n) => field[n]!)));
  });

  it('skips a tile someone stands on, a building, a rock, rubble and enemy ground', () => {
    const e = fresh();
    const b = inland(e);
    const nb = e.tiles[b.tile]!.nb;
    e.tiles[nb[0]!]!.obst = 'rock';
    e.tiles[nb[1]!]!.rubble = 1;
    e.addBuilding(TEAM_BLUE, 'mine', nb[3]!, null); // claims the ground around it: before the red tile
    e.tiles[nb[2]!]!.owner = TEAM_RED;
    e.combat.spawnUnit(TEAM_RED, 'militia', e.tiles[nb[4]!]!.x, e.tiles[nb[4]!]!.y, 0);
    const u = train(e, b);
    expect(u.tile).toBe(nb[5]);
    // the next one has nowhere empty left: it stands with the fewest, and still not on enemy ground
    const v = train(e, b);
    expect([nb[4], nb[5]]).toContain(v.tile);
  });

  it('comes out on the barracks tile when no neighbour is open ground', () => {
    const e = fresh();
    const b = inland(e);
    for (const n of e.tiles[b.tile]!.nb) e.tiles[n]!.obst = 'rock';
    const u = train(e, b);
    expect(e.tileAt(u.x, u.y)!.i).toBe(b.tile);
  });

  it('stands on that centre while it lands, then marches', () => {
    const e = fresh();
    const b = inland(e);
    const u = train(e, b);
    const at = [u.x, u.y];
    for (let k = 0; k < LAND_HOLD; k++, e.tick++) {
      e.troops.update();
      expect([u.x, u.y]).toEqual(at);
    }
    for (let k = 0; k < 5; k++, e.tick++) e.troops.update();
    expect([u.x, u.y]).not.toEqual(at);
  });

  it('fights while it lands: the hold is on its feet, not its arms', () => {
    const e = fresh();
    const b = inland(e);
    const u = train(e, b);
    // an enemy inside its reach (militia: 0.9 tiles) on the tick it is born; its first swing is
    // due at half its rate, 13 ticks, inside the 17-tick hold
    const foe = e.combat.spawnUnit(TEAM_RED, 'militia', u.x + 600, u.y, 0);
    const at = [u.x, u.y];
    let hitAt = -1;
    for (let k = 0; k < LAND_HOLD && hitAt < 0; k++, e.tick++) {
      e.troops.update();
      if (foe.hp < foe.maxhp) hitAt = k;
    }
    expect(hitAt).toBeGreaterThanOrEqual(0);
    expect(u.tgt).toBe(foe.id);
    // and it has not walked: only the crowd's nudge can have moved it, well under a step
    expect(Math.abs(u.x - at[0]!) + Math.abs(u.y - at[1]!)).toBeLessThan(100);
  });

  it('is the same on a second run of the same match', () => {
    const at = () => {
      const e = fresh();
      const b = inland(e);
      return [train(e, b), train(e, b), train(e, b)].map((u) => [u.x, u.y]);
    };
    expect(at()).toEqual(at());
  });
});
