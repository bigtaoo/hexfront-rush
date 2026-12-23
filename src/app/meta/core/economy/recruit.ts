// Recruiting: the numbers (owner: the `recruit` session; META-PLAN.md 5.3, docs/meta/econ.md 4.3).
// The troops' pool is made of these (recruit/pool.ts), and the simulator pulls by the same table.
//
// What a pull is worth: with the guarantee counted in, a legendary troop comes in 5.0 pulls of 100
// and not in 3 (docs/meta/recruit.md), which is what the income of 4.1 was simulated with.

export const RECRUIT_ECONOMY = {
  /** Gems for one pull, and for ten at once. A ticket is one pull. */
  one: 100,
  ten: 900,
  /** Percent, by rarity: common, rare, epic, legendary. */
  odds: [55, 30, 12, 3],
  /** The pull that is legendary at the latest, counted from the last one that was. */
  pity: 30,
  /** Cards a pull gives by its rarity, all of one troop. */
  cards: [10, 6, 4, 2],
  /** Pulls a day for nothing (the save knows the day of the last, so it is one or none). */
  freeDaily: 1,
} as const;
