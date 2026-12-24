// The limited offers (META-PLAN.md 9): what brings each on, until when it stands, and when one comes
// up by itself. A run begins with its end written into the save, so the countdown on the screen is
// the offer's own and ends when it says. What is counted here lies in metaState.ts `offers`: the
// offers under their product ids, the counters under names no offer has.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import type { Save } from '../../save';
import { SHOP_ECONOMY } from '../core/economy/shop';
import type { MatchDone } from '../core/metaBus';
import type { Moment } from '../core/metaClock';
import type { MetaHub } from '../core/metaHub';
import type { ProductId } from '../core/products';
import type { Reward } from '../core/reward';
import { SMALL_TIERS } from '../core/tierTable';
import { timesWorth } from './goodsValue';

/** In the order they are shown: what just happened to the player first, the week's own last. */
export const OFFERS = ['tier', 'supply', 'cards', 'week'] as const;
export type Offer = (typeof OFFERS)[number];
export type OfferId = Extract<ProductId, `offer_${string}`>;

export const offerId = (o: Offer): OfferId => `offer_${o}`;

const E = SHOP_ECONOMY.offer;
const RULE: Readonly<Record<Offer, { cents: number; hours: number; gift: readonly Reward[] }>> = {
  week: E, tier: E.tier, supply: E.supply, cards: E.cards,
};
const HOUR = 3600000, DAY = 24 * HOUR;
/** Counters among `offers.bought`: matches lost in a row, the highest big tier that brought an offer,
 *  one reached whose offer has not begun yet, the troop picked (its index + 1). */
const LOSSES = 'losses', TOP = 'tier.top', DUE = 'tier.due', PICK = 'pick';

export class OfferBook {
  /** How many came up by themselves on this page: the save's own count goes with its day only. */
  private pops = 0;

  /** `sold`: whether the host has a price for it. */
  constructor(private readonly hub: MetaHub, private readonly sold: (id: ProductId) => boolean) {}

  start(): void {
    const { bus } = this.hub;
    bus.on('match', (m) => this.match(m));
    bus.on('promoted', ({ rank, big }) => {
      if (big) this.promoted(Math.floor(rank / SMALL_TIERS));
    });
    bus.on('purchase', ({ id }) => {
      if (OFFERS.some((o) => offerId(o) === id)) this.hub.track('offer_buy', { id });
    });
  }

  cents(o: Offer): number {
    return RULE[o].cents;
  }

  /** What it gives the player of `save`; the chosen troop's cards first. */
  gift(o: Offer, save: Save = this.hub.save): Reward[] {
    const { gift } = RULE[o];
    return o === 'cards' ? [this.cards(this.picked(save)), ...gift] : [...gift];
  }

  /** How many times the gems of the same price it is worth. */
  times(o: Offer): number {
    return timesWorth(this.cents(o), this.gift(o));
  }

  /** When it is over, in ms; 0 when it never stood. */
  until(o: Offer, save: Save = this.hub.save): number {
    return save.meta.offers.until[offerId(o)] ?? 0;
  }

  /** The offers that can be bought at `ms`, in the order they are shown. */
  standing(ms: number, save: Save = this.hub.save): Offer[] {
    if (!this.allowed(save)) return [];
    return OFFERS.filter((o) => this.until(o, save) > ms && this.sold(offerId(o)));
  }

  /** The offer that wants to come up by itself; null: none, or they came up often enough. */
  due(now: Moment, save: Save = this.hub.save): Offer | null {
    const { day, pops, shown } = save.meta.offers;
    if (Math.max(this.pops, day === now.day ? pops : 0) >= E.pops) return null;
    return this.standing(now.ms, save).find((o) => shown[offerId(o)] !== now.day) ?? null;
  }

  /** It is on the screen: it does not come up by itself again today. */
  seen(o: Offer): void {
    const { hub } = this, now = hub.clock.moment(), id = offerId(o), { offers } = hub.save.meta;
    if (this.due(now) === o) {
      this.pops++;
      offers.pops = offers.day === now.day ? offers.pops + 1 : 1;
      offers.day = now.day;
    }
    offers.shown[id] = now.day;
    hub.persist();
    hub.track('offer_show', { id });
    hub.bus.emit('offer', { id, act: 'show' });
  }

  closed(o: Offer): void {
    this.hub.bus.emit('offer', { id: offerId(o), act: 'close' });
  }

  /** Bought (the till's `mark`): this run is over, and its end still says when it was. */
  done(o: Offer): void {
    const { until, bought } = this.hub.save.meta.offers, id = offerId(o), now = this.hub.clock.now();
    bought[id] = (bought[id] ?? 0) + 1;
    until[id] = Math.min(until[id] ?? now, now);
  }

