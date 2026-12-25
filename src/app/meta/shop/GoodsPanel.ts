// What the shop's pop-ups share: a picture and what it is on one side, what is in it on the other, a
// price at the bottom that buys it and closes. A page asked for a thing the host does not sell says
// so and has no button.

import type { MetaDeps } from '../core/metaDeps';
import type { ProductId } from '../../../shared/products';
import { el } from '../ui/el';
import { HeroHead, type HeroOpts } from '../ui/HeroHead';
import { MetaButton } from '../ui/MetaButton';
import type { PanelCtx } from '../ui/panel';
import { Checkout } from './Checkout';
import type { ShopSystem } from './shop';
import './shop.css';

export abstract class GoodsPanel {
  protected off: Array<() => void> = [];

  constructor(protected readonly deps: Pick<MetaDeps, 'hub'>) {}

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  protected get shop(): ShopSystem {
    return this.deps.hub.registry.get('shop');
  }

  /** The picture with its words beside what is in it. */
  protected lay(ctx: PanelCtx, hero: HeroOpts, ...kids: HTMLElement[]): HeroHead {
    const head = new HeroHead(hero);
    ctx.body.append(el('div', 'm-split m-shop-split', head.el, el('div', 'm-sec', ...kids)));
    return head;
  }

  /** The button that buys `id`; its label is the host's price. It closes the panel once bought. */
  protected buyButton(ctx: PanelCtx, id: () => ProductId, may: () => boolean = () => true): MetaButton {
    const desk = new Checkout(this.shop, ctx);
    return new MetaButton({
      label: this.shop.price(id()) ?? '', kind: 'gold',
      onTap: async () => {
        if (may() && (await desk.buy(id())) && ctx.alive) ctx.close();
      },
    });
  }

  /** Draws once now, then again whenever something could have changed what it says. */
  protected keep(draw: () => void): void {
    const { bus } = this.deps.hub;
    this.off.push(...(['open', 'day', 'grant', 'purchase'] as const).map((e) => bus.on(e, draw)));
    draw();
    // the prices may not have been heard yet
    void this.shop.refresh().then(() => this.off.length && draw());
  }
}
