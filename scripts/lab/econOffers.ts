// The limited offers in the simulation (shop/offerBook.ts): what brings each on, and a player who buys
// every one as it comes. The week's own, one for a big tier never reached before, one after matches
// lost in a row, and one with a troop's cards when that troop is nearly there.

import { UNIT_LV_MAX } from '../../src/app/meta/core/metaState';
import { SHOP_ECONOMY } from '../../src/app/meta/core/economy/shop';
import type { Player } from './econPlayer';

const E = SHOP_ECONOMY.offer;

export class Offers {
  private readonly p: Player;
  private week = -1;
  /** The highest big tier whose offer was had. */
  private top = 0;
  private losses = 0;
  /** The days the last ones were bought on. */
  private supplied = -Infinity;
  private carded = -Infinity;

  constructor(p: Player) {
    this.p = p;
  }

  /** At the day's first login: the week's own, and a troop's cards. Like the others it returns the US
   *  cents paid. */
  morning(day: number): number {
    const week = Math.floor((day - 1) / 7);
    let cents = 0;
    if (week > this.week) {
      this.week = week;
      this.p.gain('offer', E.gift);
      cents += E.cents;
    }
    return cents + this.cards(day);
  }

  /** After a match: three lost in a row bring the supplies. */
  match(day: number, won: boolean): number {
    this.losses = won ? 0 : this.losses + 1;
    if (this.losses < E.supply.losses || day < this.supplied + E.supply.restDays) return this.cards(day);
    this.losses = 0;
    this.supplied = day;
    this.p.gain('offerSupply', E.supply.gift);
    return E.supply.cents;
  }

  /** The big tier the player stands in at their best. */
  climbed(big: number): number {
    if (big <= this.top) return 0;
    this.top = big;
    this.p.gain('offerTier', E.tier.gift);
    return E.tier.cents;
  }

  private cards(day: number): number {
    if (day < this.carded + E.cards.restDays) return 0;
    const { p } = this;
    let best = -1, least = E.cards.near + 1;
    p.unitLv.forEach((lv, i) => {
      if (lv < E.cards.level || lv >= UNIT_LV_MAX) return;
      const need = p.unitCards(i), gap = (100 * (need - p.cards[i]!)) / need;
      if (gap > 0 && gap < least) [best, least] = [i, gap];
    });
    if (best < 0) return 0;
    this.carded = day;
    p.card('offerCards', best, E.cards.cards[p.rarity(best)]!);
    p.gain('offerCards', E.cards.gift);
    return E.cards.cents;
  }
}
