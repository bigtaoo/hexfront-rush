// What the economy tables are written in: a reward as the wallet knows it (reward.ts), plus the one
// thing a table wants to say and a finished reward cannot: "cards of some troop of this rarity".
// The system that pays draws the troop (giftDraw.ts) and hands the wallet plain rewards.

import type { Reward, RewardKind } from './reward';

export interface Gift extends Reward {
  /** card and breakcard without an id: a troop of this rarity (0 common to 3 legendary); without
   *  either, any troop by the draw's own weights. */
  rar?: number;
}

export const g = (k: RewardKind, n: number, rar?: number): Gift => (rar === undefined ? { k, n } : { k, n, rar });
/** Leaves out what is worth nothing. */
export const gifts = (...list: Gift[]): Gift[] => list.filter((x) => x.n > 0);
