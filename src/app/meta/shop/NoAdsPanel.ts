// No more ads between the matches (D359): what goes, and what stays because the player asks for it.

import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { el } from '../ui/el';
import { GoodsPanel } from './GoodsPanel';

export class NoAdsPanel extends GoodsPanel implements MetaPanel {
  title(): string {
    return M('shop.noads');
  }

  build(ctx: PanelCtx): void {
    this.lay(ctx, { icon: 'in_noads', name: M('shop.noads'), sub: M('shop.noadsSub') }, el('p', 'm-prose', M('shop.noadsText')));
    const buy = this.buyButton(ctx, () => 'no_ads');
    ctx.foot.append(buy.el);
    this.keep(() => {
      const price = this.shop.price('no_ads'), has = this.deps.hub.save.meta.pay.noAds;
      buy.set({ label: has ? M('shop.noadsOn') : (price ?? M('shop.closed')), off: has || price === null });
    });
  }
}
