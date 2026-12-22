// The check-in: seven days in a row on one card, one a day. A day missed puts nothing back: the card
// goes on where it stopped. The troop of a day's cards comes from the save's salt and the day's
// number, so the card shows what will be given.

import type { Save } from '../../save';
import { TASKS_ECONOMY } from '../core/economy/tasks';
import { GiftDraw } from '../core/giftDraw';
import type { Moment } from '../core/metaClock';
import type { MetaHub } from '../core/metaHub';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';

const CARD = TASKS_ECONOMY.checkin;
const SEEN = 'tasks.checkin';

export interface CheckDay {
  rewards: Reward[];
  state: 'taken' | 'ready' | 'locked';
}

export class CheckIn {
  constructor(private readonly hub: MetaHub) {}

  /** Today's is still to be taken. */
  due(save: Save, now: Moment): boolean {
    return save.meta.checkin.day !== now.day;
  }

  /** It should come up by itself: due, and not looked at today. */
  greets(save: Save, now: Moment): boolean {
    return this.due(save, now) && save.meta.seen[SEEN] !== now.day;
  }

  /** The card was up: it does not come by itself again today. */
  looked(): void {
    const { seen } = this.hub.save.meta, day = this.hub.clock.dayKey;
    if (seen[SEEN] === day) return;
    seen[SEEN] = day;
    this.hub.persist();
  }

  /** The card's seven days. Once the last is taken it stays up for the rest of that day. */
  days(save: Save = this.hub.save, now: Moment = this.hub.clock.moment()): CheckDay[] {
    const { n } = save.meta.checkin, due = this.due(save, now);
    const on = due ? n : Math.max(0, n - 1), first = on - (on % CARD.length);
    return CARD.map((_, i) => {
      const at = first + i;
      return { rewards: this.rewards(save, at), state: at < n ? 'taken' : at === n && due ? 'ready' : 'locked' };
    });
  }

  /** Takes today's: what really came, nothing when it was taken already. */
  claim(): Reward[] {
    const { hub } = this, { checkin } = hub.save.meta, day = hub.clock.dayKey;
    if (!hub.gate.open('tasks') || checkin.day === day) return [];
    const got = hub.wallet.grant(this.rewards(hub.save, checkin.n), 'checkin', () => {
      const own = hub.save.meta.checkin;
      own.n++;
      own.day = day;
    });
    hub.bus.emit('checkin', { n: hub.save.meta.checkin.n });
    return got;
  }

  private rewards(save: Save, n: number): Reward[] {
    return new GiftDraw(seedOf(save.meta.salt, 'checkin', n)).out(CARD[n % CARD.length]!);
  }
}
