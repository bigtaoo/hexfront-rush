// Label and value, a line each: the career, a rank table's own line, an item's numbers.

import { el, fill } from './el';

export interface StatLine {
  label: string;
  value: string;
}

export class StatTable {
  readonly el: HTMLElement = el('dl', 'm-stats');

  constructor(rows: readonly StatLine[]) {
    this.set(rows);
  }

  set(rows: readonly StatLine[]): void {
    fill(this.el, ...rows.map((r) => el('div', '', el('dt', '', r.label), el('dd', '', r.value))));
  }
}
