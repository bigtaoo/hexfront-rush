// A grid of places that fills the width with as many columns as fit.

import { el } from './el';
import { GridCell, type Cell } from './GridCell';
import { KeyedList } from './KeyedList';

export class IconGrid {
  readonly el: HTMLElement = el('div', 'm-grid');
  private readonly list: KeyedList<Cell>;

  constructor(cells: readonly Cell[], onTap: (key: string) => void) {
    this.list = new KeyedList<Cell>(this.el, (c) => new GridCell(c, onTap));
    this.set(cells);
  }

  set(cells: readonly Cell[]): void {
    this.list.sync(cells);
  }
}
