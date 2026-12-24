// The mounts: the numbers (owner: the `mounts` session, phase 5; META-PLAN.md 5.7). What they come to
// over ninety days and in the matches is measured in docs/meta/mounts.md.
// Tables only, no logic and no save: the calibration changes what is in here and nothing else.

/** What a mount gives at the top grade as the main one, percent more: every troop's hp and damage,
 *  the castle's and mines' payouts, the towers, the guard, the damage to buildings, the castle's hp. */
export interface MountGift {
  hp?: number;
  atk?: number;
  income?: number;
  tower?: number;
  guard?: number;
  raze?: number;
  castle?: number;
}

/** An egg in a nest: its hours, the grade that comes out, and how often it is this one, percent. */
export interface EggKind {
  hours: number;
  grade: number;
  odds: number;
}

/** All eight are worth the same in a match, by the power's own weights (core/power.ts). What differs
 *  is where it comes from: the first pays for more troops, the bear's last longer, the boar's hit harder. */
const KINDS: readonly MountGift[] = [
  /* goat          */ { income: 6, hp: 4.7 },
  /* boar          */ { atk: 11.4 },
  /* ram           */ { atk: 7.9, hp: 2, raze: 15 },
  /* stag          */ { hp: 6.3, atk: 6.3 },
  /* bear          */ { hp: 14 },
  /* lizard        */ { atk: 5.5, hp: 4, tower: 15 },
  /* griffin       */ { atk: 7.6, income: 3 },
  /* dragon turtle */ { hp: 12.4, castle: 15, guard: 15 },
];

/** Common, rare, epic. */
const EGGS: readonly EggKind[] = [
  { hours: 4, grade: 1, odds: 84 },
  { hours: 8, grade: 2, odds: 13 },
  { hours: 12, grade: 3, odds: 3 },
];

export const MOUNTS_ECONOMY = {
  gradeMax: 9,
  kinds: KINDS,
  /** A grade's part of the numbers above, percent. Each step is worth more than 1.3 of the one
   *  before, so that the main mount and a helper made into one never leave the team weaker. */
  curve: [10, 14, 19, 25, 33, 44, 58, 76, 100],
  /** What a helper gives of its own numbers, percent. */
  helper: 30,
  eggs: EGGS,
  /** The first eggs there are, all at once as the mounts open: common ones, out in a minute. */
  first: 3, firstMinutes: 1,
  /** An expedition's match that gives an egg when it is won, once a day. */
  expedAt: 3, expedEggs: 1,
  /** The commander's level of each nest. */
  nestAt: [16, 16, 25],
  /** Hatching sooner: gems for each hour left, and the hours an ad takes off. */
  gemsPerHour: 5, adHours: 2,
};
