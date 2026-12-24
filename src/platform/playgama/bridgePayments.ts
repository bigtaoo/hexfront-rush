// Bridge's payments (https://wiki.playgama.com/playgama/bridge-sdk, api/payments) as the game's
// Payments. The game's till gives the goods and saves, then has the purchase consumed; what is
// kept here is that nothing the host does with that chain loses a purchase or gives one twice:
//
//  - A purchase window may stay open for as long as the player likes. Past WINDOW_MS the till is
//    told that nothing was bought, but the window is not forgotten: what it answers later is kept,
//    listed by pending(), and announced (onLate).
//  - A window that failed may still have been paid in (the answer got lost), and Bridge refuses to
//    sell a product again while a purchase of it is open. So after a failure the host's list is
//    read, and a purchase of that product nobody has given yet is what buy() answers.
//  - A purchase leaves the host's list only after the save with its goods is confirmed: the save
//    goes out in batches (bridgeStore.ts), and consumed first it would be gone with the page.
//  - Bridge consumes by the product's id, the first such purchase on its list, not by the
//    purchase's own: another one standing there is never consumed in its place.
//
// The purchase's own id is made of `orderId` and `externalId`, as many as are given (purchaseToken.ts):
// Bridge 2.5.3 consumes by the two on Playgama, and its QA tool gives every purchase the same
// `orderId`. The documentation names neither (docs/meta/pay.md). Where the window says one of them and
// the list the other, the two are put together (adopt): given by the one name it would be given again
// by the other (D639).

import { PRODUCTS, PRODUCT_IDS, type ProductId, type ProductKind } from '../../app/meta/core/products';
import type { CatalogItem, Payments, Purchase, Unconsumed } from '../payments';
import { differ, fullToken, joinTokens, purchaseToken, sameToken, surelySame } from '../purchaseToken';
import type { PaymentsShape, Wait } from './bridge';

/** How long the catalog, the list, a consumption and the save are waited for. */
export const ANSWER_MS = 5000;
/** How long the till waits for an open purchase window (as long as for an ad: AD_PLAY_MS). */
export const WINDOW_MS = 300_000;

export interface BridgePaymentsDeps {
  /** Bridge's payments; undefined without them. */
  api: () => PaymentsShape | undefined;
  wait: Wait;
  /** Sends the save now; true once the host has it (bridgeStore.ts confirm). */
  saved: () => Promise<boolean>;
  /** The save as the host holds it now (bridgeStore.ts fresh). */
  stored: (key: string) => Promise<string | null>;
  /** The host's purchase window opens (true) and is over (false): pause and mute. */
  window: (open: boolean) => void;
}

/** How a call to the host ended; null: no answer in time. */
type Answer = { ok: boolean; value: unknown } | null;

/** A purchase window the host has not closed yet, or just did. */
interface Opened {
  id: string;
  /** Settles with it, never rejects. */
  end: Promise<void>;
  /** The till waits for it. */
  waiting: boolean;
  done: boolean;
  got: Purchase | null;
  /** How many were let go of when it opened. */
  before: number;
}

const keyOf = (p: Purchase): string => p.token ?? p.id;
/** One and the same purchase, as far as the host says: one side may lack the purchase's own id. */
const same = (a: Purchase, b: Purchase): boolean => a.id === b.id && (!a.token || !b.token || sameToken(a.token, b.token));
/** Nothing said keeps them from being one and the same. */
const maybeSame = (a: Purchase, b: Purchase): boolean => a.id === b.id && (!a.token || !b.token || !differ(a.token, b.token));
const kindOf = (id: string): ProductKind | undefined => ((PRODUCT_IDS as readonly string[]).includes(id) ? PRODUCTS[id as ProductId] : undefined);

/** One of Bridge's purchases; `asked` is the product when it names none. */
function toPurchase(raw: unknown, asked?: string): Purchase | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { id, orderId, externalId } = raw as { id?: unknown; orderId?: unknown; externalId?: unknown };
  const product = typeof id === 'string' && (kindOf(id) || !asked) ? id : asked;
  if (!product) return null;
  const token = purchaseToken(orderId, externalId);
  return token ? { id: product, token } : { id: product };
}

