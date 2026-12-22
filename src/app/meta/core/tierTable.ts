// The arena's tiers and the power a rival has in each. Sixteen small tiers, weakest first: bronze,
// silver, gold, platinum and diamond with III, II, I each, then king. The base is what the
// ladder's whole pace hangs on: `calib` changes these numbers and nothing else.

import { Power } from './power';

export const BIG_TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'king'] as const;
export type BigTier = (typeof BIG_TIERS)[number];

export interface Tier {
  /** 0 to 15, as MetaState.arena.rank keeps it. */
  rank: number;
  big: BigTier;
  /** 3, 2, 1 within the big tier; 0 for king, which has points only. */
  step: 0 | 1 | 2 | 3;
  /** The rivals' power here, before the +-5% each one strays. */
  base: number;
}

/** The base power over the standard side's: about 5% from each small tier to the next. */
const BASE: readonly number[] = [
  1.0, 1.05, 1.1, // bronze III II I
  1.16, 1.22, 1.28, // silver
  1.34, 1.41, 1.48, // gold
  1.55, 1.63, 1.71, // platinum
  1.8, 1.89, 1.98, // diamond
  2.08, // king
];

export const TIERS: readonly Tier[] = BASE.map((b, rank) => ({
  rank,
  big: BIG_TIERS[Math.floor(rank / 3)]!,
  step: (rank === BASE.length - 1 ? 0 : 3 - (rank % 3)) as Tier['step'],
  base: Math.round(b * Power.STANDARD),
}));
export const KING = TIERS.length - 1;

/** The tier with this rank; one out of range is the nearest there is. */
export const tierOf = (rank: number): Tier => TIERS[Math.max(0, Math.min(KING, Math.floor(rank) || 0))]!;

/** The first small tier of the big tier after `rank`'s: whom the promotion match is played against. */
export const nextBig = (rank: number): Tier => tierOf(3 * (Math.floor(tierOf(rank).rank / 3) + 1));

/** A rival's power at `rank`: the base strayed by up to 5% either way, `roll` in [0, 1). */
export const rivalPower = (rank: number, roll: number): number => Math.round(tierOf(rank).base * (0.95 + 0.1 * roll));
