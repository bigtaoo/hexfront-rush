// Who a barracks trains, and what a side has on the board before the first card: the troop a
// rarity gives (weighted, D263) and the setup's barracks and towers beside the castle.

import type { Engine } from './engine';
import { baseTile } from './map';
import { enemyOf, UNITS, UNITS_BY_RARITY, type UnitKey } from './rules';

/** The draws (Engine.muster). It keeps no state of its own: the rolls come off the engine's loot
 *  stream, so a replay and both ends of an online match draw the same troops. */
export class Muster {
  private readonly e: Engine;

  constructor(e: Engine) {
    this.e = e;
  }

  /** The troop a card of this rarity gives: one roll on the loot stream, each of the rarity's
   *  troops as likely as its draw weight (rules.ts `draw`). The support troops weigh a little less
   *  than the fighters (D263), so a side's army is still mostly the troops that hold a lane. */
  pickUnit(rarity: number): UnitKey {
    const list = UNITS_BY_RARITY[rarity]!;
    let total = 0;
    for (const k of list) total += UNITS[k].draw;
    let r = this.e.rng.loot.int(total);
    for (const k of list) {
      r -= UNITS[k].draw;
      if (r < 0) return k;
    }
    return list[list.length - 1]!;
  }

  /** What the side's setup puts next to its castle from the start: a barracks, then towers, each
   *  on the free neighbour nearest the enemy castle. */
  startBuildings(team: number): void {
    const e = this.e;
    const S = e.setupOf(team);
    const home = e.tiles[baseTile(team)];
    const foe = e.flow[enemyOf(team)]!;
    const spot = (): number => {
      let best = -1;
      for (const n of home.nb) {
        const t = e.tiles[n];
        if (t.obst || t.bld) continue;
        if (best < 0 || foe[n] < foe[best]) best = n;
      }
      return best;
    };
    if (S.barracks >= 0) {
      const ti = spot();
      if (ti >= 0) e.addBuilding(team, 'barracks', ti, { unit: this.pickUnit(S.barracks), rarity: S.barracks });
    }
    for (let k = 0; k < S.towers; k++) {
      const ti = spot();
      if (ti >= 0) e.addBuilding(team, 'tower', ti, null);
    }
  }
}
