// The shop (META-PLAN.md 9): registers what it sells at the till, and keeps what the panels ask for:
// the host's prices, the month card, the trade for gems, the limited offers, and goods that arrived
// with nobody at a button. The numbers are in core/economy/shop.ts, the paying in core/till.ts. The
// passes and the funds are the pass system's.

import type { Save } from '../../save';
import { SHOP_ECONOMY } from '../core/economy/shop';
import { FRAME } from '../core/frames';
import { GiftDraw } from '../core/giftDraw';
import type { Moment } from '../core/metaClock';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import type { Perks } from '../core/perks';
import type { ProductId } from '../core/products';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';
import type { PanelId } from '../ui/panelList';
import { LateGoods } from './lateGoods';
import { MonthCard } from './monthCard';
import { OfferBook, offerId, OFFERS, type Offer } from './offerBook';
import { TradeDesk } from './tradeDesk';

/** The gem packs' ids, in the table's order. */
export const gemPackId = (i: number): ProductId => `gems_${i + 1}` as ProductId;

export class ShopSystem implements MetaSystem {
  readonly id = 'shop';
  readonly card: MonthCard;
  readonly trade: TradeDesk;
  readonly offers: OfferBook;
  readonly late = new LateGoods();
  /** The host's price texts as last heard: greets and the page cannot wait for an answer. */
  private priced: ReadonlyMap<string, string> = new Map();
  /** What this system put on sale. */
  private readonly mine = new Set<string>();
  /** The purchase window that is open, or null. */
  private paying: string | null = null;

  constructor(readonly hub: MetaHub) {
    this.card = new MonthCard(hub);
    this.trade = new TradeDesk(hub);
    this.offers = new OfferBook(hub, (id) => this.price(id) !== null);
  }

  start(): void {
    if (!this.hub.gate.built('shop')) return;
    this.stock();
    const { bus } = this.hub;
    this.late.start(bus, (id) => this.mine.has(id));
    this.offers.start();
    for (const e of ['open', 'day', 'match'] as const) bus.on(e, () => void this.refresh());
  }

  /** Asks the host for its prices (the till remembers them), then sees which offers are due. */
  async refresh(): Promise<void> {
    this.priced = await this.hub.till.prices();
    this.offers.wake();
  }

  /** The host's own words for the price; null: it is not sold here, and not shown. */
  price(id: ProductId): string | null {
    const { gate, till } = this.hub;
    return gate.open('shop') && till.open ? (this.priced.get(id) ?? null) : null;
  }

  /** A purchase is under way: a second one would only wait behind it. */
  get busy(): boolean {
    return this.paying !== null;
  }

  /** The host's purchase window; what arrived, or null when nothing was bought. */
  async buy(id: ProductId): Promise<Reward[] | null> {
    if (this.paying !== null || this.price(id) === null) return null;
    this.paying = id;
    try {
      const got = await this.hub.till.buy(id);
      if (got) this.late.handed(id);
      return got;
    } finally {
      this.paying = null;
    }
  }

  /** What the first pack holds for this player: the same troop each time it is looked at. */
  firstGift(save: Save = this.hub.save): Reward[] {
    return new GiftDraw(seedOf(save.meta.salt, 'first_pack', 0)).out(SHOP_ECONOMY.first.gift);
  }

  /** The gems among them. */
  get firstGems(): number {
    return this.firstGift().find((r) => r.k === 'gems')?.n ?? 0;
  }

  /** The gems pack `i` gives now: twice as many the first time. */
  packGems(i: number, save: Save = this.hub.save): number {
    return SHOP_ECONOMY.gems[i]!.gems * (save.meta.pay.doubled[gemPackId(i)] ? 1 : 2);
  }

  /** The mine cart holds more while the month card runs, by the last day the save knows. */
  perks(save: Save, perks: Perks): void {
    if (this.card.left(save.meta.clock.day, save) > 0) perks.idleHours += SHOP_ECONOMY.card.idleHours;
  }

  /** The month card's gems of the day. What costs money lights no dot. */
  dots(save: Save, now: Moment): number {
    return this.card.waits(now.day, save) ? 1 : 0;
  }

  greets(save: Save, now: Moment): PanelId | null {
    return this.offers.due(now, save) ? 'shop.offer' : null;
  }

  private stock(): void {
    const { first, gems, card, noAds } = SHOP_ECONOMY, save = () => this.hub.save.meta;
    this.sell('first_pack', first.cents, () => this.firstGift(), () => this.firstBought(), () => save().pay.first);
    this.sell('no_ads', noAds.cents, () => [], () => void (save().pay.noAds = true), () => save().pay.noAds);
    this.sell('month_card', card.cents, () => [{ k: 'gems', n: card.now }], () => this.card.extend());
    gems.forEach(({ cents }, i) => {
      const id = gemPackId(i);
      this.sell(id, cents, () => [{ k: 'gems', n: this.packGems(i) }], () => void (save().pay.doubled[id] = true));
    });
    for (const o of OFFERS) this.offer(o);
  }

  /** The frame is worn at once, unless another is: there is nowhere to pick one, and a frame nobody
   *  sees is no frame (as the pass does it, D467). */
  private firstBought(): void {
    const { meta } = this.hub.save;
    meta.pay.first = true;
    if (!meta.frame && meta.frames.includes(FRAME.first)) meta.frame = FRAME.first;
  }

  private offer(o: Offer): void {
    this.sell(offerId(o), this.offers.cents(o), () => this.offers.gift(o), () => this.offers.done(o));
  }

  private sell(id: ProductId, cents: number, give: () => Reward[], mark: () => void, owned?: () => boolean): void {
    this.mine.add(id);
    this.hub.till.sell({ id, cents, give, mark, ...(owned && { owned }) });
  }
}
