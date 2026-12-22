// A list of rows, with a word where there are none.

import { el, text } from './el';
import { KeyedList } from './KeyedList';
import { ListRow, type RowItem } from './ListRow';
import { M } from './MetaLang';

export class RowList {
  readonly el: HTMLElement;
  private readonly ul = el('ul', 'm-list');
  private readonly none = el('p', 'm-none');
  private readonly list = new KeyedList<RowItem>(this.ul, (r) => new ListRow(r));

  constructor(rows: readonly RowItem[], private readonly empty = '') {
    this.el = el('div', 'm-listBox', this.ul, this.none);
    this.set(rows);
  }

  set(rows: readonly RowItem[]): void {
    this.list.sync(rows);
    text(this.none, rows.length ? '' : this.empty || M('ui.empty'));
    this.none.classList.toggle('hidden', rows.length > 0);
  }
}
