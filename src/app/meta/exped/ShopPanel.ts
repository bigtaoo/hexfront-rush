// The expedition's shop: a row for each thing sold. Rows are kept and written over, so the button
// under the thumb stays where it is from one purchase to the next.

import type { MetaDeps } from '../core/metaDeps';
import { Countdown } from '../ui/Countdown';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el } from '../ui/el';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { rewardIcon } from '../ui/MetaIcon';
import { rewardName } from '../ui/words';
import type { ShopRow } from './ExpedShop';
import { ShopLine } from './ShopLine';
import './exped.css';

export class ShopPanel implements MetaPanel {
  private off: Array<() => void> = [];
  /** The troop each card row sells, as the player last set it. */
  private readonly troop: Partial<Record<ShopRow, number>> = {};

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('exped.shop');
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps;
    const medals = new CurrencyPill('rw_medal', 0, M('ui.good.medal')), crowns = new CurrencyPill('rw_crowns', 0, M('ui.good.crowns'));
    // the rows stay as they were when the shop was opened: nothing in it raises the commander's level
    const rows = hub.registry.get('exped').shop.rows();
    const lines = rows.map((row) => new ShopLine(hub, row, this.chosen(row), {
      choose: (u) => {
        this.troop[row] = u;
        draw();
      },
      buy: (u) => this.buy(ctx, row, u),
    }));
    const time = new Countdown({ until: 0, now: () => hub.clock.now(), onEnd: () => draw(), words: (t) => M('exped.restock', { t }) });
    const draw = (): void => {
      medals.set(hub.wallet.count('medal'));
      crowns.set(hub.wallet.count('crowns'));
      rows.forEach((row, i) => lines[i]!.set(this.chosen(row)));
      time.set({ until: hub.clock.now() + hub.clock.left('day') });
    };
    draw();
    ctx.head.append(medals.el, crowns.el);
    ctx.body.append(el('div', 'm-sec', time.el, el('div', 'm-exped-shop', ...lines.map((l) => l.el))));
    this.off = [() => time.stop(), hub.bus.on('open', draw), hub.bus.on('grant', draw), hub.bus.on('spend', draw)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  /** Until the player says otherwise: the row's first troop that still takes cards. */
  private chosen(row: ShopRow): number | undefined {
    const { hub } = this.deps, { shop } = hub.registry.get('exped'), troops = shop.troops(row);
    return this.troop[row] ?? troops.find((u) => shop.goods(row, u).k === 'card') ?? troops[0];
  }

  private buy(ctx: PanelCtx, row: ShopRow, troop: number | undefined): void {
    const { hub } = this.deps, { shop } = hub.registry.get('exped'), cost = shop.cost(row);
    const got = shop.buy(row, troop);
    if (got) {
      ctx.sound('coin');
      for (const r of got) ctx.toast(`${rewardName(r)} +${r.n}`, rewardIcon(r));
      return;
    }
    ctx.sound('error');
    if (!hub.wallet.has(cost)) ctx.toast(M('ui.lacking', { name: rewardName(cost) }), rewardIcon(cost));
  }
}
