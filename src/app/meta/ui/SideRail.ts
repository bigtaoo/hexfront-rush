// The small entries down one side of the home page: the first purchase and the pass at the left, the
// tasks and the check-in at the right.

import { el, fill, tap } from './el';
import type { IconName } from './iconList';
import { KeyedList } from './KeyedList';
import { icon } from './MetaIcon';
import { RedDot } from './RedDot';

export interface RailItem {
  key: string;
  icon: IconName;
  label: string;
  dot?: boolean | number;
  /** Under the picture instead of the label: a countdown's element. */
  clock?: HTMLElement;
}

export class SideRail {
  readonly el: HTMLElement;
  private readonly list: KeyedList<RailItem>;

  constructor(side: 'left' | 'right', items: readonly RailItem[], onTap: (key: string) => void) {
    this.el = el('nav', `m-rail ${side}`);
    this.list = new KeyedList<RailItem>(this.el, (first) => {
      const b = tap('m-entry', () => onTap(first.key));
      const set = (it: RailItem): void => {
        b.setAttribute('aria-label', it.label);
        fill(b, icon(it.icon), el('span', 'm-fitWord', it.clock ?? it.label), new RedDot(it.dot ?? false).el);
      };
      set(first);
      return { el: b, set };
    });
    this.set(items);
  }

  set(items: readonly RailItem[]): void {
    this.list.sync(items);
  }
}
