// The city's buildings: the numbers (owner: the `city` session; META-PLAN.md 5.2). Tables only, no
// logic and no save: the calibration changes what is in here and nothing else. Every percentage may be
// a fraction, and the pages, their words and the tests read it from here.
//
// The prices are the ones `econ` has simulated (docs/meta/econ.md 4.2), what a level brings is what
// `calib` has measured. The engine plays whole percents: a side's shares are added up as they are and
// rounded once (core/loadoutDraft.ts), so +0.4 is a full percent every two to three levels and +0.5
// every second one, and the levels between change nothing in a match (docs/meta/city.md 2 lists them).

/** `plans[i]` and `crowns[i]` are the price of the step from level i + 1 to i + 2, the same for all
 *  four: twenty-nine steps to level 30 (metaState.ts BUILD_LV_MAX). A list of three is what the
 *  building brings from the levels in `steps` on, each the whole of it and not what it adds. */
export const CITY_ECONOMY = {
  plans: [3, 4, 6, 8, 10, 12, 14, 17, 20, 22, 25, 27, 29, 32, 34, 37, 39, 41, 43, 45, 47, 49, 51, 54, 57, 60, 63, 66, 69],
  crowns: [40, 70, 110, 150, 190, 230, 270, 300, 330, 360, 390, 420, 450, 480, 560, 680, 800, 930, 1060, 1200, 1350, 1500, 1650, 1800, 1950, 2100, 2250, 2400, 2550],
  steps: [10, 20, 30],
  /** Percent of the castle's hp a level; percent on the guards' hp and damage. */
  castle: { hp: 3, guard: [25, 50, 100] },
  /** Percent of the income a level; gold on top of the starting gold. */
  mine: { income: 0.4, gold: [15, 30, 50] },
  /** Percent of the towers' damage a level; towers beside the castle from the start. */
  tower: { dmg: 3, towers: [0, 1, 2] },
  /** Percent of every troop's hp a level; the rarity of the barracks beside the castle from the start,
   *  -1 for none. */
  barracks: { hp: 0.5, rarity: [-1, 0, 1] },
} as const;
