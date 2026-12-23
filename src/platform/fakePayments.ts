// Payments that take no money: the dev server with ?pay=fake (web.ts), and the tests. It remembers
// what was bought and not consumed for the page's life, and can be told to go wrong the ways a
// host does.

import type { CatalogItem, Payments, Purchase } from './payments';

export class FakePayments implements Payments {
  supported = true;
  /** The next buy ends with nothing bought (the player closed the window). */
  refuse = false;
  /** consume() is not confirmed, and the purchase stays listed. */
  stuck = false;
  /** Whether purchases carry an id of their own (some hosts give none). */
  tokens = true;
  readonly open: Purchase[] = [];
  /** Unlike any other page load's: the save remembers the tokens it has paid out for. */
  private readonly run = Date.now().toString(36);
  private n = 0;

  /** Without `items` everything asked for is on sale, at a made-up price. */
  constructor(private readonly items: CatalogItem[] | null = null) {}

  async catalog(ids: readonly string[]): Promise<CatalogItem[]> {
    return this.items ? this.items.filter((i) => ids.includes(i.id)) : ids.map((id) => ({ id, price: '0,00 €' }));
  }

  async buy(id: string): Promise<Purchase | null> {
    if (!this.supported || this.refuse || (this.items && !this.items.some((i) => i.id === id))) return null;
    const p: Purchase = this.tokens ? { id, token: `fake-${this.run}-${++this.n}` } : { id };
    this.open.push(p);
    return p;
  }

  async pending(): Promise<Purchase[]> {
    return [...this.open];
  }

  async consume(p: Purchase): Promise<boolean> {
    const at = this.open.findIndex((o) => o.id === p.id && o.token === p.token);
    if (this.stuck || at < 0) return false;
    this.open.splice(at, 1);
    return true;
  }
}
