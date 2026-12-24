// Payments that take no money: the tests', and what the dev server's are made of (devPayments.ts). It
// remembers what was bought and not consumed for the page's life, and can be told to go wrong the
// ways a host does.

import type { CatalogItem, Payments, Purchase, Unconsumed } from './payments';

export class FakePayments implements Payments {
  supported = true;
  /** The next buy ends with nothing bought (the player closed the window). */
  refuse = false;
  /** consume() is not confirmed, and the purchase stays listed. */
  stuck = false;
  /** The list of purchases cannot be read. */
  unread = false;
  /** Whether purchases carry an id of their own (some hosts give none). */
  tokens = true;
  readonly open: Purchase[] = [];
  /** The save as the host holds it, where a test lets a second tab write it. */
  stored?: (key: string) => Promise<string | null>;
  /** Unlike any other page load's or tab's: the save remembers the tokens it has paid out for. */
  private readonly run = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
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

  async pending(): Promise<Unconsumed> {
    return this.unread ? { list: [], whole: false } : { list: [...this.open], whole: true };
  }

  async consume(p: Purchase): Promise<boolean> {
    const at = this.open.findIndex((o) => o.id === p.id && o.token === p.token);
    if (this.stuck || at < 0) return false;
    this.open.splice(at, 1);
    return true;
  }
}
