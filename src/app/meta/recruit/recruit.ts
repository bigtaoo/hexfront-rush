// Recruiting (META-PLAN.md 5.3): pulls from a pool for a free go, a ticket, gems or an ad. What is
// pulled is in the save, with the price and the counters, in one write and before a card is turned: the
// table on the screen only shows it, so a page closed halfway has lost nothing and given nothing twice.
// The numbers are in core/economy/recruit.ts, the pools in the systems' pool.ts (poolType.ts).

import type { Save } from '../../save';
import type { MetaDeps } from '../core/metaDeps';
import { weekOf, type Moment } from '../core/metaClock';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import type { Cost, Reward } from '../core/reward';
import { POOLS } from './poolList';
import type { Pool } from '../core/poolType';
import { pullsLeft, roll, type Rolled } from './roll';

export const TEN = 10;
export type PullCount = 1 | typeof TEN;
/** What a pull was paid with. */
export type PullHow = 'free' | 'ticket' | 'gems' | 'ad';

export interface Pulled extends Rolled {
  /** What it came as: the cards of a troop at the top level are crowns. */
  got: Reward;
}

export class RecruitSystem implements MetaSystem {
  readonly id = 'recruit';

  constructor(readonly hub: MetaHub, private readonly all: readonly Pool[] = POOLS) {}

  /** The pools open to the player, in the order of the switcher. */
  pools(save: Save = this.hub.save): Pool[] {
    return this.all.filter((p) => this.hub.gate.open(p.system, save));
  }

  /** The pulls until the best is certain, the one that brings it included. */
  left(pool: Pool, save: Save = this.hub.save): number {
    return pullsLeft(pool, save.meta[pool.save].pity);
  }

  /** Today's free pull is still there, or the week's. The day of the last one is kept for both, and one from
   *  a later week than now is no free pull either. */
  free(pool: Pool, save: Save = this.hub.save, now: Moment = this.hub.clock.moment()): boolean {
    const { freeDay } = save.meta[pool.save];
    return pool.freeDaily > 0 ? freeDay !== now.day : !!pool.freeWeekly && weekOf(freeDay) < now.week;
  }

  /** The tickets in hand for `pool`. */
  tickets(pool: Pool, save: Save = this.hub.save): number {
    return pool.ticket ? this.hub.wallet.count(pool.ticket, undefined, save) : 0;
  }

  /** What `count` pulls are paid with now: the free one before a ticket, tickets before gems. Gems
   *  too when there are not enough of them; the price says so. Ten are never free. */
  how(pool: Pool, count: PullCount, now?: Moment): Exclude<PullHow, 'ad'> {
    if (count === 1 && this.free(pool, undefined, now)) return 'free';
    return this.tickets(pool) >= count ? 'ticket' : 'gems';
  }

  /** What that costs; null when it costs nothing. */
  price(pool: Pool, count: PullCount, how: PullHow = this.how(pool, count)): Cost | null {
    if (how === 'gems') return { k: 'gems', n: count === 1 ? pool.one : pool.ten };
    return how === 'ticket' && pool.ticket ? { k: pool.ticket, n: count } : null;
  }

  /** Pulls and pays, both in one write; null, and nothing changed, when it cannot be paid. */
  pull(pool: Pool, count: PullCount = 1): Pulled[] | null {
    if (!this.hub.gate.open(pool.system)) return null;
    const now = this.hub.clock.moment(); // one reading: a free pull is of the day it was found free on (D629)
    return this.take(pool, count, this.how(pool, count, now), now);
  }

  /** One pull for watching an ad; `done` gets null when it was not watched to its end, and may never
   *  be called at all (ads.ts `watch`). The cards are the player's whether or not anyone still looks. */
  pullForAd(pool: Pool, ads: MetaDeps['ads'], done: (got: Pulled[] | null) => void): void {
    if (!pool.ad || !this.hub.gate.open(pool.system)) return done(null);
    ads.watch(pool.ad, (earned) => done(earned ? this.take(pool, 1, 'ad', this.hub.clock.moment()) : null));
  }

  private take(pool: Pool, count: PullCount, how: PullHow, now: Moment): Pulled[] | null {
    const { hub } = this, { list, pity } = roll(pool, hub.save.meta, count);
    let got: Reward[] = [];
    const paid = hub.wallet.spend(this.price(pool, count, how) ?? [], 'pull', () => {
      const own = hub.save.meta[pool.save];
      own.n += count;
      own.pity = pity;
      if (how === 'free') own.freeDay = now.day;
      got = hub.wallet.grant(list.map((r) => r.prize.give), 'pull');
    });
    if (!paid) return null;
    hub.bus.emit('pull', { pool: pool.id, n: count, top: list.filter((r) => r.top).length });
    hub.track('pull', { pool: pool.id, n: count, how });
    return list.map((r, i) => ({ ...r, got: got[i] ?? r.prize.give }));
  }

  /** Something to pull with that costs no gems: the free one, or a ticket. An ad is an offer, not a
   *  thing that waits, and lights nothing. */
  dots(save: Save, now: Moment): number {
    return this.pools(save).filter((p) => this.free(p, save, now) || this.tickets(p, save) > 0).length;
  }
}
