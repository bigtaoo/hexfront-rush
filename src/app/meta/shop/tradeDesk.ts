// Gems for goods: crowns and building plans, each a few times a day. The day and the counts lie with
// the offers' own (metaState.ts `offers`), under names no offer has.

import type { Save } from '../../save';
import { SHOP_ECONOMY } from '../core/economy/shop';
import type { MetaHub } from '../core/metaHub';
import type { Reward } from '../core/reward';

export const WARES = ['crowns', 'plans'] as const;
export type Ware = (typeof WARES)[number];

const DAY_KEY = 'trade';
const key = (w: Ware): string => `trade.${w}`;

export class TradeDesk {
  constructor(private readonly hub: MetaHub) {}

  /** How often `w` can still be had on `day`. */
  left(w: Ware, day: number, save: Save = this.hub.save): number {
    const { shown, bought } = save.meta.offers;
    const used = shown[DAY_KEY] === day ? (bought[key(w)] ?? 0) : 0;
    return Math.max(0, SHOP_ECONOMY.trade[w].daily - used);
  }

  /** Pays and gives in one write: what arrived, or null when it was not to be had. */
  buy(w: Ware): Reward[] | null {
    const { hub } = this, { price, gift } = SHOP_ECONOMY.trade[w], day = hub.clock.dayKey;
    if (!hub.gate.open('shop') || !this.left(w, day)) return null;
    let got: Reward[] | null = null;
    hub.wallet.spend({ k: 'gems', n: price }, 'shop_trade', () => {
      const { shown, bought } = hub.save.meta.offers;
      if (shown[DAY_KEY] !== day) {
        shown[DAY_KEY] = day;
        for (const x of WARES) delete bought[key(x)];
      }
      bought[key(w)] = (bought[key(w)] ?? 0) + 1;
      got = hub.wallet.grant(gift, 'shop_trade');
    });
    return got;
  }
}
