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

import type { TrackData } from '../../../platform/types';
import type { CatalogItem, Payments, Purchase } from '../../../platform/payments';
import { sameToken } from '../../../platform/purchaseToken';
import { SAVE_KEY, type Save } from '../../save';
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

/** How many given purchases are remembered (as many as MetaState.pay.done holds). */
const DONE_MAX = 60;

export class Till {
  private readonly products = new Map<string, Product>();
  /** One thing at a time: a restore and a purchase of the same product must not mix. */
  private line: Promise<unknown> = Promise.resolve();
  /** The host's list was gone through this page, and nothing on it was left for later. */
  restored = false;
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

  /** Puts a product on sale; a system does it in start(). */
  sell(p: Product): void {
    this.products.set(p.id, p);
  }

  /** The host's prices by product id; a product missing there is not for sale and not shown. */
  async prices(): Promise<ReadonlyMap<string, string>> {
    if (!this.open) return new Map();
    this.asked ??= this.d.payments!.catalog([...this.products.keys()]);
    const items = await this.asked;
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
    return this.queue(async () => {
      const product = this.products.get(id);
      if (!product || !this.open || product.owned?.() || product.can?.() === false) return null;
      if (!(await this.cleared(id))) return null;
      this.wanted.add(id);
      const p = await this.d.payments!.buy(id);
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
    return this.queue(async () => {
      if (!this.open) return void (this.shut = true);
      if (this.shut) {
        this.shut = false;
        this.d.bus.emit('till', {});
      }
      const { list, whole } = await this.d.payments!.pending();
      let theirs = false;
      for (const p of list) {
        const product = this.products.get(p.id);
        // unknown here (a newer build's, a retired one): left listed, nothing is lost
        if (!product || product.owned?.()) continue;
        if (await this.elsewhere(p, product)) theirs = true;
        else await this.settle(p, product, true);
      }
      this.restored = whole && !theirs;
      if (theirs) await this.d.claim();
    }, undefined);
  }

  private queue<T>(job: () => Promise<T>, failed: T): Promise<T> {
    const run = this.line.then(job).catch((err: unknown) => {
      console.error('till', err);
      return failed;
    });
    this.line = run;
    return run;
  }

  /** On a host that gives purchases no id of their own: whether the last purchase of `id` is off
   *  its list. Given and still listed, a second one could not be told from it, and would be paid
   *  for and not given; so it is let go of first, or nothing is sold. One another tab gave is that
   *  tab's to let go of, and nothing is sold either to a save about to give way to that tab's. */
  private async cleared(id: string): Promise<boolean> {
    const { payments, persist } = this.d;
    const mine = this.d.save().meta.pay.done.includes(id);
    if (!mine) {
      if (!(await this.stored()).includes(id)) return true;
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
    return !product.owned && !this.among(this.d.save().meta.pay.done, p) && this.among(await this.stored(), p);
  }

  /** Whether `p` is one of the purchases given in `done`. The host may name it by one of its names
   *  there and by both here (purchaseToken.ts). */
  private among(done: readonly unknown[], p: Purchase): boolean {
    const key = p.token ?? p.id;
    return done.some((k) => typeof k === 'string' && sameToken(k, key));
  }

  /** The purchases given, as the stored save has them; none when it cannot be read. */
  private async stored(): Promise<readonly unknown[]> {
    try {
      const text = await this.d.payments!.stored?.(SAVE_KEY);
      const save = text ? (JSON.parse(text) as { meta?: { pay?: { done?: unknown } } } | null) : null;
      const done = save?.meta?.pay?.done;
      return Array.isArray(done) ? done : [];
    } catch {
      return [];
    }
  }

  /** One purchase through to its end: given unless it was, then consumed. Null: it had been given.
   *  `late`: nobody is waiting for it at a button, and the player is told (pay.late). Not of what is
   *  bought for good, unless it was asked for on this page: listed for ever, it comes to every save
   *  that lost it, and is nothing new to the player (D601). */
  private async settle(p: Purchase, product: Product, late: boolean): Promise<Reward[] | null> {
    const { wallet, persist, payments } = this.d;
    const key = p.token ?? p.id;
    // what is bought for good is known by the save having it, whatever the host names the purchase
    const given = product.owned ? product.owned() : this.among(this.d.save().meta.pay.done, p);
    const tell = late && (!product.owned || this.wanted.has(p.id));
    const got = given ? null : this.give(product, key, wallet, tell);
    if (got) this.wanted.delete(p.id);
    if (got && tell) this.d.bus.emit('late', { id: p.id, items: got });
    if (product.owned) return got;
    const gone = await payments!.consume(p);
    // without a token of its own the next purchase looks the same as this one: it is forgotten once
    // the host has let go of it. With one it is remembered, should the host list it once more
    const { pay } = this.d.save().meta;
    if (gone && !p.token && pay.done.includes(key)) {
      drop(pay.done, (k) => k === key);
      persist();
    }
    return got;
  }

  private give(product: Product, key: string, wallet: Wallet, tell: boolean): Reward[] {
    const { pay } = this.d.save().meta;
    const first = pay.n === 0;
    const got = wallet.grant(product.give(), 'purchase', (items) => {
      product.mark?.();
      pay.n++;
      pay.cents += product.cents;
      if (!product.owned) pay.done.push(key);
      if (pay.done.length > DONE_MAX) pay.done.shift();
      if (!tell) return;
      pay.late.push({ id: product.id, items: items.map((r) => ({ ...r })) });
      if (pay.late.length > LATE_MAX) pay.late.shift();
    });
    this.d.track('purchase', { id: product.id, cents: product.cents, first });
    this.d.bus.emit('purchase', { id: product.id, cents: product.cents, first });
    return got;
  }
}
