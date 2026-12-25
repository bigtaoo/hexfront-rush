// Where money turns into goods. A system registers what it sells (sell(), in its start()) and buys
// by the id; the order of things is kept here: paid for, given and written into the save in one
// go, and only then consumed at the host. Whatever that chain is cut at, the next start finds the
// purchase still listed: given then if it was not, only consumed if it was (pay.done).
//
// Nothing is bought or given while the save itself is in doubt (the host's storage has not
// answered, platform/types.ts saveSettled): goods written into a save that is about to be replaced
// would be paid for and gone.
//
// A second tab of the same player plays from a save of its own, and whichever writes last is the one
// that stays. So what the stored save says was given is not given here as well, nor let go of: it
// is left on the host's list, and comes here if this tab's save has taken the other's place. And the
// other's save is asked for (claim), so that this one, older, does not go over the goods (D598).
//
// What was given is written down until the host has let go of it, and struck out then (doneBook.ts):
// a purchase whose consumption nobody confirmed is asked about again on the next look at the menu.

import type { TrackData } from '../../../platform/types';
import type { CatalogItem, Payments, Purchase } from '../../../platform/payments';
import { faultReport } from '../../../shared/faultReport';
import { SAVE_KEY, type Save } from '../../save';
import { DoneBook } from './doneBook';
import { drop } from './drop';
import { LATE_MAX } from './lateField';
import type { MetaBus } from './metaBus';
import type { MetaGate } from './metaGate';
import type { Reward } from './reward';
import type { Wallet } from './wallet';

export interface Product {
  /** The console's in-app product id. */
  id: string;
  /** The price tier in US cents: for the telemetry and pay.cents only, never shown. */
  cents: number;
  /** What it gives, read before `mark` runs (a first purchase doubled reads that it is the first). */
  give(): readonly Reward[];
  /** Writes down what is not a reward: the month card's last day, the pass unlocked. */
  mark?(): void;
  /** Bought once for good (no ads, a fund): whether the save has it. It is never consumed, and is
   *  given again only to a save that lost it. Left out for whatever can be bought again. */
  owned?(): boolean;
  /** Whether it may be bought now (the card has room, the offer stands); left out: always. Asked
   *  before the host's window opens. What is paid for already is given whatever this says. */
  can?(): boolean;
}

export interface TillDeps {
  save: () => Save;
  persist: () => void;
  track: (name: string, data: TrackData) => void;
  bus: MetaBus;
  gate: MetaGate;
  wallet: Wallet;
  payments: Payments | null;
  settled: () => boolean;
  /** The stored save was given goods that this one lacks: takes it if it may (app/otherTab.ts); whether
   *  it did. */
  claim: () => Promise<boolean>;
}

export class Till {
  private readonly products = new Map<string, Product>();
  /** One thing at a time: a restore and a purchase of the same product must not mix. */
  private line: Promise<unknown> = Promise.resolve();
  /** The host's list was gone through this page, and nothing on it was left for later. */
  restored = false;
  /** Something given has not been let go of. */
  private stuck = false;
  /** It was found shut: `till` is said once it is not. */
  private shut = false;
  /** What a window was opened for on this page and nothing came of yet. */
  private readonly wanted = new Set<string>();
  private asked: Promise<CatalogItem[]> | null = null;
  /** The prices as last read; empty until then. */
  private tags: ReadonlyMap<string, string> = new Map();

  constructor(private readonly d: TillDeps) {}

  /** Whether anything can be bought now: every paid entry asks this, and hides when not. */
  get open(): boolean {
    return this.d.gate.built('shop') && this.d.payments?.supported === true && this.d.settled();
  }

  /** There is no way to pay here, for certain: `open` is false as well while the host has not answered,
   *  and that is no answer (D695). */
  get none(): boolean {
    return this.d.settled() && this.d.payments?.supported !== true;
  }

  /** Puts a product on sale; a system does it in start(). */
  sell(p: Product): void {
    this.products.set(p.id, p);
  }

