// The two funds: bought once, they pay gems at steps the player reaches anyway -- the commander's
// levels, the arena's big tiers reached for the first time. Steps reached before the purchase can be
// taken right after it. The numbers are the shop's (core/economy/shop.ts), the books here.

import type { Save } from '../../save';
import { commanderLevel } from '../core/economy/commander';
import { SHOP_ECONOMY } from '../core/economy/shop';
import type { MetaHub } from '../core/metaHub';
import type { ProductId } from '../../../shared/products';
import type { Reward } from '../core/reward';

export type FundId = 'growth' | 'tier';
export const FUND_IDS: readonly FundId[] = ['growth', 'tier'];
export type FundState = 'taken' | 'ready' | 'locked' | 'shut';

/** Which bit of `pay.funds` a fund is, and what it is sold as. */
const BIT: Record<FundId, number> = { growth: 1, tier: 2 };
export const FUND_PRODUCT: Record<FundId, ProductId> = { growth: 'fund_growth', tier: 'fund_tier' };

export class Funds {
  constructor(private readonly hub: MetaHub) {}

  start(): void {
    for (const id of FUND_IDS) {
      this.hub.till.sell({
        id: FUND_PRODUCT[id], cents: SHOP_ECONOMY[id].cents,
        give: () => [],
        mark: () => void (this.hub.save.meta.pay.funds |= BIT[id]),
        owned: () => this.owns(id),
      });
    }
  }

  owns(id: FundId, save: Save = this.hub.save): boolean {
    return (save.meta.pay.funds & BIT[id]) !== 0;
  }

  /** The steps: the commander's level or the arena's small tier each asks for. */
  steps(id: FundId): readonly number[] {
    return SHOP_ECONOMY[id].at;
  }

  gems(id: FundId, i: number): number {
    return SHOP_ECONOMY[id].gems[i]!;
  }

  /** All the gems a fund pays, for its price tag. */
  total(id: FundId): number {
    return SHOP_ECONOMY[id].gems.reduce((a, b) => a + b, 0);
  }

  /** Where the player stands on the fund's own scale. */
  reached(id: FundId, save: Save = this.hub.save): number {
    return id === 'growth' ? commanderLevel(save.meta.xp) : save.meta.arena.best;
  }

  state(id: FundId, i: number, save: Save = this.hub.save): FundState {
    if (save.meta.pay[id].includes(i)) return 'taken';
    if (!this.owns(id, save)) return 'shut';
    return this.reached(id, save) >= this.steps(id)[i]! ? 'ready' : 'locked';
  }

  /** The steps that can be taken now. */
  waits(id: FundId, save: Save = this.hub.save): number[] {
    return this.steps(id).flatMap((_, i) => (this.state(id, i, save) === 'ready' ? [i] : []));
  }

  /** Whether the fund has nothing more to give: bought, and every step taken. */
  done(id: FundId, save: Save = this.hub.save): boolean {
    return this.steps(id).every((_, i) => this.state(id, i, save) === 'taken');
  }

  /** Takes one step, or everything that waits; returns what arrived. */
  claim(id: FundId, only?: number): Reward[] {
    const { hub } = this;
    if (!hub.gate.open('pass')) return [];
    const take = this.waits(id).filter((i) => only === undefined || i === only);
    if (!take.length) return [];
    const n = take.reduce((sum, i) => sum + this.gems(id, i), 0);
    return hub.wallet.grant({ k: 'gems', n }, 'fund', () => {
      const { pay } = hub.save.meta;
      pay[id] = [...pay[id], ...take].sort((a, b) => a - b);
    });
  }
}
