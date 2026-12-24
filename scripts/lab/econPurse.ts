// What the simulated player buys: with money (the month card, the packs, the funds, the pass), with
// gems (the day's trades) and with medals (the expedition's shop).

import { UNIT_LV_MAX } from '../../src/app/meta/core/metaState';
import { g } from './econGift';
import type { Player } from './econPlayer';
import { Offers } from './econOffers';
import type { Spender } from './econProfiles';
import { T } from './econTables';

export class Purse {
  /** US cents paid so far. */
  cents = 0;
  private readonly p: Player;
  private readonly who: Spender;
  /** The month card's last day. */
  private cardTo = 0;
  private first = false;
  private funded = false;
  private growth = 0;
  private tier = 0;
  private passTo = 0;
  private readonly doubled = new Set<number>();
  private packMonth = -1;
  private readonly offers: Offers;

  constructor(p: Player, who: Spender) {
    this.p = p;
    this.who = who;
    this.offers = new Offers(p);
  }

  /** After a match and after a climb: the limited offers they bring, for whoever buys them all. */
  matched(won: boolean): void {
    if (this.who.all && this.p.open('shop')) this.cents += this.offers.match(this.p.day, won);
  }
  climbed(big: number): void {
    if (this.who.all && this.p.open('shop')) this.cents += this.offers.climbed(big);
  }

  get hasCard(): boolean {
    return this.p.day <= this.cardTo;
  }

  /** At the day's first login: whatever is due is bought, and the card's gems taken. */
  morning(day: number): void {
    const { p, who } = this, s = T.shop;
    if (!p.open('shop')) return;
    if (who.card && !this.hasCard) {
      this.cents += s.card.cents;
      this.cardTo = day + s.card.days - 1;
      p.gain('monthCard', [g('gems', s.card.now)]);
    }
    if (this.hasCard) p.gain('monthCard', [g('gems', s.card.daily)]);
    if (who.all) this.spree(day);
    this.trades();
  }

  private spree(day: number): void {
    const { p } = this, s = T.shop;
    if (!this.first) {
      this.first = true;
      this.cents += s.first.cents;
      p.gain('firstPack', s.first.gift);
    }
    if (!this.funded) {
      this.funded = true;
      this.cents += s.growth.cents + s.tier.cents;
    }
    if (p.open('pass') && day > this.passTo) {
      this.passTo = day + 29;
      this.cents += T.pass.supreme;
    }
    const month = Math.floor((day - 1) / 30);
    this.cents += this.offers.morning(day);
    if (month > this.packMonth) {
      this.packMonth = month;
      let left = this.who.packs;
      for (let i = s.gems.length - 1; i >= 0; i--) {
        const x = s.gems[i]!;
        while (x.cents <= left) {
          left -= x.cents;
          this.cents += x.cents;
          p.gain('gemPack', [g('gems', x.gems * (this.doubled.has(i) ? 1 : 2))]);
          this.doubled.add(i);
          if (this.doubled.size < s.gems.length) break; // each pack's doubled first one before a second
        }
      }
    }
  }

  /** The day's gems for goods, each bought only while it is what holds an upgrade up: crowns when a
   *  troop or a building waits for nothing else, plans when a building does. */
  private trades(): void {
    const { p } = this, t = T.shop.trade, n = this.who.trades;
    for (let i = 0; i < Math.min(n, t.crowns.daily); i++) if (p.waitsFor('crowns') && p.pay('trade', { gems: t.crowns.price })) p.gain('trade', [t.crowns.gift]);
    for (let i = 0; i < Math.min(n, t.plans.daily); i++) if (p.waitsFor('plans') && p.pay('trade', { gems: t.plans.price })) p.gain('trade', [t.plans.gift]);
  }

  /** The funds' steps that are due. */
  funds(): void {
    if (!this.funded) return;
    const { p } = this, { growth, tier } = T.shop;
    while (this.growth < growth.at.length && p.commander >= growth.at[this.growth]!) p.gain('fund', [g('gems', growth.gems[this.growth++]!)]);
    while (this.tier < tier.at.length && p.best >= tier.at[this.tier]!) p.gain('fund', [g('gems', tier.gems[this.tier++]!)]);
  }

  /** The pass's level `lv` was reached: the paid track's reward, and the supreme's levels ahead. */
  passLevel(lv: number): void {
    const { p } = this;
    if (p.day > this.passTo) return;
    p.gain('passPaid', T.pass.paid(lv, p.open('mounts')));
    if (lv <= T.pass.jump) p.gain('passPaid', T.pass.free(lv, p.open('mounts'))); // worth as much as ten levels more
  }

  /** The expedition's shop: the rarest cards first, the plans next, then the rest. */
  medalShop(): void {
    const { p } = this, s = T.exped.shop;
    const cards = (rar: number, x: { price: number; n: number; daily: number }): void => {
      for (let i = 0; i < x.daily; i++) {
        const t = this.lowest(rar);
        if (t < 0 || !p.pay('medalShop', { medals: x.price })) return;
        p.card('medalShop', t, x.n);
      }
    };
    cards(3, s.legendary);
    for (let i = 0; i < s.plans.daily; i++) if (p.pay('medalShop', { medals: s.plans.price })) p.gain('medalShop', [g('plans', s.plans.n)]);
    // cards come first here, and take all the medals there are: move this up to measure the shards (econ.md 4.8)
    if (p.open('relics')) for (let i = 0; i < s.shards.daily; i++) if (p.pay('medalShop', { medals: s.shards.price })) p.gain('medalShop', [g('shard', s.shards.n)]);
    // crowns for plans, only while a building waits for plans alone
    const c = s.plansForCrowns;
    for (let i = 0; i < c.daily; i++) if (p.waitsFor('plans') && p.pay('medalShop', { crowns: c.price })) p.gain('medalShop', [g('plans', c.n)]);
    cards(2, s.epic);
    cards(1, s.rare);
    cards(0, s.common);
  }

  /** The troop of a rarity that is furthest behind, -1 when all are at the top. */
  private lowest(rar: number): number {
    const { p } = this;
    let at = -1;
    p.unitLv.forEach((lv, i) => {
      if (p.rarity(i) === rar && lv < UNIT_LV_MAX && (at < 0 || lv < p.unitLv[at]!)) at = i;
    });
    return at;
  }
}
