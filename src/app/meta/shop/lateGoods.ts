// What was paid for and came by itself: the page was closed in the middle of a purchase, and the till
// gave it at the next start (till.ts restore), with nobody at a button. The till writes a note of it
// into the save with the goods (pay.late), so a page reloaded before anybody was told still has it
// (D601). It is told by whichever is up, the menu or the shop's page (Checkout.late), and once.

import type { Late } from '../core/lateField';
import type { MetaHub } from '../core/metaHub';

export class LateGoods {
  constructor(private readonly hub: MetaHub) {}

  get waits(): boolean {
    return this.hub.save.meta.pay.late.length > 0;
  }

  /** The oldest not told of yet, off the list with this: the caller shows it now. */
  next(): Late | null {
    const late = this.hub.save.meta.pay.late.shift();
    if (!late) return null;
    this.hub.persist();
    return late;
  }
}
