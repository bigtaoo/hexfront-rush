// What a pack is worth in gems, for the one claim the shop makes about a price: "3.0 times what the
// gem pack of the same price gives". Worked out from the tables the game sells and recruits by, never
// written by hand, and always the lower reading: a card counts as if every pull gave one of its
// rarity, the gem pack counts without its doubled first time, and the result is cut, not rounded.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { RECRUIT_ECONOMY } from '../core/economy/recruit';
import { SHOP_ECONOMY } from '../core/economy/shop';
import type { Reward } from '../core/reward';

const { trade, gems } = SHOP_ECONOMY;

/** The gems one piece of a good costs in this game; 0 where gems do not buy it. */
function each(r: Reward): number {
  switch (r.k) {
    case 'gems': return 1;
    case 'ticket': return RECRUIT_ECONOMY.one;
    case 'crowns': return trade.crowns.price / trade.crowns.gift.n;
    case 'plans': return trade.plans.price / trade.plans.gift.n;
    case 'card': {
      const key = UNIT_KEYS[r.id ?? -1];
      return key ? RECRUIT_ECONOMY.one / RECRUIT_ECONOMY.cards[UNITS[key].rarity]! : 0;
    }
    default: return 0;
  }
}

export const gemsWorth = (list: readonly Reward[]): number => list.reduce((sum, r) => sum + r.n * each(r), 0);

/** How many times the gems of the pack at the same price `list` is worth, to one decimal; 0 when no
 *  gem pack has that price: then nothing is claimed. */
export function timesWorth(cents: number, list: readonly Reward[]): number {
  const pack = gems.find((x) => x.cents === cents);
  return pack ? Math.floor((10 * gemsWorth(list)) / pack.gems + 1e-9) / 10 : 0;
}
