// The relics' numbers (owner: the `relics` session; META-PLAN.md 5.6). Tables only, no logic and no
// save. The prices are the ones `econ` has simulated (docs/meta/econ.md 4.4); what a level gives is
// measured in matches between two AIs, relic by relic (docs/meta/relics.md 2).

/** The shards a relic already owned comes as. */
export const RELIC_DUP_SHARDS = 10;

/** What a relic can give, beyond what the engine plays itself. Percent unless it says otherwise. */
export type RelicStat =
  /** Gold on top of the starting gold; the castle's and the mines' payouts. */
  | 'gold' | 'income'
  /** The guards' hp and damage; the watchtowers' damage; damage to buildings. */
  | 'guard' | 'tower' | 'raze'
  /** Every troop's damage, every troop's hp. */
  | 'atk' | 'hp'
  /** How many rarities better the barracks from the start is; one where there is none is common. */
  | 'camp';

/** A relic's stats, each with its amount at levels 1 to 10, the whole of it. Whole numbers, since a match
 *  plays whole percents, and the first stat grows with every level: no level is bought for nothing. */
export type RelicGives = Partial<Record<RelicStat, readonly number[]>>;

const GIVES: Readonly<Record<number, RelicGives>> = {
  /** The banner. Its squad is the engine's (sim/traits.ts, from engine 44) and is worth about 5 points at the
   *  top by itself; the damage brings it level with the others. */
  1: { atk: [1, 2, 2, 3, 4, 4, 5, 6, 6, 7] },
  /** The golden cup. Not more gold: from about +120 a match turns on it alone and is over early (D543). */
  2: { gold: [20, 28, 36, 45, 54, 63, 72, 81, 90, 100], income: [2, 2, 2, 3, 3, 3, 4, 4, 5, 5] },
  /** The guardian stone. */
  3: { guard: [30, 38, 46, 54, 62, 70, 78, 86, 93, 100], tower: [6, 9, 12, 15, 18, 21, 24, 27, 31, 35] },
  /** The battering ram. */
  4: { raze: [15, 19, 23, 27, 31, 35, 39, 43, 46, 50], atk: [2, 2, 2, 3, 3, 3, 4, 4, 5, 5] },
  /** The war horn. */
  5: { hp: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13], camp: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
};

export const RELICS_ECONOMY = {
  /** The first set: 5 of them. A pull gives a relic (percent, one at the latest on the pity's pull) or shards. */
  n: 5, one: 150, odds: 6, pity: 20, shards: 3, lvMax: 10,
  /** The one every player is given when the relics open: the banner, which can be seen at work (D693). */
  first: 1,
  /** Pulls a week for nothing (D694). */
  freeWeekly: 1,
  /** Shards and crowns from level i + 1 to i + 2. */
  up: [10, 15, 22, 30, 40, 52, 66, 82, 100],
  crowns: [200, 300, 450, 600, 800, 1000, 1300, 1600, 2000],
  gives: GIVES,
} as const;
