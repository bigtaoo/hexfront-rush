// The expedition's shop: medals for blueprints, for cards of a troop the player names and, once
// relics are open, for their shards; crowns for blueprints; each row so many times a day. The rows are core/economy/exped.ts, the count of the day
// save.meta.exped {shopDay, bought}, begun anew by the first thing bought on another day.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { EXPED_ECONOMY as E } from '../core/economy/exped';
import type { MetaHub } from '../core/metaHub';
import type { Cost, Good, Reward } from '../core/reward';

export type ShopRow = keyof typeof E.shop;
export const SHOP_ROWS = Object.keys(E.shop) as ShopRow[];

/** The rarity of the troops a card row sells; a row not in here sells GOODS or blueprints. */
const RARITY: Partial<Record<ShopRow, number>> = { common: 0, rare: 1, epic: 2, legendary: 3 };
const GOODS: Partial<Record<ShopRow, Good>> = { shards: 'shard' };

export class ExpedShop {
  constructor(private readonly hub: MetaHub) {}

  /** The rows on sale now: shards are of no use before there are relics. */
  rows(): ShopRow[] {
    const relics = this.hub.gate.open('relics');
    return SHOP_ROWS.filter((row) => row !== 'shards' || relics);
  }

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

  /** Sells one: what arrived, or null when it is sold out, too dear, not on
   *  sale yet or of a troop the row has not. The goods come in the price's own write (D556): no save
   *  has it paid and not delivered. */
  buy(row: ShopRow, troop?: number): Reward[] | null {
    const { hub } = this, troops = this.troops(row);
    if (!this.rows().includes(row) || !this.left(row) || (troops.length && !troops.includes(troop ?? -1))) return null;
    const day = hub.clock.dayKey;
    let got: Reward[] | null = null;
    hub.wallet.spend(this.cost(row), 'exped_shop', () => {
      const { exped } = hub.save.meta;
      if (exped.shopDay !== day) {
        exped.shopDay = day;
        exped.bought = {};
      }
      exped.bought[row] = (exped.bought[row] ?? 0) + 1;
      got = hub.wallet.grant(this.raw(row, troop), 'exped_shop');
    });
    return got;
  }

  private raw(row: ShopRow, troop?: number): Reward {
    const { n } = E.shop[row], first = this.troops(row)[0];
    return first === undefined ? { k: GOODS[row] ?? 'plans', n } : { k: 'card', id: troop ?? first, n };
  }
}
