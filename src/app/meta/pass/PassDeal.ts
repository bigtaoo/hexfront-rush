// What the pass sells: the advanced one, the supreme one, and the step from the first to the second.
// A purchase can arrive long after its button was pressed (till.ts restore: a new month, or a pass
// bought meanwhile), so each asks what the save holds when it does. Money never buys nothing: what
// has no pass left to open comes as the gems of the shop's pack at that price.

import { PASS_ECONOMY as P } from '../core/economy/pass';
import { SHOP_ECONOMY } from '../core/economy/shop';
import { FRAME } from '../core/frames';
import type { MetaHub } from '../core/metaHub';
import type { ProductId } from '../../../shared/products';
import type { Reward } from '../core/reward';
import { FREE, GOLD, KING } from './PassBook';

/** The supreme pass's avatar frame. */
export const PASS_FRAME = FRAME.pass;
export type PassProduct = Extract<ProductId, 'pass_gold' | 'pass_king' | 'pass_up'>;

export const PASS_CENTS: Record<PassProduct, number> = { pass_gold: P.advanced, pass_king: P.supreme, pass_up: P.supreme - P.advanced };

export class PassDeal {
  /** `look` brings the pass into the present season first; `opened` hears the pass that was opened. */
  constructor(private readonly hub: MetaHub, private readonly look: () => void, private readonly open: (tier: number) => void) {}

  start(): void {
    for (const id of ['pass_gold', 'pass_king', 'pass_up'] as const) {
      this.hub.till.sell({ id, cents: PASS_CENTS[id], give: () => this.give(id), mark: () => this.open(this.after(id)), can: () => this.can(id) });
    }
  }

  /** What is on sale to the player as they are: both passes, the step up, or nothing more. */
  offers(): PassProduct[] {
    const { tier } = this.hub.save.meta.pass;
    return tier === FREE ? ['pass_gold', 'pass_king'] : tier === GOLD ? ['pass_up'] : [];
  }

  private can(id: PassProduct): boolean {
    this.look();
    return this.offers().includes(id);
  }

  /** The things the supreme pass hands over at once: its frame, or gems from the second time on. */
  frame(): Reward {
    return this.hub.save.meta.frames.includes(PASS_FRAME) ? { k: 'gems', n: P.frameGems } : { k: 'frame', id: PASS_FRAME, n: 1 };
  }

  private give(id: PassProduct): Reward[] {
    this.look();
    const { tier } = this.hub.save.meta.pass, out: Reward[] = [];
    if (tier < KING && this.after(id) === KING) out.push(this.frame());
    const over = this.over(id, tier);
    if (over) out.push(over);
    return out;
  }

  /** The pass held once this is paid. The step up alone, landing in a season without the first pass,
   *  is worth that first one. */
  private after(id: PassProduct): number {
    const { tier } = this.hub.save.meta.pass;
    return id === 'pass_king' ? KING : id === 'pass_gold' ? Math.max(tier, GOLD) : Math.min(KING, tier + 1);
  }

  /** What was paid for something held already. */
  private over(id: PassProduct, tier: number): Reward | null {
    const cents = this.after(id) === tier ? PASS_CENTS[id] : id === 'pass_king' && tier === GOLD ? P.advanced : 0;
    const pack = SHOP_ECONOMY.gems.filter((x) => x.cents <= cents).at(-1);
    return pack ? { k: 'gems', n: pack.gems } : null;
  }
}
