// The breakthroughs and the class bonuses: the numbers (owner: the `ascend` session, phase 4;
// META-PLAN.md 5.5). Tables only, no logic and no save: the calibration changes what is in here and
// nothing else.
//
// The prices are the ones `econ` has simulated (docs/meta/econ.md 4.12). A troop takes 7 cards for its
// three breakthroughs, all ten 70. The elite campaign pays 49 once (one a stage, two for a chapter's
// last), and one a day for a stage won again, whose troop the player picks: that is the one source that
// never runs dry, so nobody is ever stuck for good.

/** `at`, `cards`, `crowns` and `pct` run over the three tiers. */
export const ASCEND_ECONOMY = {
  /** The troops of each class, by their UNIT_KEYS name; every troop is in one. */
  classes: {
    melee: ['militia', 'shield'],
    ranged: ['slinger', 'bowman', 'adept', 'drake'],
    heavy: ['ogre', 'breaker', 'colossus'],
    support: ['healer'],
  },
  /** The troop's level a breakthrough opens at, and the level all of a class have to be at for its bonus. */
  at: [5, 10, 15],
  /** Percent more hp and damage for a whole class at those levels: the best one counts, they do not add up. */
  pct: [4, 8, 12],
  /** What a breakthrough takes: the troop's own breakthrough cards, and crowns. */
  cards: [1, 2, 4],
  crowns: [150, 800, 2500],
  /** The troops whose breakthroughs open no trait but are worth `worth` percent more hp and damage each.
   *  All ten have one (docs/meta/engine-2.md); one the sim drops for want of a measured effect goes here. */
  plain: [],
  worth: 1.5,
  /** Crowns for each card of a troop that has made all three. */
  spare: 100,
} as const;
