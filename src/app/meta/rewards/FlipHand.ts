// The three face-down cards after a win (D401). What each one is follows from the save's seed and the
// match's number, so the cards lie as they lie before the first is touched: the one tapped is the one
// given, and each was drawn alone by the table's weights, so no place on the table is the better one.
// The hand is the once-only guard while the results are up; the save's own mark (rewards.ts) is for a
// page that was closed before a card was picked.

import { REWARDS_ECONOMY } from '../core/economy/rewards';
import { GiftDraw } from '../core/giftDraw';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';

export const HAND = 3;

export class FlipHand {
  readonly cards: readonly Reward[];
  /** The card picked, by place; -1: none yet. */
  picked = -1;
  /** The other two were given as well. */
  all = false;

  /** `n`: the match's number (save.meta.loots after it). */
  constructor(salt: number, readonly n: number) {
    const { flip } = REWARDS_ECONOMY;
    const draw = new GiftDraw(seedOf(salt, 'flip', n));
    const weights = flip.map((x) => x.w);
    this.cards = draw.out(Array.from({ length: HAND }, () => flip[draw.pick(weights)]!.gift));
  }

  /** The two not picked. */
  get rest(): Reward[] {
    return this.cards.filter((_, i) => i !== this.picked);
  }
}
