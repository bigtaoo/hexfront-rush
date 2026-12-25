// The shop's page: the way to recruiting, what is on offer now, gems for goods, the gem packs. What
// costs money is there only where the host sells it and has named its price; the rest stands without.
// Every piece is built once and written over in place, so a tap never lands on one just replaced.

import type { MetaDeps } from '../core/metaDeps';
import type { ProductId } from '../../../shared/products';
import { SHOP_ECONOMY as E } from '../core/economy/shop';
import { BannerCard, type BannerOpts } from '../ui/BannerCard';
import { Countdown } from '../ui/Countdown';
import { el, text } from '../ui/el';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { FUND_IDS, FUND_PRODUCT, type FundId } from '../pass/Funds';
import { PassOffers } from '../pass/PassOffers';
import { rewardIcon } from '../ui/MetaIcon';
import { decimal, rewardName, short } from '../ui/words';
import { Checkout } from './Checkout';
import { GoodsTile } from './GoodsTile';
import { offerId, OFFERS, type Offer } from './offerBook';
import { gemPackId, type ShopSystem } from './shop';
import { WARES } from './tradeDesk';
import './shop.css';

const show = (e: HTMLElement, on: boolean): void => void e.classList.toggle('m-shop-none', !on);

/** A fund's card by a name of its own: a promotion's offer is called 'tier' as well. */
const fundKey = (id: FundId): string => `fund.${id}`;

