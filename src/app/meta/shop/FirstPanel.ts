// The first purchase's pack: what is in it, how much more than gems of the same price, once only.

import { SHOP_ECONOMY } from '../core/economy/shop';
import { el } from '../ui/el';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { RewardRow } from '../ui/RewardRow';
import { decimal } from '../ui/words';
import { timesWorth } from './goodsValue';
import { GoodsPanel } from './GoodsPanel';

export class FirstPanel extends GoodsPanel implements MetaPanel {
  title(): string {
    return M('shop.first');
  }

  build(ctx: PanelCtx): void {
    const { shop } = this, { hub } = this.deps, gift = shop.firstGift();
    const goods = new RewardRow(gift, { size: 'l', onTap: (r) => ctx.info(r) });
    goods.el.classList.add('m-shop-goods');
    this.lay(
      ctx, { icon: 'pack_first', name: M('shop.first'), sub: M('shop.firstSub', { n: shop.firstGems }) },
      goods.el, el('p', 'm-shop-times', M('shop.times', { x: decimal(timesWorth(SHOP_ECONOMY.first.cents, gift)) })), el('p', 'm-hint m-shop-pity', M('shop.once')),
    );
    const buy = this.buyButton(ctx, () => 'first_pack');
    ctx.foot.append(buy.el);
    this.keep(() => {
      const price = shop.price('first_pack'), has = hub.save.meta.pay.first;
      buy.set({ label: has ? M('ui.soldOut') : (price ?? M('shop.closed')), off: has || price === null });
    });
  }
}
