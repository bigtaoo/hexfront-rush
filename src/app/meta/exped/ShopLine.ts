// One thing the expedition's shop sells: what it is, how often it can still be had today, its price;
// under a card row the troops its cards can be of, to choose from.

import type { MetaHub } from '../core/metaHub';
import { el, fill, text } from '../ui/el';
import type { Cell } from '../ui/GridCell';
import { IconGrid } from '../ui/IconGrid';
import { MetaButton } from '../ui/MetaButton';
import { icon, rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { rewardName, rewardRarity, rarityName } from '../ui/words';
import type { ShopRow } from './ExpedShop';

export interface ShopLineDo {
  choose: (troop: number) => void;
  buy: (troop: number | undefined) => void;
}

export class ShopLine {
  readonly el: HTMLElement;
  private readonly pic = el('span', 'm-exped-pic');
  private readonly name = el('b', 'm-rowTitle');
  private readonly left = el('small');
  private readonly button: MetaButton;
  private readonly grid: IconGrid | null;

  constructor(private readonly hub: MetaHub, private readonly row: ShopRow, private troop: number | undefined, on: ShopLineDo) {
    const cards = this.shop.troops(row).length > 0;
    this.button = new MetaButton({ label: M('ui.buy'), kind: 'gold', size: 's', onTap: () => on.buy(this.troop) });
    this.grid = cards ? new IconGrid([], (key) => on.choose(Number(key))) : null;
    this.el = el(
      'div', `m-row m-exped-line${cards ? ' cards' : ''}`,
      this.pic, el('div', 'm-rowText', this.name, this.left), this.button.el, this.grid?.el,
    );
    this.set(troop);
  }

  set(troop: number | undefined): void {
    this.troop = troop;
    const { shop, row, hub } = this, left = shop.left(row), cost = shop.cost(row), goods = shop.goods(row, troop);
    const rarity = this.grid && rewardRarity({ k: 'card', id: troop });
    // a picture for what is not chosen below only: the chosen troop is framed in the grid
    fill(this.pic, !this.grid && icon(rewardIcon(goods), 'm'));
    this.pic.classList.toggle('hidden', !!this.grid);
    text(this.name, `${rewardName(goods)} ×${goods.n}`);
    text(this.left, `${rarity == null ? '' : `${rarityName(rarity)} · `}${M('exped.left', { n: left })}`);
    this.button.set({
      label: M(left ? 'ui.buy' : 'ui.soldOut'),
      price: left ? { icon: rewardIcon(cost), n: cost.n, lacking: !hub.wallet.has(cost) } : null,
      off: !left,
    });
    this.grid?.set(shop.troops(row).map((u) => this.cell(u)));
  }

  private get shop() {
    return this.hub.registry.get('exped').shop;
  }

  private cell(u: number): Cell {
    const { hub } = this, card = { k: 'card' as const, id: u }, step = hub.registry.get('units').next(u);
    return {
      key: String(u),
      icon: rewardIcon(card),
      name: rewardName(card),
      rarity: rewardRarity(card) ?? undefined,
      lv: hub.save.meta.unitLv[u],
      state: u === this.troop ? 'on' : 'plain',
      ...(step ? { bar: { value: hub.wallet.count('card', u), max: step.cards } } : { hint: M('ui.max') }),
    };
  }
}
