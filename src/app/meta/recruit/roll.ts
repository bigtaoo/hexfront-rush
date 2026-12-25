// What a pull gives. Worked out from the save's own number and how many pulls there were before, one
// pull at a time: the same save gives the same card again, and ten at once are ten one after the other.

import type { MetaState } from '../core/metaState';
import { GiftDraw } from '../core/giftDraw';
import { seedOf } from '../core/seed';
import type { Lot, Pool, Prize } from '../core/poolType';

export interface Rolled {
  lot: Lot;
  prize: Prize;
  /** The pull was the best lot's (by luck or by the guarantee). */
  top: boolean;
}

/** The pulls until the best lot is certain, the one that brings it included: 1 is the very next. */
export const pullsLeft = (pool: Pool, pity: number): number => Math.max(1, pool.pity - pity);

/** The next `count` pulls from `pool` for the player with these numbers. Changes nothing. */
export function roll(pool: Pool, m: Pick<MetaState, 'salt' | 'pull' | 'relicPull'>, count: number): { list: Rolled[]; pity: number } {
  const { n } = m[pool.save];
  let { pity } = m[pool.save];
  const best = pool.lots.length - 1, weights = pool.lots.map((l) => l.weight);
  const list = Array.from({ length: count }, (_, i) => {
    const draw = new GiftDraw(seedOf(m.salt, pool.seed, n + i));
    const at = pullsLeft(pool, pity) === 1 ? best : draw.pick(weights), lot = pool.lots[at]!;
    pity = at === best ? 0 : pity + 1;
    return { lot, prize: lot.prizes[draw.pick(lot.prizes.map(() => 1))]!, top: at === best };
  });
  return { list, pity };
}

/** The share of all pulls that are the best lot's once the guarantee is counted in. A round ends with
 *  the best lot: at the k-th pull if the k - 1 before missed, so it is 1 / (the sum of (1 - p)^k). */
export function realShare(pool: Pool): number {
  const miss = 1 - chance(pool, pool.lots[pool.lots.length - 1]!);
  return 1 / Array.from({ length: pool.pity }, (_, k) => miss ** k).reduce((a, b) => a + b, 0);
}

/** The chance of `lot` on a pull that is not the guaranteed one, 0 to 1. */
export const chance = (pool: Pool, lot: Lot): number => lot.weight / pool.lots.reduce((a, l) => a + l.weight, 0);
