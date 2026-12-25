// Everything that stands on the board is made here (taken out of engine.ts and combat.ts): the
// castle guards, the buildings and the troops. Each takes the next id, so the order they are made in
// is part of the match.

import type { Engine } from './engine';
import { ticks } from './fixed';
import { BUILD, TEAM_BLUE, UNITS, type BuildingType, type UnitKey } from './rules';
import type { Building, Guard, Unit } from './types';

/** Makes the entities and puts them in the engine's lists (Engine.entities). */
export class EntityFactory {
  private readonly e: Engine;

  constructor(e: Engine) {
    this.e = e;
  }

  /** The guard of `team`'s castle, at its post. */
  guard(team: number): Guard {
    const e = this.e;
    const spots = e.spots[team]!;
    const st = e.tiles[spots.start], hp = e.power.guardHp(team);
    const g: Guard = {
      kind: 'guard', team, id: e.nextId++, x: st.x, y: st.y, px: st.x, py: st.y, hp, maxhp: hp,
      cd: 0, dead: 0, respT: 0, wp: spots.start, waitT: 0, face: team === TEAM_BLUE ? -1 : 1,
      lastHit: -1000, hitT: -1000, aim: 0, moving: 0, regen: 0,
    };
    e.ents.set(g.id, g);
    return g;
  }

  /** A building of `team` on tile `ti`, which it claims with the ground around it; a barracks says
   *  whom it trains. */
  building(team: number, type: BuildingType, ti: number, barracks: { unit: UnitKey; rarity: number } | null): Building {
    const e = this.e;
    const t = e.tiles[ti];
    const def = BUILD[type];
    const b: Building = {
      kind: 'bld', type, team, id: e.nextId++, tile: ti, x: t.x, y: t.y, hp: def.hp, maxhp: def.hp,
      timer: 0, cd: 0, alive: 1, hitT: -1000, bornT: e.tick,
      unit: barracks ? barracks.unit : '', rarity: barracks ? barracks.rarity : -1,
      spawnT: barracks ? ticks(1.5) : 0,
    };
    t.bld = b.id;
    e.team[team].open[ti] = 1;
    t.rubble = 0;
    t.owner = team;
    e.claims.claimAround(team, ti);
    e.blds.push(b);
    e.ents.set(b.id, b);
    return b;
  }

  /** A troop of `team` at (x, y), out of the barracks `barId` (0: none). */
  unit(team: number, type: UnitKey, x: number, y: number, barId: number): Unit {
    const e = this.e;
    const def = UNITS[type];
    const hp = e.power.unitHp(team, type);
    const t = e.tileAt(x, y);
    const u: Unit = {
      kind: 'unit', type, team, id: e.nextId++, x, y, px: x, py: y, hp, maxhp: hp,
      cd: Math.trunc(def.rate / 2), alive: 1, tgt: 0, retT: 0, step: -1, tile: t ? t.i : -1, bar: barId,
      hitT: -1000, lungeT: -1000, face: team === TEAM_BLUE ? 1 : -1, lane: e.rng.unit.int(1000), bornT: e.tick, mate: 0, casts: def.casts,
    };
    e.traits.born(u);
    e.units.push(u);
    e.ents.set(u.id, u);
    e.emit('spawn', { team, x, y, unit: type });
    return u;
  }
}