export class ShopPage implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, shop = hub.registry.get('shop'), desk = new Checkout(shop, ctx);
    const parts = [this.recruit(ctx), this.banners(ctx, shop, () => draw()), this.trade(ctx, shop), this.gems(ctx, shop, desk)];
    const [recruit, banners, trade, gems] = parts as [Part, Part, Part, Part];
    const draw = (): void => {
      if (!ctx.alive) return;
      for (const p of parts) p.draw();
    };
    const load = async (): Promise<void> => {
      draw();
      await shop.refresh();
      draw();
      if (ctx.alive) await desk.late();
    };
    ctx.body.append(el('div', 'm-split', el('div', 'm-shop-side', recruit.el, banners.el), el('div', 'm-shop-side', trade.el, gems.el)));
    const { bus } = hub;
    this.off = [
      ...(['open', 'day', 'match'] as const).map((e) => bus.on(e, () => void load())),
      ...(['grant', 'spend', 'ad', 'offer'] as const).map((e) => bus.on(e, draw)),
      bus.on('purchase', draw),
      bus.on('late', () => void desk.late()),
      ...parts.map((p) => () => p.drop?.()),
    ];
    void load();
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private recruit(ctx: PanelCtx): Part {
    const { hub } = this.deps, line = el('p', 'm-hint m-shop-pity');
    const say = (): BannerOpts => {
      const sys = hub.registry.get('recruit'), pool = sys.pools()[0];
      const n = pool ? sys.left(pool) : 0;
      text(line, !pool ? '' : n === 1 ? M(pool.words.next) : M(pool.words.sure, { n }));
      return {
        key: 'recruit', icon: 'in_recruit', title: M('ui.sys.recruit'),
        sub: pool && !sys.free(pool) ? M('home.noFree') : M('home.freePull'),
        right: M('home.tickets', { n: pool ? sys.tickets(pool) : 0 }),
        dot: hub.dots('recruit') > 0,
      };
    };
    const card = new BannerCard(say(), () => ctx.open('recruit')), box = el('div', 'm-sec', card.el, line);
    return {
      el: box,
      draw: () => {
        card.set(say());
        show(box, hub.registry.get('recruit').pools().length > 0);
      },
    };
  }

  private banners(ctx: PanelCtx, shop: ShopSystem, again: () => void): Part {
    const { hub } = this.deps, box = el('div', 'm-list');
    const cards = new Map<string, BannerCard>(), clocks = new Map<Offer, Countdown>();
    const put = (o: BannerOpts | null, key: string, onTap: () => void): void => {
      let card = cards.get(key);
      if (!card) {
        if (!o) return;
        cards.set(key, (card = new BannerCard(o, onTap)));
      }
      if (o) card.set(o);
      show(card.el, !!o);
    };
    const place = (): void => {
      // in this order whenever one of them comes first or later
      const order = ['first', ...OFFERS, 'month', ...FUND_IDS.map(fundKey), 'noads'].flatMap((k) => cards.get(k)?.el ?? []);
      if (order.some((e, i) => box.children[i] !== e)) box.replaceChildren(...order);
    };
    const offer = (o: Offer): BannerOpts => {
      let clock = clocks.get(o);
      if (!clock) clocks.set(o, (clock = new Countdown({ until: shop.offers.until(o), now: () => hub.clock.now(), onEnd: again })));
      else clock.set({ until: shop.offers.until(o) });
      return { key: o, icon: 'in_offer', title: M(`shop.${offerId(o)}`), sub: M('shop.times', { x: decimal(shop.offers.times(o)) }), right: clock.el };
    };
    return {
      el: box,
      draw: () => {
        const { pay } = hub.save.meta, first = shop.price('first_pack'), noads = shop.price('no_ads');
        const stand = shop.offers.standing(hub.clock.now());
        put(first && !pay.first ? { key: 'first', icon: 'in_first', title: M('shop.first'), sub: M('shop.firstSub', { n: shop.firstGems }), right: first } : null, 'first', () => ctx.open('shop.first'));
        for (const o of OFFERS) {
          if (!stand.includes(o)) clocks.get(o)?.stop();
          put(stand.includes(o) ? offer(o) : null, o, () => ctx.open('shop.offer', offerId(o)));
        }
        put(this.month(shop), 'month', () => ctx.open('shop.month'));
        for (const id of FUND_IDS) put(this.fund(shop, id), fundKey(id), () => ctx.open(id === 'growth' ? 'pass.fund' : 'pass.rankfund'));
        put(noads && !pay.noAds ? { key: 'noads', icon: 'in_noads', title: M('shop.noads'), sub: M('shop.noadsSub'), right: noads } : null, 'noads', () => ctx.open('shop.noads'));
        place();
      },
      drop: () => clocks.forEach((c) => c.stop()),
    };
  }

  /** The card stands here as long as it runs, even where it can no longer be bought. */
  private month(shop: ShopSystem): BannerOpts | null {
    const { hub } = this.deps, day = hub.clock.dayKey, left = shop.card.left(day), price = shop.price('month_card');
    if (!hub.gate.open('shop') || (!left && !price)) return null;
    const waits = shop.card.waits(day);
    return {
      key: 'month', icon: 'in_month', title: M('shop.month'),
      sub: waits ? M('shop.monthReady') : left ? M('shop.monthLeft', { n: left }) : M('shop.monthSub', { n: E.card.now + E.card.daily * E.card.days, d: E.card.days }),
      right: left ? undefined : price!,
      dot: waits,
    };
  }

  /** The pass system's own page sells it and pays it out; here is a way there. */
  private fund(shop: ShopSystem, id: FundId): BannerOpts | null {
    const { hub } = this.deps, { funds } = hub.registry.get('pass'), price = shop.price(FUND_PRODUCT[id]), has = funds.owns(id);
    if (!hub.gate.open('pass') || !PassOffers.funds(hub).includes(id) || (!has && !price)) return null;
    return {
      key: fundKey(id), icon: id === 'growth' ? 'in_fund' : 'in_rankfund', title: M(`pass.fund.${id}`),
      sub: M('pass.fund.sum', { n: short(funds.total(id)) }), right: has ? undefined : price!, dot: funds.waits(id).length > 0,
    };
  }

  private trade(ctx: PanelCtx, shop: ShopSystem): Part {
    const { hub } = this.deps, now = (): number => hub.clock.now(), next = (): number => now() + hub.clock.left('day');
    const clock = new Countdown({ until: next(), now, words: (t) => M('shop.tradeNew', { t }) });
    const failed = (): void => ctx.toast(M('ui.failed'));
    const tiles = WARES.map((w) => new GoodsTile(() => {
      const got = shop.trade.buy(w);
      if (!got) return ctx.toast(M('ui.lacking', { name: M('ui.good.gems') }), 'rw_gems');
      ctx.sound('coin');
      for (const r of got) ctx.toast(`${rewardName(r)} +${r.n}`, rewardIcon(r));
    }, failed));
    const box = el('div', 'm-sec', el('h3', 'm-secTitle', M('shop.trade')), el('div', 'm-shop-shelf two', ...tiles.map((t) => t.el)), el('p', 'm-hint m-shop-pity', clock.el));
    return {
      el: box,
      draw: () => {
        show(box, hub.gate.open('shop'));
        if (Math.abs(clock.left - hub.clock.left('day')) > 2000 || !clock.left) clock.set({ until: next() });
        WARES.forEach((w, i) => {
          const { gift, price } = E.trade[w], left = shop.trade.left(w, hub.clock.dayKey);
          tiles[i]!.set({
            icon: rewardIcon(gift as { k: 'crowns' }), n: gift.n, name: M(`ui.good.${w}`), off: !left,
            note: left ? M('shop.tradeLeft', { n: left }) : M('ui.soldOut'),
            price: { icon: 'rw_gems', n: price, lacking: !hub.wallet.has({ k: 'gems', n: price }) },
          });
        });
      },
      drop: () => clock.stop(),
    };
  }

  private gems(ctx: PanelCtx, shop: ShopSystem, desk: Checkout): Part {
    const twice = el('p', 'm-hint m-shop-pity', M('shop.double'));
    const failed = (): void => ctx.toast(M('ui.failed'));
    const packs = E.gems.map((_, i) => ({ id: gemPackId(i) as ProductId, tile: new GoodsTile(() => desk.buy(gemPackId(i)), failed) }));
    const box = el('div', 'm-sec', el('h3', 'm-secTitle', M('ui.good.gems')), el('div', 'm-shop-shelf', ...packs.map((p) => p.tile.el)), twice);
    return {
      el: box,
      draw: () => {
        const { doubled } = this.deps.hub.save.meta.pay;
        const sold = packs.filter(({ id, tile }, i) => {
          const price = shop.price(id);
          show(tile.el, price !== null);
          if (price !== null) tile.set({ icon: `pack_gems_${i + 1}` as 'pack_gems_1', n: E.gems[i]!.gems, name: M('ui.good.gems'), price, tag: doubled[id] ? undefined : '×2' });
          return price !== null;
        });
        show(box, sold.length > 0);
        show(twice, sold.some(({ id }) => !doubled[id]));
      },
    };
  }
}

/** A section of the page: written over by `draw`, its clocks let go by `drop`. */
interface Part {
  el: HTMLElement;
  draw(): void;
  drop?(): void;
}
