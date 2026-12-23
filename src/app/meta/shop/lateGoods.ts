// What was paid for and came by itself: the page was closed in the middle of a purchase, and the till
// gave it at the next start (till.ts restore), with nobody at a button. Whatever it was, a pass and a
// fund too, it is kept here until a panel has shown it (Checkout.late): the menu or the shop's page,
// whichever is there, and only one of them.

import type { MetaBus } from '../core/metaBus';
import type { Reward } from '../core/reward';

export interface Late {
  id: string;
  /** Empty for what is not a thing to hold: no ads, a fund, a pass. */
  items: readonly Reward[];
}

export class LateGoods {
  private list: Late[] = [];

  start(bus: MetaBus): void {
    bus.on('late', (late) => this.list.push(late));
  }

  get waits(): boolean {
    return this.list.length > 0;
  }

  /** Everything that came unseen, once. */
  take(): Late[] {
    return this.list.splice(0);
  }
}
