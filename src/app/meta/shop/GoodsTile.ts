// One thing on the shop's shelf: its picture, how much of it, a line about it, and its price, which
// is the host's own words for money or a count of gems. The whole tile is the button; while its
// purchase runs it takes no second tap, and one that went wrong is said (D645).

import { el, fill } from '../ui/el';
import type { IconName } from '../ui/iconList';
import type { Price } from '../ui/MetaButton';
import { icon } from '../ui/MetaIcon';
import { short } from '../ui/words';

export interface GoodsOpts {
  icon: IconName;
  /** How much one gets, and what it is, for a screen reader. */
  n: number;
  name: string;
  price: string | Price;
  note?: string;
  /** A small word on the corner: "×2", of the amount shown. */
  tag?: string;
  off?: boolean;
}

export class GoodsTile {
  readonly el: HTMLButtonElement = el('button', 'm-shop-tile');
  private busy = false;
  private off = false;

  /** `failed`: the tap threw; what it was is in the console. */
  constructor(private readonly onTap: () => void | Promise<unknown>, private readonly failed: () => void) {
    this.el.type = 'button';
    this.el.addEventListener('click', () => void this.press());
  }

  set(o: GoodsOpts): void {
    const { price, note, tag } = o, money = typeof price === 'string';
    this.off = !!o.off;
    this.el.classList.toggle('off', this.off);
    this.el.setAttribute('aria-disabled', String(this.off));
    this.el.setAttribute('aria-label', `${o.name} ×${o.n}${tag ? ` ${tag}` : ''}, ${money ? price : `${price.n}`}`);
    fill(
      this.el,
      icon(o.icon),
      el('b', 'm-shop-n', short(o.n)),
      note && el('small', '', note),
      el('span', `m-shop-price${!money && price.lacking ? ' lacking' : ''}`, !money && icon(price.icon), money ? price : short(price.n)),
      tag && el('span', 'm-shop-tag', tag),
    );
  }

  private async press(): Promise<void> {
    if (this.busy || this.off) return;
    this.busy = true;
    this.el.classList.add('busy');
    try {
      await this.onTap();
    } catch (err) {
      console.error('shop', err);
      this.failed();
    } finally {
      this.busy = false;
      this.el.classList.remove('busy');
    }
  }
}
