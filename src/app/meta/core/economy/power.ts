// What each part of a setup is worth in power, the one integer the player sees beside their name
// (owner: `calib`, which measures these against win rates; until then they are a draft). The
// standard side is STANDARD. Every percent of a part is worth its weight's share of STANDARD, and
// the weights add up to 1: a side with everything 10% better reads 10% more.

export const POWER = {
  STANDARD: 1000,
  /** The troops together, then each rarity's say in them (common, rare, epic, legendary): what
   *  is on the board most counts most. */
  units: 0.72,
  rarity: [4, 3, 2, 1.5],
  castle: 0.06, income: 0.1, tower: 0.04, guard: 0.04, raze: 0.04,
  /** Things there from the start, each in shares of STANDARD: per 10 gold, per watchtower, for a
   *  barracks of each rarity; a relic per level. */
  gold10: 0.006, towers: 0.015, barracks: [0.02, 0.035, 0.05, 0.08], relic: 0.01,
} as const;
