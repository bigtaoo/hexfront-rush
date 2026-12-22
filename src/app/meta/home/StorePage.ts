// The shop's page while there is no shop (it is phase 3's, and takes this page over): the way to
// recruiting, with what the player has for it.

import { RECRUIT_ECONOMY } from '../core/economy/recruit';
import type { MetaHub } from '../core/metaHub';
import { BannerCard, type BannerOpts } from '../ui/BannerCard';
import { el } from '../ui/el';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';

export class StorePage implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly hub: MetaHub) {}

  build(ctx: PanelCtx): void {
    const card = new BannerCard(this.recruit(), () => ctx.open('recruit'));
    const line = el('p', 'm-hint m-home-pity');
    const draw = (): void => {
      card.set(this.recruit());
      const n = this.pity();
      line.textContent = n === null ? '' : M('home.pity', { n });
    };
    draw();
    ctx.body.append(el('div', 'm-sec', card.el, line));
    const { bus } = this.hub;
    this.off = [bus.on('open', draw), bus.on('day', draw), bus.on('grant', draw), bus.on('spend', draw)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private recruit(): BannerOpts {
    const { hub } = this, free = hub.save.meta.pull.freeDay !== hub.clock.dayKey;
    return {
      key: 'recruit', icon: 'in_recruit', title: M('ui.sys.recruit'),
      sub: free ? M('home.freePull') : M('home.noFree'),
      right: M('home.tickets', { n: hub.wallet.count('ticket') }),
      dot: hub.dots('recruit') > 0,
    };
  }

  /** Pulls to the sure legendary; null while the table has no such number. */
  private pity(): number | null {
    const { pity } = RECRUIT_ECONOMY as { readonly pity?: number };
    return pity === undefined ? null : Math.max(1, pity - this.hub.save.meta.pull.pity);
  }
}