export class BridgePayments implements Payments {
  private opened: Opened | null = null;
  /** The host's list as it was read last, in its order, and what was bought since. */
  private listed: Purchase[] = [];
  /** Bought, and answered after the call it belonged to had ended. */
  private late: Purchase[] = [];
  /** What a window answered after the wait: known to be paid for, however old the list is. */
  private readonly answered = new WeakSet<Purchase>();
  /** Given by the till (it asked for the consumption), and not let go of by the host. */
  private given: Purchase[] = [];
  /** Let go of by the host on this page, in order. */
  private readonly spent: Purchase[] = [];
  /** Given, and the host has not confirmed its consumption, by product. */
  private readonly stuck = new Map<string, Purchase>();
  /** A consumption is on its way: Bridge mixes up the answers of two (one promise slot). */
  private consuming = false;
  /** The list's reads and the consumptions go one after the other. */
  private line: Promise<unknown> = Promise.resolve();
  /** The till has asked for the list: before that nothing is read of our own accord. */
  private asked = false;
  private announced: Purchase[] = [];
  private news = false;
  private listener: (() => void) | null = null;

  constructor(private readonly d: BridgePaymentsDeps) {}

  get supported(): boolean {
    return this.d.api()?.isSupported === true;
  }

  async catalog(ids: readonly string[]): Promise<CatalogItem[]> {
    const got = await this.ask((api) => api.getCatalog!());
    if (!got?.ok || !Array.isArray(got.value)) return [];
    const items: CatalogItem[] = [];
    for (const raw of got.value as Record<string, unknown>[]) {
      const { id, price } = raw ?? {};
      if (typeof id !== 'string' || !ids.includes(id) || items.some((i) => i.id === id)) continue;
      // a product the console does not price comes as "undefined Gam": not for sale
      if (typeof price === 'string' && /\d/.test(price)) items.push({ id, price });
    }
    return items;
  }

  async buy(id: string): Promise<Purchase | null> {
    if (!this.supported || !kindOf(id)) return null;
    const paid = this.ungiven(id);
    if (paid) {
      if (this.answered.has(paid)) return paid;
      // from a list that may be old by now: another tab may have given it and let go of it
      if (!(await this.next(() => this.read()))) return null;
      const still = this.ungiven(id);
      if (still) return still;
    }
    if (this.opened && (this.opened.id !== id || this.opened.waiting)) return null;
    if (!this.opened) {
      const left = this.stuck.get(id);
      if (left && !(await this.consume(left))) return null;
      // another call may have come in between
      if (this.opened) return null;
    }
    const w = this.opened ?? this.open(id);
    w.waiting = true;
    this.window(true);
    await Promise.race([w.end, this.d.wait(WINDOW_MS)]);
    w.waiting = false;
    this.window(false);
    if (!w.done) return null; // still open: what it answers goes to `late`
    if (w.got?.token && fullToken(w.got.token)) return w.got;
    // no answer to give away yet: the list may say more (a purchase whose answer got lost, or the
    // rest of its name, by which the till would know it again on the next start)
    await this.next(() => this.read());
    return (w.got?.token ? this.adopt(w.got) : this.ungiven(id)) ?? w.got;
  }

  /** A list that could not be read is said to be so: what was heard of otherwise is still there to
   *  be given, but a purchase missing in it may well be open. */
  async pending(): Promise<Unconsumed> {
    this.asked = true;
    if (!this.supported) return { list: [], whole: true };
    const whole = await this.next(() => this.read());
    return { list: this.unconsumed(), whole };
  }

  stored(key: string): Promise<string | null> {
    return this.d.stored(key);
  }

  async consume(p: Purchase): Promise<boolean> {
    // bought for good, or not known to this build: it stays on the host's list
    if (kindOf(p.id) !== 'many') return false;
    if (!this.given.some((g) => keyOf(g) === keyOf(p) && g.id === p.id)) this.given.push(p);
    this.stuck.set(p.id, p);
    const saved = await Promise.race([this.d.saved().catch(() => false), this.d.wait(ANSWER_MS)]);
    if (saved !== true) return false;
    return this.next(() => this.release(p));
  }

