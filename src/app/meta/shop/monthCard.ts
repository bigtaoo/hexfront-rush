// The month card: thirty days that count today in, gems at once, gems each day they are fetched, and
// a mine cart that holds more. A second card bought before the first runs out puts its days behind.
// A day not fetched is gone, and the panel says so. The ads it skips are the quota's to know
// (adQuota.ts reads the same last day).
//
// The last day whose gems were fetched is kept twice: `cardDay` comes down with a clock put back, the
// note in `seen` does not (D627). Without it the days between would pay a second time as the clock
// is walked through them again.

import type { Save } from '../../save';
import { SHOP_ECONOMY } from '../core/economy/shop';
import type { MetaHub } from '../core/metaHub';
import { CARD_DAYS_MAX } from '../core/metaState';
import type { Reward } from '../core/reward';

const E = SHOP_ECONOMY.card;
/** save.meta.seen: the furthest day whose gems were fetched. */
const FETCHED = 'card.day';

export class MonthCard {
  constructor(private readonly hub: MetaHub) {}

  /** The days it still counts, today included; 0 without one. */
  left(day: number, save: Save = this.hub.save): number {
    const { card } = save.meta.pay; // -1 is no card; so is the day of a save not opened yet
    return card < 0 ? 0 : Math.max(0, card - day + 1);
  }

  /** Whether another may be bought: the save holds two cards' days and no more. */
  room(day: number, save: Save = this.hub.save): boolean {
    return this.left(day, save) <= E.days;
  }

  /** Today's gems wait. */
  waits(day: number, save: Save = this.hub.save): boolean {
    const { pay, seen } = save.meta;
    return this.left(day, save) > 0 && day > Math.max(pay.cardDay, seen[FETCHED] ?? -1);
  }

  /** What a card gives at once: its gems, and a day's worth for each of its days the save has no
   *  room for. Only a card that was paid for before and arrives late meets that. */
  gift(): Reward[] {
    const over = this.left(this.hub.clock.dayKey) + E.days - CARD_DAYS_MAX;
    return [{ k: 'gems', n: E.now }, ...(over > 0 ? [{ k: 'gems', n: over * E.daily } as const] : [])];
  }

  /** Bought (the till's `mark`): the days go behind those that are left, as far as there is room. */
  extend(): void {
    const { pay } = this.hub.save.meta, day = this.hub.clock.dayKey;
    pay.card = Math.min(Math.max(pay.card, day - 1) + E.days, day - 1 + CARD_DAYS_MAX);
  }

  /** Fetches today's gems; null when there are none to fetch. */
  claim(): Reward[] | null {
    const { hub } = this, day = hub.clock.dayKey;
    if (!hub.gate.open('shop') || !this.waits(day)) return null;
    return hub.wallet.grant({ k: 'gems', n: E.daily }, 'month_card', () => {
      const { pay, seen } = hub.save.meta;
      pay.cardDay = seen[FETCHED] = day;
    });
  }
}