  /** The host's prices by product id; a product missing there is not for sale and not shown. */
  async prices(): Promise<ReadonlyMap<string, string>> {
    if (!this.open) return new Map();
    this.asked ??= this.d.payments!.catalog([...this.products.keys()]);
    // a price that could not be asked for is asked for again, never the same refusal once more
    const items = await this.asked.catch((err: unknown) => this.fault('catalog', err, [] as CatalogItem[]));
    if (!items.length) this.asked = null; // it could not be read: asked again the next time
    else this.tags = new Map(items.map((i) => [i.id, i.price]));
    return this.tags;
  }

  /** Whether `id` can be bought at a price the host has named. False until prices() has answered. */
  priced(id: string): boolean {
    return this.open && this.tags.has(id);
  }

  /** The host's purchase window for `id`; what was given, or null when nothing was bought. */
  buy(id: string): Promise<Reward[] | null> {
    return this.queue('buy', async () => {
      const product = this.products.get(id);
      if (!product || !this.open || product.owned?.() || product.can?.() === false) return null;
      if (!this.restored && this.book.open) await this.tidy();
      if (!(await this.cleared(id))) return null;
      this.wanted.add(id);
      const p = await this.window(product);
      if (!p) return null;
      // one without a token is new: cleared() has seen to the last
      if (p.token && (await this.elsewhere(p, product))) {
        this.restored = false; // the list is gone through again: the other tab may have let go of it
        await this.d.claim();
        return null;
      }
      return this.settle(p, product, false);
    }, null);
  }

  /** Gives what was paid for and never arrived (metaHub.ts, once the page is up and the save is certain). */
  restore(): Promise<void> {
    return this.queue('restore', async () => {
      if (!this.open) return void (this.shut = true);
      if (this.shut) {
        this.shut = false;
        this.d.bus.emit('till', {});
      }
      const { list, whole } = await this.d.payments!.pending();
      let theirs = false;
      this.stuck = false;
      this.gone(list, whole);
      for (const p of list) {
        const product = this.products.get(p.id);
        // unknown here (a newer build's, a retired one): left listed, nothing is lost
        if (!product || product.owned?.()) continue;
        // the list is not today's: what may be on it still, though let go of, waits for one that is
        if (!whole && !product.owned && (this.book.doubts(p) || (await this.stored()).doubts(p))) continue;
        if (await this.elsewhere(p, product)) theirs = true;
        else await this.settle(p, product, true);
      }
      this.restored = whole && !theirs && !this.stuck;
      if (theirs) await this.d.claim();
    }, undefined);
  }

  private queue<T>(what: string, job: () => Promise<T>, failed: T): Promise<T> {
    const run = this.line.then(job).catch((err: unknown) => this.fault(what, err, failed));
    this.line = run;
    return run;
  }

  /** Something threw, and `instead` is what comes of it. What went wrong is said without its text: a
   *  host's error may name the purchase. */
  private fault<T>(what: string, err: unknown, instead: T): T {
    console.error('till', err);
    faultReport.report('till', `${what} ${err instanceof Error ? err.name : typeof err}`);
    return instead;
  }

  private get book(): DoneBook {
    return new DoneBook(this.d.save().meta.pay.done, (key) => this.products.has(key));
  }

  /** The host's window, and how it ended for the telemetry. */
  private async window(product: Product): Promise<Purchase | null> {
    const { id, cents } = product;
    this.d.track('checkout_start', { id, cents });
    let how = 'threw';
    try {
      const p = await this.d.payments!.buy(id);
      how = p ? 'paid' : 'none'; // closed, failed or still open: the platform does not say which
      return p;
    } finally {
      this.d.track('checkout_end', { id, cents, how });
    }
  }

  /** Before a window opens over purchases given and not known to be let go of: the next one could be
   *  taken for one of them. They are looked up and let go of; one that was not given yet is left to
   *  the window, which brings it instead of asking for money again. */
  private async tidy(): Promise<void> {
    const { list, whole } = await this.d.payments!.pending();
    this.gone(list, whole);
    for (const p of list) {
      const product = this.products.get(p.id);
      if (product && !product.owned && this.book.has(p)) await this.settle(p, product, true);
    }
  }

