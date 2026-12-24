// Payments whose code comes in when they are first asked: the pretend shop of the dev server (web.ts)
// is there from the start, and still no part of a build a player gets.

import type { CatalogItem, Payments, Purchase, Unconsumed } from './payments';

export class LaterPayments implements Payments {
  readonly supported = true;
  private shop: Promise<Payments> | null = null;

  constructor(private readonly load: () => Promise<Payments>) {}

  async catalog(ids: readonly string[]): Promise<CatalogItem[]> {
    return (await this.get()).catalog(ids);
  }

  async buy(id: string): Promise<Purchase | null> {
    return (await this.get()).buy(id);
  }

  async pending(): Promise<Unconsumed> {
    return (await this.get()).pending();
  }

  async consume(p: Purchase): Promise<boolean> {
    return (await this.get()).consume(p);
  }

  /** The shop is had at once for this: something may be waiting there from before. */
  onLate(listener: () => void): void {
    void this.get().then((shop) => shop.onLate?.(listener));
  }

  async stored(key: string): Promise<string | null> {
    return (await (await this.get()).stored?.(key)) ?? null;
  }

  private get(): Promise<Payments> {
    return (this.shop ??= this.load());
  }
}
