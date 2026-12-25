// The buying on the pass's panels: the host's price texts, fetched once a panel is up, and a button
// that says how a purchase ended. A product without a price is not sold here and gets no button.

import type { MetaHub } from '../core/metaHub';
import type { ProductId } from '../../../shared/products';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { PanelCtx } from '../ui/panel';

export class PassBuy {
  private prices: ReadonlyMap<string, string> = new Map();
  /** One window at a time, also when the button was drawn anew under it. */
  private going = false;

  constructor(private readonly hub: MetaHub, private readonly ctx: PanelCtx) {}

  /** Asks the host for its prices; `then` draws what they change. */
  async load(then: () => void): Promise<void> {
    if (!this.hub.till.open) return;
    this.prices = await this.hub.till.prices();
    if (this.ctx.alive) then();
  }

  sells(id: ProductId): boolean {
    return this.hub.till.open && this.prices.has(id);
  }

  /** The button for a product on sale, null for one that is not. `done` runs once it is the player's. */
  button(id: ProductId, thanks: () => string, done: () => void): MetaButton | null {
    if (!this.sells(id)) return null;
    return new MetaButton({ label: `${M('ui.buy')} ${this.prices.get(id)!}`, kind: 'gold', onTap: () => this.buy(id, thanks, done) });
  }

  private async buy(id: ProductId, thanks: () => string, done: () => void): Promise<void> {
    if (this.going) return;
    this.going = true;
    const { ctx } = this;
    try {
      const got = await this.hub.till.buy(id);
      if (!ctx.alive) return;
      if (!got) return ctx.toast(M('pass.notBought'));
      if (got.length) await ctx.gain(got, thanks());
      else ctx.toast(thanks());
      if (ctx.alive) done();
    } catch (err) {
      console.error('pass', err);
      if (ctx.alive) ctx.toast(M('ui.failed'));
    } finally {
      this.going = false;
    }
  }
}
