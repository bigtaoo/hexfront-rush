// "Lv. 12" on its little wooden plate.

import { el, text } from './el';
import { M } from './MetaLang';

export class LevelBadge {
  readonly el: HTMLElement = el('span', 'm-lv');

  constructor(n: number) {
    this.set(n);
  }

  set(n: number): void {
    text(this.el, M('ui.lv', { n }));
  }
}