  /** Strikes out what the host's list, read whole, has no more. */
  private gone(list: readonly Purchase[], whole: boolean): void {
    if (whole && this.book.settle(list.filter((p) => !this.products.get(p.id)?.owned))) this.d.persist();
  }

  /** On a host that gives purchases no id of their own: whether the last purchase of `id` is off
   *  its list. Given and still listed, a second one could not be told from it, and would be paid
   *  for and not given; so it is let go of first, or nothing is sold. One another tab gave is that
   *  tab's to let go of, and nothing is sold either to a save about to give way to that tab's. */
  private async cleared(id: string): Promise<boolean> {
    const { payments, persist } = this.d;
    const mine = this.d.save().meta.pay.done.includes(id);
    if (!mine) {
      if (!(await this.stored()).has({ id })) return true;
      if (await this.d.claim()) return false;
    }
    const { list, whole } = await payments!.pending();
    if (!whole) return false; // not read is not empty: nothing is forgotten on it
    const left = list.find((p) => p.id === id && !p.token);
    if (!mine) return !left;
    if (left && !(await payments!.consume(left))) return false;
    const { pay } = this.d.save().meta;
    drop(pay.done, (k) => k === id);
    persist();
    return true;
  }

  /** Whether `p` was given by another tab, going by the save as the host holds it now, and not by
   *  this one. What is bought for good is never consumed, and needs no such care. */
  private async elsewhere(p: Purchase, product: Product): Promise<boolean> {
    return !product.owned && !this.book.has(p) && (await this.stored()).has(p);
  }

  /** The purchases given, as the stored save has them; none when it cannot be read. */
  private async stored(): Promise<DoneBook> {
    try {
      const text = await this.d.payments!.stored?.(SAVE_KEY);
      const save = text ? (JSON.parse(text) as { meta?: { pay?: { done?: unknown } } } | null) : null;
      const done = save?.meta?.pay?.done;
      return this.book.past(Array.isArray(done) ? done : []);
    } catch {
      return this.book.past([]);
    }
  }

  /** One purchase through to its end: given unless it was, then consumed. Null: it had been given.
   *  `late`: nobody is waiting for it at a button, and the player is told (pay.late). Not of what is
   *  bought for good, unless it was asked for on this page: listed for ever, it comes to every save
   *  that lost it, and is nothing new to the player (D601). */
  private async settle(p: Purchase, product: Product, late: boolean): Promise<Reward[] | null> {
    const { wallet, persist, payments } = this.d;
    // what is bought for good is known by the save having it, whatever the host names the purchase
    const given = product.owned ? product.owned() : this.book.has(p);
    const tell = late && (!product.owned || this.wanted.has(p.id));
    const got = given ? null : this.give(product, p, wallet, tell);
    if (got) this.wanted.delete(p.id);
    if (got && tell) this.d.bus.emit('late', { id: p.id, items: got });
    if (product.owned) return got;
    if (given && this.book.rename(p)) persist();
    if (!(await payments!.consume(p))) {
      this.stuck = true;
      this.restored = false;
    } else if (this.book.strike(p)) persist();
    return got;
  }

  private give(product: Product, p: Purchase, wallet: Wallet, tell: boolean): Reward[] {
    const { pay } = this.d.save().meta;
    const first = pay.n === 0;
    const got = wallet.grant(product.give(), 'purchase', (items) => {
      try {
        product.mark?.();
      } finally {
        // whatever becomes of the mark, the goods are given, and must not be given again
        pay.n++;
        pay.cents += product.cents;
        if (!product.owned) this.book.add(p);
        if (tell) {
          pay.late.push({ id: product.id, items: items.map((r) => ({ ...r })) });
          if (pay.late.length > LATE_MAX) pay.late.shift();
        }
      }
    });
    this.d.track('purchase', { id: product.id, cents: product.cents, first });
    this.d.bus.emit('purchase', { id: product.id, cents: product.cents, first });
    return got;
  }
}
