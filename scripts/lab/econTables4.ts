// Phase 4 of the proposed numbers: relics, talents, breakthroughs with the class bonuses, the elite
// campaign. Each table is to be moved to src/app/meta/core/economy/<id>.ts (see econTables1.ts).

import { UNIT_KEYS, type UnitKey } from '../../src/sim/rules';
import { g, gifts, type Gift } from './econGift';

// ---------------- economy/relics.ts (RELICS_ECONOMY, beside RELIC_DUP_SHARDS) ----------------
export const RELICS_P = {
  /** The first set: 5 of them. A pull gives a relic (percent, one at the latest on the pity's
   *  pull) or shards. */
  n: 5, one: 150, odds: 6, pity: 20, shards: 3, lvMax: 10,
  /** The one given when the relics open; pulls a week for nothing. */
  first: 1, freeWeekly: 1,
  /** Shards and crowns from level i + 1 to i + 2. */
  up: [10, 15, 22, 30, 40, 52, 66, 82, 100],
  crowns: [200, 300, 450, 600, 800, 1000, 1300, 1600, 2000],
};

// ---------------- economy/talent.ts (TALENT_ECONOMY) ----------------
export const TALENT_P = {
  /** Points per commander level, three lines of ten nodes of up to five points. */
  perLevel: 1, nodes: 10, points: 5,
  /** What a point in a line is worth, percent, averaged over its nodes. */
  attack: { raze: 0.6, unitAtk: 0.25 },
  defence: { castle: 0.8, guard: 0.8, tower: 0.8, unitHp: 0 },
  economy: { gold: 0.8, crowns: 0.4, idle: 0.6, income: 0 },
};

// ---------------- economy/ascend.ts (ASCEND_ECONOMY) ----------------
export const ASCEND_P = {
  classes: {
    melee: ['militia', 'shield'], ranged: ['slinger', 'bowman', 'adept', 'drake'], heavy: ['ogre', 'breaker', 'colossus'], support: ['healer'],
  } as Record<string, UnitKey[]>,
  /** All of a class at this level: percent more hp and damage for it (the best one counts). */
  at: [5, 10, 15], pct: [4, 8, 12],
  /** A breakthrough: breakthrough cards of the troop, and crowns, at the three levels. */
  cards: [1, 2, 4], crowns: [150, 800, 2500],
  /** What a breakthrough is worth in power, as percent of the troop (its trait is the sim's). */
  worth: 1.5,
};
export const CLASS_OF: readonly string[] = UNIT_KEYS.map((k) => Object.keys(ASCEND_P.classes).find((c) => ASCEND_P.classes[c]!.includes(k))!);

// ---------------- economy/elite.ts (ELITE_ECONOMY) ----------------
export const ELITE_P = {
  /** The rival's power by stage: from the first to the last of the 42. */
  from: 1250, to: 2050,
  clear: (c: number, boss: boolean): Gift[] => gifts(g('crowns', 150 + 50 * c), g('breakcard', boss ? 2 : 1), g('shard', 2 + c), g('gems', boss ? 60 : 0)),
  events: (c: number): Gift[] => gifts(g('plans', 6 + 2 * c)),
  par: (c: number): Gift[] => gifts(g('shard', 2 + c), g('gems', 5)),
  /** Won again, once a day: the one repeatable source of breakthrough cards. */
  daily: [g('breakcard', 1), g('shard', 2)],
};
