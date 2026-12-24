// The mine cart (META-PLAN.md 6.4): it loads crowns, cards and plans by itself, whether the game is
// open or not, until it is full. What lies in it is worked out from the time it was last emptied
// (haul.ts); only that time and how often it was emptied are saved (`meta.idle`).
//
//  - What is in the cart is always counted at the rate of the present: a gold mine raised while it
//    is half full raises the whole load (D397). The panel shows what a claim gives.
//  - The first time the system is there the cart is empty and starts then (begin); before that `at`
//    is 0 and everything here reads as an empty cart.
//  - A clock put back brings `at` down to the present (MetaClock). The moment of the last claim is
//    noted a second time where the clock does not reach (CLAIMED), and the cart loads from the later
//    of the two: what was fetched with the clock put on is not loaded again when it comes back and
//    goes on once more. A start that lies ahead is waited for (D626).
//  - The quick haul is apart from all that: two hours' worth at once, whatever the cart holds.

import type { Save } from '../../save';
import type { MetaDeps } from '../core/metaDeps';
import { META_ADS } from '../core/economy/ads';
import { IDLE_ECONOMY as E } from '../core/economy/idle';
import type { Moment } from '../core/metaClock';
import type { MetaHub } from '../core/metaHub';
import { BUILDINGS } from '../core/metaState';
import type { MetaSystem } from '../core/metaSystem';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';
import { SMALL_TIERS } from '../core/tierTable';
import { haul, HOUR_MS, pack } from './haul';

/** How far the cart is loaded. */
export interface CartLoad {
  /** Loading time so far and at most, in ms. */
  ms: number;
  cap: number;
  /** 0 to 1. */
  ratio: number;
  full: boolean;
}

/** Crowns an hour and what they are made of. */
export interface CartRate {
  base: number;
  mineLv: number;
  mine: number;
  /** The arena's big tier (0 bronze). */
  tier: number;
  arena: number;
  /** Percent on top of the three (perks.ts). */
  pct: number;
  /** All of it, in thousandths of a crown: a whole number. */
  milli: number;
}

/** save.meta.seen: the minute (since 1970: it holds no larger numbers) of the last claim. */
const CLAIMED = 'idle.claimed';
const MINUTE_MS = 60000;
const MINE = BUILDINGS.indexOf('mine');

export class IdleSystem implements MetaSystem {
  readonly id = 'idle';

  constructor(readonly hub: MetaHub) {}

  start(): void {
    this.hub.bus.on('open', () => this.begin());
    this.hub.bus.on('match', () => this.begin()); // the stage that opens it was won just now
  }

  /** The cart's first departure, for a player who has just come to have one; nothing otherwise. */
  begin(): void {
    if (!this.hub.gate.open('idle')) return;
    const { idle } = this.hub.save.meta;
    if (idle.at > 0) return;
    idle.at = Math.max(1, this.hub.clock.now());
    this.hub.persist();
  }

  dots(save: Save, now: Moment): number {
    return this.load(save, now.ms).full ? 1 : 0;
  }

  /** The moment it loads from; 0 before there is a cart. */
  private since({ meta: { idle, seen } }: Save): number {
    return idle.at > 0 ? Math.max(idle.at, (seen[CLAIMED] ?? 0) * MINUTE_MS) : 0;
  }

  /** How far the cart is loaded: what the home page draws it by. */
  load(save: Save = this.hub.save, now: number = this.hub.clock.now()): CartLoad {
    const at = this.since(save);
    const cap = (E.capHours + this.hub.registry.perks(save).idleHours) * HOUR_MS;
    const ms = at > 0 && this.hub.gate.open('idle', save) ? Math.min(cap, Math.max(0, now - at)) : 0;
    return { ms, cap, ratio: ms / cap, full: ms >= cap };
  }

