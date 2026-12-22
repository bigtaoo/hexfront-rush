// How much of a currency the player holds, at the top of a page. A new number is written at once (what
// it says must be what a price is held against) and hops a little.

import { motion } from '../../../view/motion';
import { play } from '../../anim';
import { el, text } from './el';
import type { IconName } from './iconList';
import { icon } from './MetaIcon';
import { M } from './MetaLang';
import { short } from './words';

const HOP_MS = 220;

export class CurrencyPill {
  readonly el: HTMLElement;
  private readonly n = el('b', 'm-n');
  private value: number;

  /** With `onMore` the pill is a button with a plus: where to get more. `name` is for a screen reader. */
  constructor(ico: IconName, value: number, name: string, onMore?: () => void) {
    this.el = el(onMore ? 'button' : 'span', `m-pill${onMore ? ' more' : ''}`, icon(ico), this.n, onMore && el('i', 'm-plus', '+'));
    this.name = name;
    if (onMore) {
      (this.el as HTMLButtonElement).type = 'button';
      this.el.addEventListener('click', onMore);
    }
    this.value = value;
    this.write();
  }

  private readonly name: string;

  set(value: number): void {
    if (value === this.value) return;
    const up = value > this.value;
    this.value = value;
    this.write();
    if (up && !motion.reduce()) play(this.n, [{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], HOP_MS);
  }

  private write(): void {
    text(this.n, short(this.value));
    const more = this.el.classList.contains('more') ? `, ${M('ui.more')}` : '';
    this.el.setAttribute('aria-label', `${this.name}: ${this.value}${more}`);
    if (!more) this.el.setAttribute('role', 'img');
  }
}
