// What a level changes: a row per number, now and after. A row that stays as it is shows no arrow.

import { el, fill } from './el';
import type { IconName } from './iconList';
import { icon } from './MetaIcon';
import { M } from './MetaLang';

export interface CompareRow {
  label: string;
  /** Written as they are to read ("1 240", "+8%"): the block does no sums. */
  now: string;
  after?: string;
  icon?: IconName;
}

const ARROW = '<svg viewBox="0 0 24 24"><path d="M4 12h13M12 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export class CompareBlock {
  readonly el: HTMLElement = el('dl', 'm-cmp');

  constructor(rows: readonly CompareRow[]) {
    this.set(rows);
  }

  set(rows: readonly CompareRow[]): void {
    fill(this.el, ...rows.map((r) => {
      const more = r.after !== undefined && r.after !== r.now;
      const arrow = el('i', 'm-arrow');
      arrow.innerHTML = ARROW;
      const value = el('dd', '', el('span', '', r.now), more && arrow, more && el('b', '', r.after!));
      // the arrow says it to the eye; the words say it to a screen reader
      if (more) value.setAttribute('aria-label', `${M('ui.now')} ${r.now}, ${M('ui.after')} ${r.after}`);
      return el('div', 'm-cmpRow', el('dt', '', r.icon && icon(r.icon), el('span', '', r.label)), value);
    }));
  }
}
