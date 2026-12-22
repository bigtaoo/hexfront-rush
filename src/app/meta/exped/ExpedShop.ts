// The expedition's shop: medals for blueprints and for cards of a troop the player names, crowns for
// blueprints; each row so many times a day. The rows are core/economy/exped.ts, the count of the day
// save.meta.exped {shopDay, bought}, begun anew by the first thing bought on another day.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { EXPED_ECONOMY as E } from '../core/economy/exped';
import type { MetaHub } from '../core/metaHub';
import type { Cost, Reward } from '../core/reward';

export type ShopRow = keyof typeof E.shop;
export const SHOP_ROWS = Object.keys(E.shop) as ShopRow[];

/** The rarity of the troops a card row sells; a row not in here sells blueprints. */
const RARITY: Partial<Record<ShopRow, number>> = { common: 0, rare: 1, epic: 2, legendary: 3 };

export class ExpedShop {
  constructor(private readonly hub: MetaHub) {}

  /** The troops (UNIT_KEYS indices) a row's cards can be of; empty: not cards. */
  troops(row: ShopRow): number[] {
    const rar = RARITY[row];
    return rar === undefined ? [] : UNIT_KEYS.flatMap((k, i) => (UNITS[k].rarity === rar ? [i] : []));
  }

  cost(row: ShopRow): Cost {
    return { k: row === 'plansForCrowns' ? 'crowns' : 'medal', n: E.shop[row].price };
  }

  /** What one purchase puts into the wallet: a card of a troop at its top level comes as crowns. */
  goods(row: ShopRow, troop?: number): Reward {
    const r = this.raw(row, troop);
    return this.hub.registry.arrives(this.hub.save, r);
  }

  /** How many times more today. */
  left(row: ShopRow): number {
    const { exped } = this.hub.save.meta;
    const n = exped.shopDay === this.hub.clock.dayKey ? (exped.bought[row] ?? 0) : 0;
    return Math.max(0, E.shop[row].daily - n);
  }

  /** Sells one: what arrived, or null when it is sold out, too dear or of a troop the row has not. */
  buy(row: ShopRow, troop?: number): Reward[] | null {
    const { hub } = this, troops = this.troops(row);
    if (!this.left(row) || (troops.length && !troops.includes(troop ?? -1))) return null;
    const day = hub.clock.dayKey;
    const paid = hub.wallet.spend(this.cost(row), 'exped_shop', () => {
      const { exped } = hub.save.meta;
      if (exped.shopDay !== day) {
        exped.shopDay = day;
        exped.bought = {};
      }
      exped.bought[row] = (exped.bought[row] ?? 0) + 1;
    });
    return paid ? hub.wallet.grant(this.raw(row, troop), 'exped_shop') : null;
  }

  private raw(row: ShopRow, troop?: number): Reward {
    const { n } = E.shop[row];
    return this.troops(row).length ? { k: 'card', id: troop ?? this.troops(row)[0]!, n } : { k: 'plans', n };
  }
}
