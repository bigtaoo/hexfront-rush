// The pretend shop of the dev server (web.ts, ?pay=fake), nearer to a real host than the tests' own:
// its list of purchases is the browser's, one for every tab and kept over a reload, and it can say
// what the storage holds now. With ?pay=late no purchase window answers, and what was "paid for"
// turns up a few seconds later, as a slow host's does.

import { FakePayments } from './fakePayments';
import type { CatalogItem, Purchase, Unconsumed } from './payments';
import type { KeyValueStore } from './types';

const KEY = 'hexfront_fake_pay';
/** How long after its window a late purchase turns up: enough to reload the page or leave the shop. */
export const LATE_MS = 5000;

export class DevPayments extends FakePayments {
  private listener: (() => void) | null = null;
  private news = false;

  /** `store`: the browser's storage; null where it has none, and then the list is the page's own. */
  constructor(private readonly store: KeyValueStore | null, private readonly late = false, items: CatalogItem[] | null = null) {
    super(items);
    this.stored = async (key) => this.store?.getItem(key) ?? null;
  }

  override async buy(id: string): Promise<Purchase | null> {
    if (!this.late) return this.booked(id);
    setTimeout(() => {
      void this.booked(id).then((p) => {
        if (!p) return;
        this.news = true;
        this.listener?.();
      });
    }, LATE_MS);
    return null;
  }

  override async pending(): Promise<Unconsumed> {
    this.read();
    return super.pending();
  }

  override async consume(p: Purchase): Promise<boolean> {
    this.read();
    const gone = await super.consume(p);
    this.write();
    return gone;
  }

  onLate(listener: () => void): void {
    this.listener = listener;
    if (this.news) listener();
  }

  private async booked(id: string): Promise<Purchase | null> {
    this.read();
    const p = await super.buy(id);
    this.write();
    return p;
  }

  private read(): void {
    if (!this.store) return;
    let kept: unknown;
    try {
      kept = JSON.parse(this.store.getItem(KEY) ?? '[]');
    } catch {
      kept = [];
    }
    this.open.splice(0, this.open.length, ...(Array.isArray(kept) ? (kept as Purchase[]) : []));
  }

  private write(): void {
    this.store?.setItem(KEY, JSON.stringify(this.open));
  }
}
