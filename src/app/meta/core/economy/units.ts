// The troops' levels: the numbers (owner: the `units` session; META-PLAN.md 5.1, 7.2). Tables only,
// no logic and no save: the calibration changes what is in here and nothing else. The class bonuses
// (5.5) come with phase 4.
//
// The prices are the ones `econ` has simulated (docs/meta/econ.md 4.1); hp and atk are measured
// (docs/meta/calib.md): all ten troops a level up is about one small tier. With about 12 cards a day
// of each common troop, 6 of a rare, 3 of an epic and 1 to 2 of a legendary one, and 500 crowns a day
// going into the troops, the levels come to 2-3 after a day, 5 after a week, 8 after a month and 11
// after three: a little under 7.2 (8-9 and 12), which leaves room for what the later phases give on
// top.

/** `cards[r][i]` and `crowns[i]` are the price of the step from level i + 1 to i + 2: fourteen steps
 *  to level 15 (metaState.ts UNIT_LV_MAX). */
export const UNITS_ECONOMY = {
  /** Percent of the standard hp and damage that every level after the first adds. */
  hp: 4,
  atk: 4,
  /** The troop's own cards, by its rarity: common, rare, epic, legendary. */
  cards: [
    [4, 8, 16, 30, 50, 70, 100, 140, 190, 250, 330, 430, 560, 720],
    [2, 4, 8, 15, 25, 36, 52, 72, 98, 130, 170, 220, 285, 365],
    [2, 3, 5, 9, 14, 20, 28, 38, 50, 66, 86, 110, 140, 180],
    [1, 2, 4, 6, 10, 14, 19, 26, 34, 44, 56, 72, 92, 120],
  ],
  /** The same for every troop: a level is worth as much on each. */
  crowns: [20, 40, 70, 120, 190, 280, 400, 550, 730, 950, 1200, 1500, 1850, 2250],
  /** Crowns for each card of a troop that is at the top level, by its rarity (docs/meta/econ.md 4.1). */
  spare: [2, 4, 10, 60],
} as const;
