// One place of an IconGrid: a troop, a relic, a piece of the collection.

import { el, fill } from './el';
import type { IconName } from './iconList';
import { icon } from './MetaIcon';
import { M } from './MetaLang';
import { ProgressBar } from './ProgressBar';
import { RedDot } from './RedDot';
import { mark } from './RewardTile';
import { short, type Rarity } from './words';

export interface Cell {
  key: string;
  icon: IconName;
  name: string;
  rarity?: Rarity;
  lv?: number;
  /** How many, at the corner. */
  n?: number;
  /** Cards towards the next level, under the picture. */
  bar?: { value: number; max: number };
  /** on: chosen or in use. locked: not owned yet, under a lock; `hint` says how to get it. */
  state?: 'plain' | 'on' | 'locked';
  hint?: string;
  dot?: boolean;
}

export class GridCell {
  readonly el: HTMLButtonElement = el('button', 'm-cell');

  constructor(private c: Cell, onTap: (key: string) => void) {
    this.el.type = 'button';
    this.el.addEventListener('click', () => onTap(this.c.key));
    this.set(c);
  }

  set(c: Cell): void {
    this.c = c;
    const { state = 'plain' } = c;
    this.el.className = `m-cell ${state}${c.rarity === undefined ? '' : ` q${c.rarity}`}`;
    this.el.setAttribute('aria-pressed', String(state === 'on'));
    fill(
      this.el,
      el(
        'span', 'm-cellPic',
        icon(c.icon),
        c.lv !== undefined && el('span', 'm-lv', M('ui.lv', { n: c.lv })),
        c.n !== undefined && el('b', 'm-n', short(c.n)),
        state === 'locked' && mark('locked'),
      ),
      el('span', 'm-cellName m-fitWord', c.name),
      c.bar && new ProgressBar(c.bar.value, c.bar.max).el,
      c.hint && el('small', 'm-hint', c.hint),
      c.dot && new RedDot(true).el,
    );
  }
}