  onLate(listener: () => void): void {
    this.listener = listener;
    if (this.news) this.tell();
  }

  /** The line is back: whatever was paid for meanwhile is announced (Bridge asks for the list to
   *  be read after a reconnect as well). */
  async recheck(): Promise<void> {
    if (!this.asked || !this.supported) return;
    await this.next(() => this.read());
    this.announce();
  }

  /** Opens the host's window for `id`; whatever it answers is written down before anyone hears. */
  private open(id: string): Opened {
    const w: Opened = { id, end: Promise.resolve(), waiting: true, done: false, got: null, before: this.spent.length };
    this.opened = w;
    w.end = this.call((api) => api.purchase!(id)).then((got) => {
      w.done = true;
      this.opened = null;
      const p = got.ok ? toPurchase(got.value, id) : null;
      if (!p) return;
      // the host sells no second while one is open, so what the list brought meanwhile is this one,
      // unless their names say otherwise
      if ([...this.stuck.values(), ...this.spent.slice(w.before)].some((q) => maybeSame(q, p))) return;
      // a new one, whatever was given under this product's id before
      if (!p.token) {
        this.given = this.given.filter((q) => q.token || q.id !== p.id);
        this.announced = this.announced.filter((q) => q.token || q.id !== p.id);
      }
      this.listed.push(p);
      if (p.id === id) w.got = p;
      if (w.waiting && w.got) return;
      this.answered.add(p);
      this.late.push(p);
      this.announce();
    });
    return w;
  }

  /** Reads the host's list, a refused read once more; what an answer past the wait brings is kept
   *  and announced, except what was let go of since it was asked for. */
  private async read(): Promise<boolean> {
    const before = this.spent.length;
    for (let tries = 0; tries < 2; tries++) {
      const got = await this.ask(
        (api) => api.getPurchases!(),
        (late) => {
          if (!late.ok || !Array.isArray(late.value)) return;
          for (const p of this.toList(late.value)) {
            if (this.isGiven(p) || [...this.spent.slice(before), ...this.late].some((q) => same(p, q))) continue;
            this.late.push(p);
          }
          this.announce();
        },
      );
      if (!got) return false;
      if (!got.ok || !Array.isArray(got.value)) continue;
      this.listed = this.toList(got.value);
      for (const p of [...this.stuck.values(), ...this.late]) this.adopt(p);
      this.late = this.late.filter((p) => !this.listed.some((q) => same(p, q)));
      return true;
    }
    return false;
  }

  /** `p` as the list has it, by all the names the two say; null when the list has none that is it.
   *  One that shares no name with `p` is taken for it only where no other of the product could be. */
  private adopt(p: Purchase): Purchase | null {
    if (!p.token) return null;
    const mine = this.listed.filter((q) => q.id === p.id && q.token && (this.stuck.get(p.id) === p || !this.isGiven(q)));
    let hit = mine.find((q) => sameToken(q.token!, p.token!));
    if (!hit) {
      const like = mine.filter((q) => maybeSame(q, p));
      if (like.length !== 1) return null;
      hit = like[0]!;
    }
    const full = { id: p.id, token: joinTokens(p.token, hit.token!) };
    this.listed[this.listed.indexOf(hit)] = full;
    return full;
  }

  private toList(raw: readonly unknown[]): Purchase[] {
    return raw.map((r) => toPurchase(r)).filter((p) => p !== null);
  }

