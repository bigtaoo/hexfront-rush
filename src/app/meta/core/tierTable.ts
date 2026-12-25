// The arena's tiers and the power a rival has in each. Sixteen small tiers, weakest first: bronze,
// silver, gold, platinum and diamond with III, II, I each, then king. The base is what the
// ladder's whole pace hangs on. What a tier is worth in win rate comes from `calib`; where the tiers
// stand, from `npm run econ`, which has to find the free player where the plan wants them on days 7,
// 30 and 90. After a change to the power formula or to anything players grow by, run it again.

import { Power } from './power';

export const BIG_TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'king'] as const;
export type BigTier = (typeof BIG_TIERS)[number];

/** Small tiers in each big one; king alone has no steps. */
export const SMALL_TIERS = 3;

export interface Tier {
  /** 0 to 15, as MetaState.arena.rank keeps it. */
  rank: number;
  big: BigTier;
  /** 3, 2, 1 within the big tier; 0 for king, which has points only. */
  step: 0 | 1 | 2 | 3;
  /** The rivals' power here, before the +-5% each one strays. */
  base: number;
}

/** The base power over the standard side's. 6% from each small tier to the next through silver,
 *  where one tier up is about 8 points of win rate and one level more on every troop is about one
 *  tier; 8% to gold and within it, then 10 to 12%, since what a player grows by keeps coming
 *  (relics, talents, gear, mounts) and king is for after the third month (docs/meta/calib.md 7,
 *  raised from gold up by 1 to 5% with D593). */
const BASE: readonly number[] = [
  1.0, 1.06, 1.12, // bronze III II I
  1.19, 1.26, 1.34, // silver
  1.45, 1.56, 1.68, // gold
  1.84, 2.03, 2.25, // platinum
  2.5, 2.79, 3.12, // diamond
  3.48, // king
];

export const TIERS: readonly Tier[] = BASE.map((b, rank) => ({
  rank,
  big: BIG_TIERS[Math.floor(rank / SMALL_TIERS)]!,
  step: (rank === BASE.length - 1 ? 0 : SMALL_TIERS - (rank % SMALL_TIERS)) as Tier['step'],
  base: Math.round(b * Power.STANDARD),
}));
export const KING = TIERS.length - 1;

/** The tier with this rank; one out of range is the nearest there is. */
export const tierOf = (rank: number): Tier => TIERS[Math.max(0, Math.min(KING, Math.floor(rank) || 0))]!;

/** The big tier the small one `rank` is in, 0 to 5: a place in BIG_TIERS. */
export const bigOf = (rank: number): number => Math.floor(tierOf(rank).rank / SMALL_TIERS);

/** The first small tier of the big tier after `rank`'s: whom the promotion match is played against. */
export const nextBig = (rank: number): Tier => tierOf(SMALL_TIERS * (bigOf(rank) + 1));

/** A rival's power at `rank`: the base strayed by up to 5% either way, `roll` in [0, 1). */
export const rivalPower = (rank: number, roll: number): number => Math.round(tierOf(rank).base * (0.95 + 0.1 * roll));
