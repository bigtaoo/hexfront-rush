// One tap that costs money, for whichever panel has the button: asks the shop, shows what arrived and
// says what did not. It never says that nothing was charged: only the host knows that, and what was
// paid for comes at the next start (till.ts). It also shows the goods that came by themselves.

import type { ProductId } from '../../../shared/products';
import type { Reward } from '../core/reward';
import { M } from '../ui/MetaLang';
import type { PanelCtx } from '../ui/panel';
import type { ShopSystem } from './shop';

export class Checkout {
  constructor(private readonly shop: ShopSystem, private readonly ctx: PanelCtx) {}

  /** True when it was bought and the player has seen it. */
  async buy(id: ProductId): Promise<boolean> {
    const { shop, ctx } = this;
    if (shop.busy) {
      ctx.toast(M('shop.busy'));
      return false;
    }
    const got = await shop.buy(id);
    // shown even when the panel has gone in the meantime: it was paid for
    if (got) await this.show(id, got);
    else ctx.toast(M('shop.notBought'));
    // what came by itself while the host's window was up has waited for this
    await this.late();
    return got !== null;
  }

  /** Goods that came with nobody at a button, one after another. While a purchase runs they may be
   *  that one's; and those a panel gone by now has not told of are the next one's. */
  async late(): Promise<void> {
    const { shop, ctx } = this;
    while (ctx.alive && !shop.busy) {
      const late = shop.late.next();
      if (!late) return;
      await this.show(late.id, late.items, M('shop.late'));
    }
  }

  private show(id: string, items: readonly Reward[], title?: string): Promise<void> | void {
    if (items.length) return this.ctx.gain(items, title);
    if (id === 'no_ads') this.ctx.toast(M('shop.noadsOn'), 'in_noads');
    // a pass or a fund: what it opened is on its own page, that it has come is said here
    else if (title) this.ctx.toast(title);
  }
}