  rate(save: Save = this.hub.save): CartRate {
    const mineLv = save.meta.build[MINE]!, tier = this.tier(save), pct = this.hub.registry.perks(save).idle;
    const mine = mineLv * E.perMine, arena = tier * E.perTier;
    return { base: E.base, mineLv, mine, tier, arena, pct, milli: Math.round((E.base + mine + arena) * (100 + pct) * 10) };
  }

  /** The arena's big tier, the one place it is read: 0 until there is an arena (phase 2). */
  private tier(save: Save): number {
    return this.hub.gate.open('arena', save) ? Math.floor(save.meta.arena.rank / SMALL_TIERS) : 0;
  }

  /** What lies in the cart, as a claim now would bring it. */
  inside(now: number = this.hub.clock.now()): Reward[] {
    return this.asGiven(this.loaded(now));
  }

  /** When the next card or plan comes in; 0 if the cart is full before. */
  next(what: 'card' | 'plans', now: number = this.hub.clock.now()): number {
    const at = this.since(this.hub.save), { cap, full } = this.load(this.hub.save, now);
    const unit = (what === 'card' ? E.cardHours : E.planHours) * HOUR_MS;
    const then = (Math.floor(Math.max(now, at) / unit) + 1) * unit;
    return at > 0 && !full && then <= at + cap ? then : 0;
  }

  /** Empties the cart: what really arrived, nothing if there was nothing in it (it then goes on
   *  loading as if nobody had looked). */
  claim(): Reward[] {
    const now = this.hub.clock.now(), { ms, full } = this.load(this.hub.save, now), goods = this.loaded(now);
    if (!goods.length) return [];
    const got = this.hub.wallet.grant(goods, 'idle', () => {
      const { idle, seen } = this.hub.save.meta;
      idle.at = now;
      idle.n++;
      seen[CLAIMED] = Math.floor(now / MINUTE_MS);
    });
    const hours = Math.round((ms / HOUR_MS) * 10) / 10;
    this.hub.track('idle_claim', { hours, full });
    this.hub.bus.emit('idleClaim', { hours });
    return pack(got);
  }

  /** The quick haul's button: an ad (or the month card), then the goods. `done` gets what arrived,
   *  nothing for an ad left early, and may never come (Ads.watch). */
  rush(ads: MetaDeps['ads'], done: (got: Reward[]) => void): void {
    const how = this.hub.gate.open('idle') ? ads.offer('idle_rush') : null;
    if (!how) return done([]);
    ads.watch('idle_rush', (earned) => {
      if (!earned) return done([]);
      // which one of today's it was is asked now, with the use counted: a second tap while the
      // first ad was still coming must not be paid with the first one's goods again
      const nth = META_ADS.idle_rush - this.hub.quota.left('idle_rush') - 1;
      const got = this.hub.wallet.grant(this.rushed(nth), 'idle_rush');
      this.hub.bus.emit('idleRush', { free: how === 'free' });
      done(pack(got));
    });
  }

  private loaded(now: number): Reward[] {
    const { meta } = this.hub.save, { n } = meta.idle, at = this.since(this.hub.save);
    return haul(at, at + this.load(this.hub.save, now).ms, this.rate().milli, seedOf(meta.salt, 'idle', n));
  }

  /** The `nth` quick haul (from 0) of today. Their stretches lie end to end, so all of a day's hold
   *  what one of that length would; and each day starts one further on, so a plan, which only
   *  every third holds, also comes to who takes one a day (D398). */
  private rushed(nth: number): Reward[] {
    const day = this.hub.clock.dayKey, from = (day + nth) * E.rushHours * HOUR_MS;
    return haul(from, from + E.rushHours * HOUR_MS, this.rate().milli, seedOf(this.hub.save.meta.salt, 'idle_rush', day * 8 + nth));
  }

  /** As the wallet will give them: a card of a troop at its top level is crowns (MetaSystem.arrives). */
  private asGiven(goods: readonly Reward[]): Reward[] {
    return pack(goods.map((r) => this.hub.registry.arrives(this.hub.save, r)));
  }
}
