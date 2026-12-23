// The gear's numbers (owner: the `gear` session, phase 5; META-PLAN.md 5.7): what drops, what a piece
// gives, what forging and rolling again cost and what a piece is taken apart for.
// Tables only, no logic and no save: the calibration changes what is in here and nothing else.
//
// Every percentage is whole, because the setup of a match is: +0.2% on every troop would be a level
// that does nothing. What is small is therefore given to a few troops and not to all of them.

/** Not what a full bag gives any more: a piece it has no room for comes as its `salvage` below, by
 *  grade (wallet.ts). Only GearPanel.ts still reads this; it goes once that does not. */
export const GEAR_FULL_FORGE = 5;

export const GEAR_ECONOMY = {
  slots: 6,
  /** Percent of the arena's and the expedition's won matches that drop a piece, and of which grade
   *  it is (ordinary, rare, epic, legendary). The very first win with the gear open always drops one. */
  arenaDrop: 12,
  expedDrop: 40,
  odds: [55, 30, 12, 3],

  /** What each slot (gearId order: helmet, armor, gloves, boots, weapon, ring) raises, and by how
   *  much on every troop, whatever its grade. */
  does: ['hp', 'hp', 'atk', 'hp', 'atk', 'atk'],
  main: 1,
  /** Affixes by grade, and in a hundred of them how many are of the double sort. */
  affixes: [0, 1, 2, 3],
  double: [0, 5, 10, 20],
  /** What an affix adds, in percent; the double sort twice that. By troop in UNIT_KEYS order, about the
   *  same worth each (percent x the troop's say in economy/power.ts). 0: never rolled, the matches
   *  did not show that it does anything (docs/meta/gear.md 3). */
  affix: {
    hp: [2, 1, 3, 2, 0, 4, 6, 3, 6, 8],
    atk: [2, 1, 3, 2, 2, 0, 6, 3, 0, 8],
    tower: 2, raze: 6, castle: 0, guard: 9,
  },

  /** Forging: each level gives the next pair of troops 1% more of what the slot raises, so five levels
   *  are 1% on every troop. The pairs weigh about the same in a match. From level i to i+1 it costs
   *  a + b x i, in stones and in crowns. */
  lvMax: 10,
  pairPct: 1,
  pairs: [[1, 9], [0, 5], [4, 6], [2, 7], [3, 8]],
  stones: { a: 8, b: 6 },
  crowns: { a: 145, b: 100 },

  /** Rolling a piece's affixes again, in stones by grade; and in gems for each affix held on to. */
  reroll: [0, 10, 15, 25],
  hold: 20,

  /** Stones a piece is taken apart for, by grade; what was forged into it comes back whole on top.
   *  Also what a piece comes as when the bag is full (metaState.ts GEAR_MAX). */
  salvage: [2, 5, 14, 50],

  /** The same in percent on every troop, hp and damage alike, for the long simulation, which knows no
   *  affixes (scripts/lab/econDepth.ts): a piece by its grade, and a level. Read off the above;
   *  gear.test.ts keeps them to it. */
  grade: [0.5, 0.66, 0.84, 1.06],
  perLevel: 0.1,
} as const;
