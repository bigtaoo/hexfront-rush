// A limited offer: why it is here, what is in it, how much more than gems of the same price, and when
// it really ends. The one of cards lets the player pick the troop. Without a word which one, it shows
// the one that wants to come up, else the first that stands; closing one does not bring up the next,
// a small button leads there.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { Countdown } from '../ui/Countdown';
import { el, text } from '../ui/el';
import type { Cell } from '../ui/GridCell';
import { IconGrid } from '../ui/IconGrid';
import { rewardIcon } from '../ui/MetaIcon';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { RewardRow } from '../ui/RewardRow';
import { decimal, rewardName, type Rarity } from '../ui/words';
import { GoodsPanel } from './GoodsPanel';
import { offerId, OFFERS, type Offer } from './offerBook';

export class OfferPanel extends GoodsPanel implements MetaPanel {
  private at: Offer | null = null;
  /** The one the player was shown: said once, however often the panel is built anew. */
  private told: Offer | null = null;
  private ctx: PanelCtx | null = null;

  title(): string {
    return M('shop.offer');
  }

  build(ctx: PanelCtx, arg?: unknown): void {
    const { shop } = this, { hub } = this.deps, { offers } = shop, standing = offers.standing(hub.clock.now());
    this.ctx = ctx;
    // the one asked for, the one that comes by itself, the one the dot was for, any that stands
    const now = hub.clock.moment(), first = offers.due(now) ?? (offers.waits(now) ? 'supply' : standing[0]);
    const o = (this.at ??= standing.find((x) => offerId(x) === arg) ?? first ?? OFFERS.find((x) => offerId(x) === arg) ?? null);
    if (!o) {
      ctx.body.append(el('p', 'm-prose', M('ui.timeUp')));
      return;
    }
    const alive = (): boolean => offers.standing(hub.clock.now()).includes(o);
    const goods = new RewardRow([], { size: 'l', onTap: (r) => ctx.info(r) }), times = el('p', 'm-shop-times');
    goods.el.classList.add('m-shop-goods');
    const clock = new Countdown({ until: offers.until(o), now: () => hub.clock.now(), words: (t) => M('shop.ends', { t }), onEnd: () => draw() });
    const ends = el('p', 'm-shop-ends', clock.el);
    const grid = o === 'cards' ? new IconGrid(this.troops(), (key) => {
      if (shop.busy) return ctx.toast(M('shop.busy'));
      offers.pick(Number(key));
      draw();
    }) : null;
    this.lay(
      ctx, { icon: 'pack_offer', name: M(`shop.${offerId(o)}`), sub: M(`shop.why_${o}`) },
      goods.el, times, ends,
    );
    if (grid) {
      grid.el.classList.add('m-shop-pick');
      ctx.body.append(el('div', 'm-sec', el('h3', 'm-secTitle', M('shop.pick')), grid.el));
    }
    const buy = this.buyButton(ctx, () => offerId(o), alive);
    const other = OFFERS.find((x) => x !== o && standing.includes(x));
    const next = other && new MetaButton({
      label: M(`shop.${offerId(other)}`), kind: 'wood',
      onTap: () => {
        ctx.close();
        ctx.open('shop.offer', offerId(other));
      },
    });
    ctx.foot.append(...(next ? [next.el] : []), buy.el);
    const draw = (): void => {
      const on = alive();
      goods.set(offers.gift(o));
      text(times, M('shop.times', { x: decimal(offers.times(o)) }));
      grid?.set(this.troops());
      ends.classList.toggle('hidden', !on); // bought: nothing runs out any more
      buy.set({ label: on ? shop.price(offerId(o))! : M('ui.timeUp'), off: !on });
    };
    this.subs.add(() => clock.stop());
    this.keep(draw);
  }

  shown(): void {
    if (!this.at || this.told === this.at) return;
    this.told = this.at;
    this.shop.offers.seen(this.at);
  }

  override drop(): void {
    super.drop();
    // built anew for another language it is still up
    if (this.told && !this.ctx?.alive) this.shop.offers.closed(this.told);
  }

  /** The troops to pick from, each with how far it is to its next level. */
  private troops(): Cell[] {
    const { hub } = this.deps, { offers } = this.shop, units = hub.registry.get('units'), chosen = offers.picked();
    return offers.choices().map((u) => {
      const card = offers.cards(u);
      return {
        key: String(u), icon: rewardIcon(card), name: rewardName(card), rarity: UNITS[UNIT_KEYS[u]!].rarity as Rarity, n: card.n,
        bar: { value: hub.wallet.count('card', u), max: units.next(u)!.cards }, state: u === chosen ? 'on' : 'plain',
      };
    });
  }
}
