// A breakthrough's stars: so many lit of so many.

import { el, fill } from './el';

const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z"/></svg>';

export class Stars {
  readonly el: HTMLElement = el('span', 'm-stars');

  constructor(n: number, max: number) {
    this.el.setAttribute('role', 'img');
    this.set(n, max);
  }

  set(n: number, max: number): void {
    this.el.setAttribute('aria-label', `${n}/${max}`);
    fill(this.el, ...Array.from({ length: max }, (_, i) => {
      const s = el('i', i < n ? 'on' : '');
      s.innerHTML = STAR;
      return s;
    }));
  }
}
