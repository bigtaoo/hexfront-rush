// The limited offers (META-PLAN.md 9): what brings each on, until when it stands, and when one comes
// up by itself. A run begins with its end written into the save, so the countdown on the screen is
// the offer's own and ends when it says. What is counted here lies in metaState.ts `offers`: the
// offers under their product ids, the counters under names no offer has.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import type { Save } from '../../save';
import { commanderLevel } from '../core/economy/commander';
import { SHOP_ECONOMY } from '../core/economy/shop';
import type { MatchDone } from '../core/metaBus';
import type { Moment } from '../core/metaClock';
import type { MetaHub } from '../core/metaHub';
import type { ProductId } from '../../../shared/products';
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
/** The one that says the run an offer had last was bought: its end alone would let it stand again on a
 *  clock that went back (D642). */
const outKey = (o: Offer): string => `out.${o}`;
/** The commander's level that brings the week's own offer on the player's first day; from the second
 *  day on it comes to everyone (D643). */
export const WEEK_LEVEL = 5;

export class OfferBook {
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
    const { bought } = save.meta.offers;
    return OFFERS.filter((o) => this.until(o, save) > ms && !bought[outKey(o)] && this.allowed(o, save) && this.sold(offerId(o)));
  }

  /** When the next of those that stand is over, in ms; 0: none stands. */
  ends(ms: number, save: Save = this.hub.save): number {
    const ends = this.standing(ms, save).map((o) => this.until(o, save));
    return ends.length ? Math.min(...ends) : 0;
  }

  /** The offer that wants to come up by itself; null: none, or they came up often enough today. Never
   *  the supplies: who has just lost three times is not stopped with something to buy (D643). */
  due(now: Moment, save: Save = this.hub.save): Offer | null {
    const { day, pops, shown } = save.meta.offers;
    if (day === now.day && pops >= E.pops) return null;
    return this.standing(now.ms, save).find((o) => o !== 'supply' && shown[offerId(o)] !== now.day) ?? null;
  }

  /** Whether the supplies stand and were not looked at today: a dot on the way to them says so. */
  waits(now: Moment, save: Save = this.hub.save): boolean {
    return save.meta.offers.shown[offerId('supply')] !== now.day && this.standing(now.ms, save).includes('supply');
  }

  /** It is on the screen: it does not come up by itself again today. */
  seen(o: Offer): void {
    const { hub } = this, now = hub.clock.moment(), id = offerId(o), { offers } = hub.save.meta, auto = this.due(now) === o;
    if (auto) {
      offers.pops = offers.day === now.day ? offers.pops + 1 : 1;
      offers.day = now.day;
    }
    offers.shown[id] = now.day;
    hub.persist();
    hub.track('offer_show', { id, auto });
    hub.bus.emit('offer', { id, act: 'show' });
  }

  closed(o: Offer): void {
    this.hub.bus.emit('offer', { id: offerId(o), act: 'close' });
  }

  /** Bought (the till's `mark`): this run is over, and its end still says when it was. */
  done(o: Offer): void {
    const { until, bought } = this.hub.save.meta.offers, id = offerId(o), now = this.hub.clock.now();
    bought[id] = (bought[id] ?? 0) + 1;
    bought[outKey(o)] = 1;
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
   *  the host has named its prices. Not while the save may be about to give way to another tab's: the
   *  offer's date, written then, would go over what that tab did (D631). The next match asks again. */
  wake(): void {
    if (this.hub.waiting) return;
    const { hub } = this, now = hub.clock.moment();
    if (this.allowed('week', hub.save) && this.sold('offer_week') && !this.ranThisWeek(now)) this.begin('week', hub.clock.left('week'));
    this.tier();
    if (!this.allowed('cards', hub.save) || !this.sold('offer_cards') || !this.rested('cards', E.cards.restDays)) return;
    const near = this.near();
    if (near === null) return;
    // one at a time of those that follow from what happened: the player is not shown a wall of them
    if (this.standing(now.ms).some((o) => o !== 'week')) return;
    hub.save.meta.offers.bought[PICK] = near + 1;
    this.begin('cards');
  }

  /** Whether an offer may come at all: never in the tutorial, the week's own not to a beginner on the
   *  first day, the others not in a player's first matches. */
  private allowed(o: Offer, save: Save): boolean {
    if (!this.hub.gate.open('shop', save) || !this.hub.till.open || !save.tutorialDone) return false;
    return o === 'week' ? this.settledIn(save) : save.meta.loots >= E.matches;
  }

  /** Past the first steps, by the commander's level or by the day. `firstDay` (telemetry.ts countSession):
   *  -1 is not counted yet, below that lies a player from before it was. */
  private settledIn(save: Save): boolean {
    return commanderLevel(save.meta.xp) >= WEEK_LEVEL || (save.firstDay !== -1 && this.hub.clock.moment().day > save.firstDay);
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
    const { hub } = this, { until, bought } = hub.save.meta.offers;
    delete bought[outKey(o)];
    until[offerId(o)] = hub.clock.now() + Math.min(RULE[o].hours * HOUR, most);
    hub.persist();
  }

  private match({ won, mode }: MatchDone): void {
    const { hub } = this, { bought } = hub.save.meta.offers;
    if (mode === 'tutorial' || !hub.gate.open('shop')) return;
    if (won) {
      if (!bought[LOSSES]) return;
      delete bought[LOSSES];
    } else bought[LOSSES] = (bought[LOSSES] ?? 0) + 1;
    if ((bought[LOSSES] ?? 0) >= E.supply.losses && this.allowed('supply', hub.save) && this.sold('offer_supply') && this.rested('supply', E.supply.restDays)) {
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
    if (!big || !this.allowed('tier', save) || !this.sold('offer_tier')) return false;
    delete bought[DUE];
    bought[TOP] = big;
    this.begin('tier');
    return true;
  }
}
