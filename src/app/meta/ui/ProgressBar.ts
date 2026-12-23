// How far along something is. The fill slides in from the left under the track's own round ends
// (transform only: a width would lay the panel out again on every frame of it).

import { el, text } from './el';

export class ProgressBar {
  readonly el: HTMLElement;
  private readonly fillEl = el('i', 'm-fill');
  private readonly words = el('span', 'm-barText');

  /** `text` in the bar: 'count' writes 3/10, a string is itself, '' leaves it bare. */
  constructor(value: number, max: number, says: string = 'count', kind: '' | 'gold' = '') {
    this.el = el('div', `m-prog${kind ? ` ${kind}` : ''}`, el('span', 'm-track', this.fillEl), this.words);
    this.el.setAttribute('role', 'progressbar');
    this.el.setAttribute('aria-valuemin', '0');
    this.set(value, max, says);
  }

  set(value: number, max: number, says: string = 'count'): void {
    const top = Math.max(1, max);
    const at = Math.min(top, Math.max(0, value));
    this.fillEl.style.transform = `translateX(${((at / top - 1) * 100).toFixed(2)}%)`;
    this.el.classList.toggle('full', value >= max);
    this.el.setAttribute('aria-valuemax', String(top));
    this.el.setAttribute('aria-valuenow', String(at));
    text(this.words, says === 'count' ? `${value}/${max}` : says);
    this.el.classList.toggle('bare', says === '');
  }
}
