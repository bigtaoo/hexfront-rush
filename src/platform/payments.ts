// Buying things for real money, as the game sees it (the host's own payments behind it: Bridge's on
// Playgama, FakePayments in development and in tests). What a product is and what it gives is the
// game's (app/meta/core/till.ts); here are only the host's four calls.
//
// A purchase that can be made again (gems, a month card) stays on the host's list until it is
// consumed: the game gives the goods, saves, and only then consumes it. So a purchase the page did
// not live to give is still listed the next time, and is given then. A thing bought for good is
// never consumed and stays listed for ever.

export interface CatalogItem {
  id: string;
  /** What it costs, as the host writes it ("4,99 €", "49 YAN"): shown as it is, never parsed. */
  price: string;
}

export interface Purchase {
  /** The product's id (the console's in-app products). */
  id: string;
  /** This one purchase's own id, on hosts that say it; two are compared by sameToken (purchaseToken.ts). */
  token?: string;
}

/** What a host still lists. */
export interface Unconsumed {
  list: Purchase[];
  /** False when the host's list could not be read: `list` is what is known without it, and says
   *  nothing about what else is there. */
  whole: boolean;
}

/** Every promise settles, and none rejects: an implementation bounds the host's answers itself, as
 *  the ads do (playgama/bridge.ts). */
export interface Payments {
  /** Whether anything can be bought here. Where not, no paid entry is shown at all. */
  readonly supported: boolean;
  /** Of the products `ids` those on sale here, with their prices; empty when it cannot be read. */
  catalog(ids: readonly string[]): Promise<CatalogItem[]>;
  /** The host's own purchase window; null when nothing was bought (closed, refused, failed). */
  buy(id: string): Promise<Purchase | null>;
  /** Everything paid for and not consumed. */
  pending(): Promise<Unconsumed>;
  /** The goods are given and saved: takes it off the list. False when the host did not confirm. */
  consume(p: Purchase): Promise<boolean>;
  /** Called when something paid for turned up after the call it belonged to had ended (a purchase
   *  window that answered past its wait, a list that came late, the line back): pending() has it
   *  now. Called at once when that has happened already. Hosts that never do leave it out. */
  onLate?(listener: () => void): void;
  /** What the host's storage holds under `key` at this moment, past this page's own copy of it: a
   *  second tab may have written since. Null when it is empty or cannot be read. Left out where the
   *  save is not the host's. */
  stored?(key: string): Promise<string | null>;
}