  /** The troops whose cards can be had: those with levels left to buy with them. */
  choices(save: Save = this.hub.save): number[] {
    const units = this.hub.registry.get('units');
    return UNIT_KEYS.map((_, u) => u).filter((u) => units.next(u, save));
  }

  /** The troop whose cards the pack holds: the player's choice while it still has use for them. */
  picked(save: Save = this.hub.save): number {
    const u = (save.meta.offers.bought[PICK] ?? 0) - 1, open = this.choices(save);
    return open.includes(u) ? u : (this.near(save) ?? open[0] ?? 0);
  }

  /** Written down before anything is paid, so the pack holds the same if it arrives a day later. */
  pick(u: number): void {
    if (!this.choices().includes(u)) return;
    this.hub.save.meta.offers.bought[PICK] = u + 1;
    this.hub.persist();
  }

  /** The cards of troop `u` the pack holds. */
  cards(u: number): Reward {
    return { k: 'card', id: u, n: E.cards.cards[UNITS[UNIT_KEYS[u]!].rarity]! };
  }

  /** The troop that misses the smallest share of its next step, if that is little enough. */
  near(save: Save = this.hub.save): number | null {
    const units = this.hub.registry.get('units');
    let best: number | null = null, least = E.cards.near + 1;
    for (const u of this.choices(save)) {
      const need = units.next(u, save)!.cards, gap = (100 * (need - this.hub.wallet.count('card', u, save))) / need;
      if (save.meta.unitLv[u]! >= E.cards.level && gap > 0 && gap < least) [best, least] = [u, gap];
    }
    return best;
  }

  /** What time brings: the week's own offer, a troop's cards, and a promotion's that could not
   *  begin when the player was promoted. Asked as the page opens, on a new day, after a match and once
   *  the host has named its prices. */
  wake(): void {
    const { hub } = this, now = hub.clock.moment();
    if (!this.allowed(hub.save)) return;
    if (this.sold('offer_week') && !this.ranThisWeek(now)) this.begin('week', hub.clock.left('week'));
    this.tier();
    const near = this.near();
    if (near === null || !this.sold('offer_cards') || !this.rested('cards', E.cards.restDays)) return;
    // one at a time of those that follow from what happened: the player is not shown a wall of them
    if (this.standing(now.ms).some((o) => o !== 'week')) return;
    hub.save.meta.offers.bought[PICK] = near + 1;
    this.begin('cards');
  }

  /** Whether offers may come at all: never in the tutorial or a player's first matches. */
  private allowed(save: Save): boolean {
    return this.hub.gate.open('shop', save) && this.hub.till.open && save.tutorialDone && save.meta.loots >= E.matches;
  }

  /** The last run ended, or was bought up, in this week. */
  private ranThisWeek(now: Moment): boolean {
    const end = this.until('week');
    return end > now.ms - (7 * DAY - this.hub.clock.left('week'));
  }

  private rested(o: Offer, days: number): boolean {
    const end = this.until(o);
    return end === 0 || this.hub.clock.now() >= end + days * DAY;
  }

  /** A run from now on; `most`: not longer than this, in ms. */
  private begin(o: Offer, most = Infinity): void {
    const { hub } = this;
    hub.save.meta.offers.until[offerId(o)] = hub.clock.now() + Math.min(RULE[o].hours * HOUR, most);
    hub.persist();
  }

  private match({ won, mode }: MatchDone): void {
    const { hub } = this, { bought } = hub.save.meta.offers;
    if (mode === 'tutorial' || !hub.gate.open('shop')) return;
    if (won) {
      if (!bought[LOSSES]) return;
      delete bought[LOSSES];
    } else bought[LOSSES] = (bought[LOSSES] ?? 0) + 1;
    if ((bought[LOSSES] ?? 0) >= E.supply.losses && this.allowed(hub.save) && this.sold('offer_supply') && this.rested('supply', E.supply.restDays)) {
      delete bought[LOSSES];
      this.begin('supply');
    } else hub.persist();
  }

  /** Written down whatever stands in the way of the offer now: what does only puts it off (D597). */
  private promoted(big: number): void {
    const { hub } = this, { bought } = hub.save.meta.offers;
    if (big <= Math.max(bought[TOP] ?? 0, bought[DUE] ?? 0)) return;
    bought[DUE] = big;
    if (!this.tier()) hub.persist();
  }

  /** Begins the offer of a promotion that waits for one, once offers may come and the host has a price
   *  for it. */
  private tier(): boolean {
    const { save } = this.hub, { bought } = save.meta.offers, big = bought[DUE];
    if (!big || !this.allowed(save) || !this.sold('offer_tier')) return false;
    delete bought[DUE];
    bought[TOP] = big;
    this.begin('tier');
    return true;
  }
}
