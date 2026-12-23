// The month card: what it brings, the days left, today's gems, and another card behind this one.

import { SHOP_ECONOMY } from '../core/economy/shop';
import { el, text } from '../ui/el';
import type { IconName } from '../ui/iconList';
import { icon } from '../ui/MetaIcon';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { GoodsPanel } from './GoodsPanel';

const E = SHOP_ECONOMY.card;
const line = (pic: IconName, words: string): HTMLElement => el('li', '', icon(pic), el('span', '', words));

export class MonthPanel extends GoodsPanel implements MetaPanel {
  title(): string {
    return M('shop.month');
  }

  build(ctx: PanelCtx): void {
    const { shop } = this, { hub } = this.deps, { card } = shop, rule = el('p', 'm-hint m-shop-pity');
    const head = this.lay(
      ctx, { icon: 'pack_month', name: M('shop.month') },
      el(
        'ul', 'm-shop-perks',
        line('rw_gems', M('shop.monthNow', { n: E.now })),
        line('in_month', M('shop.monthDaily', { n: E.daily, d: E.days })),
        line('in_idle', M('shop.monthIdle', { h: E.idleHours })),
        line('in_noads', M('shop.monthAds', { a: M('rewards.flip'), b: M('idle.rush') })),
      ),
      rule,
    );
    const claim = new MetaButton({
      label: M('ui.claim'), dot: true,
      onTap: () => {
        const got = card.claim();
        return got?.length ? ctx.gain(got) : undefined;
      },
    });
    const buy = this.buyButton(ctx, () => 'month_card', () => card.room(hub.clock.dayKey));
    ctx.foot.append(claim.el, buy.el);
    this.keep(() => {
      const day = hub.clock.dayKey, left = card.left(day), waits = card.waits(day), room = card.room(day), price = shop.price('month_card');
      head.set({ sub: left ? M('shop.monthLeft', { n: left }) : M('shop.monthSub', { n: E.now + E.daily * E.days, d: E.days }) });
      text(rule, room ? M('shop.monthRule') : M('shop.monthFull'));
      claim.set({ label: waits ? M('ui.claim') : M('ui.claimed'), off: !waits, dot: waits });
      claim.el.classList.toggle('m-shop-none', !left);
      buy.set({ label: price ?? M('shop.closed'), off: price === null || !room });
      buy.el.classList.toggle('m-shop-none', price === null && left > 0);
    });
  }
}
