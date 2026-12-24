// The expedition: the numbers (owner: the `exped` session, phase 2; META-PLAN.md 6.2), as `econ`
// simulated them (docs/meta/econ.md 4.8, scripts/lab/econExped.ts): the five rivals' strength, what
// each fight won gives, the medals' shop; and the six buffs.
// Tables only, no logic and no save: the calibration changes what is in here and nothing else.

import { g } from '../gift';

export const EXPED_ECONOMY = {
  /** Each rival's power, percent of the run's base: the base of the player's small arena tier
   *  (tierTable.ts) or `own` percent of the player's own power, whichever is more (D555). As measured over
   *  whole runs (docs/meta/fix/exped.md): the first is won about three times in four or more (D558). */
  rivals: [80, 94, 108, 122, 136],
  own: 98,
  /** Past the top tier's power, `own` goes up evenly with the player's power, from `from` to `to`,
   *  to this (foeBase.ts): for whoever has nearly everything there is (D611). */
  strong: { from: 3600, to: 7000, own: 102 },
  steps: [
    [g('crowns', 25), g('medal', 8)],
    [g('crowns', 30), g('medal', 10), g('plans', 1)],
    [g('crowns', 40), g('medal', 14), g('plans', 1)],
    [g('crowns', 50), g('medal', 18), g('plans', 2)],
    [g('crowns', 70), g('medal', 26), g('plans', 3)],
  ],
  /** Medals for goods; a card row's cards are of the troop the player names. `daily`: times a day. */
  shop: {
    plans: { price: 10, n: 2, daily: 3 },
    common: { price: 8, n: 4, daily: 2 },
    rare: { price: 12, n: 3, daily: 2 },
    epic: { price: 18, n: 2, daily: 2 },
    legendary: { price: 30, n: 1, daily: 2 },
    /** Relic shards, once there are relics to raise with them. */
    shards: { price: 12, n: 2, daily: 1 },
    /** The only row paid in crowns. */
    plansForCrowns: { price: 400, n: 2, daily: 2 },
  },
  /** The buffs' strength: gold at the start, and percent: every troop's damage, the castle's hp given
   *  back at once, the guard's and the towers' strength, damage to buildings, income. */
  buffs: { gold: 30, army: 10, heal: 20, guard: 25, wreck: 20, income: 10 },
  /** The least hp, in percent, the castle goes into a fight with, however the last one ended. */
  castleMin: 10,
} as const;