  /** Has the host let go of `p`: true once it has, or no longer lists it. */
  private async release(p: Purchase): Promise<boolean> {
    for (let tries = 0; tries < 2; tries++) {
      if (this.consuming) {
        // no second one beside it. But its answer may never come, and the list say that it went through
        if (!(await this.read()) || this.listed.some((q) => q.id === p.id)) return false;
        return this.gone(p);
      }
      const first = this.listed.find((q) => q.id === p.id);
      if (tries > 0 || !first || !same(first, p)) {
        if (!(await this.read())) return false;
        const now = this.listed.find((q) => q.id === p.id);
        if (!now) return this.gone(p);
        if (!same(now, p)) return false;
      }
      this.consuming = true;
      const answer = this.call((api) => api.consumePurchase!(p.id)).then((got) => {
        this.consuming = false;
        if (got.ok) this.gone(p);
        return got.ok;
      });
      const ok = await Promise.race([answer, this.d.wait(ANSWER_MS)]);
      if (ok === true) return true;
      if (ok === undefined) return false; // no answer: it may still go through
    }
    return false;
  }

  private gone(p: Purchase): true {
    // a late answer about a purchase something newer has taken the place of changes nothing
    if (this.stuck.get(p.id) !== p) return true;
    this.stuck.delete(p.id);
    // from here on another one of its order number is a new one
    this.given = this.given.filter((q) => !same(q, p));
    this.announced = this.announced.filter((q) => !same(q, p));
    this.spent.push(p);
    const at = this.listed.findIndex((q) => same(q, p));
    if (at >= 0) this.listed.splice(at, 1);
    this.late = this.late.filter((q) => !same(q, p));
    // two of one product and one name were taken for one: the other is still to be given
    if (p.token && this.listed.some((q) => same(q, p))) {
      this.news = true;
      this.tell();
    }
    return true;
  }

  /** Paid for and on the host's list or on its way to it, each purchase once. One the till has
   *  given goes by the name it was given under, unless the host has since said more of it. */
  private unconsumed(): Purchase[] {
    const out: Purchase[] = [];
    for (const p of [...this.listed, ...this.late]) {
      const at = out.findIndex((q) => same(p, q));
      if (at < 0) out.push(p);
      else if ((p.token?.length ?? 0) > (out[at]!.token?.length ?? 0)) out[at] = p; // named in full
    }
    return out.map((p) => {
      const given = this.stuck.get(p.id);
      return given && same(given, p) && (p.token?.length ?? 0) <= (given.token?.length ?? 0) ? given : p;
    });
  }

  /** Whether the till has given `p`: it is not let go of yet, or the host lists it all the same. */
  private isGiven(p: Purchase): boolean {
    return this.given.some((q) => same(q, p)) || this.spent.some((q) => q.token && p.token && surelySame(q.token, p.token));
  }

  private ungiven(id: string): Purchase | null {
    return this.unconsumed().find((p) => p.id === id && !this.isGiven(p)) ?? null;
  }

  /** Tells the game of purchases it has not been told of, each once. */
  private announce(): void {
    for (const p of this.unconsumed()) {
      if (this.isGiven(p) || this.announced.some((q) => same(q, p))) continue;
      this.announced.push(p);
      this.news = true;
    }
    if (this.news) this.tell();
  }

  private tell(): void {
    if (!this.listener) return;
    this.news = false;
    try {
      this.listener();
    } catch {
      /* the game's problem, never Bridge's */
    }
  }

  private window(open: boolean): void {
    try {
      this.d.window(open);
    } catch {
      /* the game's problem, never Bridge's */
    }
  }

  private next<T>(job: () => Promise<T>): Promise<T> {
    const run = this.line.then(job);
    this.line = run.catch(() => undefined);
    return run;
  }

  /** One call to the host; a throw, a rejection and a missing function all come back as not ok. */
  private async call(run: (api: PaymentsShape) => unknown): Promise<{ ok: boolean; value: unknown }> {
    try {
      const api = this.d.api();
      return api ? { ok: true, value: await run(api) } : { ok: false, value: undefined };
    } catch (err) {
      return { ok: false, value: err };
    }
  }

  /** The same, waited for ANSWER_MS; `late` gets an answer that came after that. */
  private async ask(run: (api: PaymentsShape) => unknown, late?: (got: { ok: boolean; value: unknown }) => void): Promise<Answer> {
    const answer = this.call(run);
    const got = await Promise.race([answer, this.d.wait(ANSWER_MS).then(() => null)]);
    if (!got && late) void answer.then(late);
    return got;
  }
}
