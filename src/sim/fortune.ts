// Fortune (Engine.fortune): the odds a side with luck (SideSetup.luck, rules.ts LUCK, D169) gets
// at the moment of a flip, where the layout's tilt (layoutTilt.ts) could not reach: a mystery's
// roll, and the filler card or barracks a tile gets when it comes free again (rubble). A side at
// luck -1 gets exactly the printed odds, draw for draw; any other side still takes ONE draw from
// the same stream per roll, so a replay stays in step whatever the weights were.
//
// No state of its own: the empty mysteries in a row and the spent rescue are the team's (TeamState
// dry, rescued), hashed and snapshotted with the rest.

import { CardLayout, zoneOf } from './cardLayout';
import type { Engine } from './engine';
import { hexDist } from './hex';
import { LayoutTilt } from './layoutTilt';
import { baseTile, type Tile } from './map';
import { comebackPct, enemyOf, LUCK, MYSTERY, MYSTERY_W_TOTAL, OF_BAR1, OF_BAR2, OF_TOWER, OFFER_LIST, OFFER_W_TOTAL } from './rules';

/** Why a mystery came out the way it did (SimEvent.why), the strongest hand that was on it:
 *  0 the printed odds, 1 the tier's tilt, 2 being behind, 3 the pity, 4 the first mystery,
 *  5 the rescue. Read by the match's stats and the telemetry, never shown. */
export const WHY_BASE = 0, WHY_TILT = 1, WHY_BEHIND = 2, WHY_PITY = 3, WHY_FIRST = 4, WHY_RESCUE = 5;

export class Fortune {
  private readonly e: Engine;

  constructor(e: Engine) {
    this.e = e;
  }

  luckOf(team: number): number {
    return this.e.setupOf(team).luck;
  }

  /** A mystery flipped by `team`: which MYSTERY entry it gives, and why. */
  mysteryRoll(team: number): { roll: number; why: number } {
    const e = this.e;
    const luck = this.luckOf(team);
    if (luck < 0) return { roll: Fortune.pick(MYSTERY.map((m) => m.w), e.rng.loot.int(MYSTERY_W_TOTAL)), why: WHY_BASE };
    const T = e.team[team];
    const { w, why } = this.mysteryWeights(team);
    const roll = Fortune.pick(w, e.rng.loot.int(w.reduce((s, x) => s + x, 0)));
    if (why === WHY_RESCUE) T.rescued = 1;
    T.dry = roll === 0 ? T.dry + 1 : 0;
    return { roll, why };
  }

  /** The weights a mystery of `team`'s rolls from now (luck >= 0), and the strongest reason they
   *  differ from the printed ones. */
  mysteryWeights(team: number): { w: number[]; why: number } {
    const e = this.e;
    const T = e.team[team];
    const tier = Math.max(0, this.luckOf(team));
    if (!T.rescued && this.inDanger(team)) {
      return { w: MYSTERY.map((m) => (m.squad && m.squad.rarity >= 2 ? m.w + LUCK.mysteryTilt[MYSTERY.indexOf(m)]! * tier : 0)), why: WHY_RESCUE };
    }
    const w = MYSTERY.map((m, k) => Math.max(0, m.w + LUCK.mysteryTilt[k]! * tier));
    let why = tier > 0 ? WHY_TILT : WHY_BASE;
    const off = Math.trunc((Math.min(LUCK.behindMax, LUCK.behindPer * e.economy.behindBy(team)) * comebackPct(e.playT)) / 100);
    if (off > 0) {
      w[0] -= off;
      why = WHY_BEHIND;
    }
    w[0] = Math.max(w[0], Math.min(LUCK.emptyFloor, MYSTERY[0].w));
    if (T.dry >= LUCK.dryNone) {
      w[0] = 0;
      why = WHY_PITY;
    } else if (T.dry >= LUCK.dryHalf) {
      w[0] = w[0] >> 1;
      why = WHY_PITY;
    }
    if (tier >= LUCK.firstFrom && T.built.mystery <= 1) {
      w[0] = 0;
      why = WHY_FIRST;
    }
    return { w, why };
  }

  /** The castle below LUCK.rescueHp percent and an enemy troop within LUCK.rescueDist tiles of it;
   *  once the castle is rubble (D343, the match goes on while a building stands), an enemy troop
   *  that close to the nearest building the side has left. */
  private inDanger(team: number): boolean {
    const e = this.e;
    const base = e.remnants.castleOf(team);
    if (base && base.hp * 100 >= base.maxhp * LUCK.rescueHp) return false;
    const home = e.tiles[baseTile(team)];
    const field = base ? null : e.remnants.fieldOf(team);
    const foe = enemyOf(team);
    for (const u of e.units) {
      if (u.team !== foe || !u.alive) continue;
      const t = e.tileAt(u.x, u.y);
      if (!t) continue;
      if (field ? field[t.i]! <= LUCK.rescueDist : hexDist(t.c, t.r, home.c, home.r) <= LUCK.rescueDist) return true;
    }
    return false;
  }

  /** The filler card a tile that came free again shows `team`: the printed weights, or for a side
   *  with luck the layout's tilt (bar1 weight to a tower near home, to bar2 in the middle zone). */
  fillerCard(team: number, tile: Tile): number {
    const e = this.e;
    const luck = this.luckOf(team);
    if (luck <= 0) return CardLayout.fillerCard(e.rng.offer);
    const home = e.tiles[baseTile(team)];
    const z = zoneOf(hexDist(tile.c, tile.r, home.c, home.r));
    const w = OFFER_LIST.map((o) => o.w);
    if (z <= 2) {
      const m = Math.min(w[OF_BAR1], LUCK.fillerShift * luck);
      w[OF_BAR1] -= m;
      w[z <= 1 ? OF_TOWER : OF_BAR2] += m;
    }
    return Fortune.pick(w, e.rng.offer.int(OFFER_W_TOTAL));
  }

  /** What a barracks built on rubble trains for `team`: its grade's odds, tilted by the side's luck. */
  barracksRarity(team: number, oi: number): number {
    const e = this.e;
    const luck = this.luckOf(team);
    if (luck <= 0) return CardLayout.rollRarity(e.rng.loot, oi);
    const rar = LayoutTilt.tiltedRar(oi, luck);
    if (!rar) return 0;
    return Fortune.pick(rar, e.rng.loot.int(100));
  }

  /** The entry a draw `r` (0 .. sum of w - 1) lands on. */
  static pick(w: readonly number[], r: number): number {
    for (let k = 0; k < w.length - 1; k++) {
      r -= w[k];
      if (r < 0) return k;
    }
    return w.length - 1;
  }
}
