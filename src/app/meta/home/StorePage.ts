// The shop's page while there is no shop (it is phase 3's, and takes this page over): the way to
// recruiting, with what the player has for it.

import type { MetaHub } from '../core/metaHub';
import type { Pool } from '../recruit/poolType';
import { BannerCard, type BannerOpts } from '../ui/BannerCard';
import { el } from '../ui/el';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';

export class StorePage implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly hub: MetaHub) {}

  build(ctx: PanelCtx): void {
    const recruit = this.hub.registry.get('recruit'), [pool] = recruit.pools();
    if (!pool) return;
    const card = new BannerCard(this.recruit(pool), () => ctx.open('recruit'));
    const line = el('p', 'm-hint m-home-pity');
    const draw = (): void => {
      card.set(this.recruit(pool));
      const n = recruit.left(pool);
      line.textContent = n === 1 ? M(pool.words.next) : M(pool.words.sure, { n });
    };
    draw();
    ctx.body.append(el('div', 'm-sec', card.el, line));
    const { bus } = this.hub;
    this.off = [bus.on('open', draw), bus.on('day', draw), bus.on('grant', draw), bus.on('spend', draw)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private recruit(pool: Pool): BannerOpts {
    const { hub } = this, recruit = hub.registry.get('recruit');
    return {
      key: 'recruit', icon: 'in_recruit', title: M('ui.sys.recruit'),
      sub: recruit.free(pool) ? M('home.freePull') : M('home.noFree'),
      right: M('home.tickets', { n: recruit.tickets(pool) }),
      dot: hub.dots('recruit') > 0,
    };
  }
}
