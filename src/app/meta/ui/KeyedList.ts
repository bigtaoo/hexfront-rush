// The items of a list or a grid, each kept by its key: a claimed task changes its own row and no
// other, the focus and the scroll stay where they are, and a picture is not fetched again.

/** What one item is drawn with. */
export interface Row<T> {
  readonly el: HTMLElement;
  set(item: T): void;
}

export class KeyedList<T extends { key: string }> {
  private rows = new Map<string, Row<T>>();

  constructor(
    private readonly host: HTMLElement,
    private readonly make: (item: T) => Row<T>,
  ) {}

  get size(): number {
    return this.rows.size;
  }

  row(key: string): Row<T> | undefined {
    return this.rows.get(key);
  }

  /** Brings the host to these items in this order, moving only what is out of place. */
  sync(items: readonly T[]): void {
    const next = new Map<string, Row<T>>();
    for (const it of items) {
      const had = this.rows.get(it.key);
      if (had) had.set(it);
      next.set(it.key, had ?? this.make(it));
    }
    for (const [key, row] of this.rows) if (!next.has(key)) row.el.remove();
    this.rows = next;
    let at = this.host.firstElementChild;
    for (const row of next.values()) {
      // a node moved loses its focus: one already in place is stepped over, not put in again
      if (row.el === at) at = at.nextElementSibling;
      else this.host.insertBefore(row.el, at);
    }
  }
}
