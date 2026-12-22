// What the proposed tables are written in: a reward as the core knows it (core/reward.ts), plus the
// one thing a table wants to say and a finished reward cannot: "cards of some troop of this rarity".
// The system that pays draws the troop (seedOf) and hands the wallet a plain Reward.

import type { Good, Keepsake, Reward } from '../../src/app/meta/core/reward';

export interface Gift extends Reward {
  /** card and breakcard without an id: a troop of this rarity (0 common to 3 legendary); without
   *  either, any troop by the match's own weights. */
  rar?: number;
}

export const g = (k: Good | Keepsake, n: number, rar?: number): Gift => (rar === undefined ? { k, n } : { k, n, rar });
/** Leaves out what is worth nothing. */
export const gifts = (...list: Gift[]): Gift[] => list.filter((x) => x.n > 0);
