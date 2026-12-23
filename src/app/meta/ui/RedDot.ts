// The red dot: something here waits to be taken. A number where the number helps.

import { el, text } from './el';

export class RedDot {
  readonly el: HTMLElement = el('i', 'm-dot off');

  constructor(on: boolean | number = false) {
    // the words for a screen reader are the button's own business: a dot is read as nothing
    this.el.setAttribute('aria-hidden', 'true');
    this.set(on);
  }

  /** On, off, or a count (0 is off; more than nine is "9+"). */
  set(on: boolean | number): void {
    this.el.classList.toggle('off', !on);
    this.el.classList.toggle('num', typeof on === 'number' && on > 0);
    text(this.el, typeof on === 'number' && on > 0 ? (on > 9 ? '9+' : String(on)) : '');
  }
}
