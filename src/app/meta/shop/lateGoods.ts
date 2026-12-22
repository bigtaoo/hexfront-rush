// What was paid for and came by itself: the page was closed in the middle of a purchase, and the till
// gave it at the next start (till.ts restore), with nobody at a button. It is kept here until a panel
// has shown it. The till says that something was bought, not who asked for it; so every purchase of
// the shop's goes in, and the one who tapped takes theirs out again (ShopSystem.buy).

import type { MetaBus } from '../core/metaBus';
import type { Reward } from '../core/reward';

export interface Late {
  id: string;
  items: readonly Reward[];
}

export class LateGoods {
  private list: Late[] = [];
  /** The goods the till has just given: it says what (grant) before it says for which (purchase). */
  private goods: readonly Reward[] = [];

  /** `mine`: the shop's own products; the others' goods are theirs to show. */
  start(bus: MetaBus, mine: (id: string) => boolean): void {
    bus.on('grant', ({ items, from }) => {
      if (from === 'purchase') this.goods = items;
    });
    bus.on('purchase', ({ id }) => {
      if (mine(id)) this.list.push({ id, items: this.goods });
      this.goods = [];
    });
  }

  /** The last of `id` was handed over at the button. */
  handed(id: string): void {
    const at = this.list.map((x) => x.id).lastIndexOf(id);
    if (at >= 0) this.list.splice(at, 1);
  }

  get waits(): boolean {
    return this.list.length > 0;
  }

  /** Everything that came unseen, once. */
  take(): Late[] {
    return this.list.splice(0);
  }
}
