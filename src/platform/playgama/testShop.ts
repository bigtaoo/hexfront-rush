import type { PaymentsShape } from './bridge';

// A stand-in for the payments behind Playgama's Bridge in the tests, built after what Bridge 2.5.3
// does (docs/meta/pay.md): the host keeps what was paid for, `page()` is Bridge on one page with
// its own copy of that list, one promise is shared by every purchase window, and a consumption
// goes by the product's id. A test says how the next calls end.

type Row = { id: string; orderId?: string; externalId: string; status: string };

/** Which of a purchase's two names are said. */
type Named = 'all' | 'order' | 'external' | 'none';

const never = () => new Promise<never>(() => {});

export class TestShop {
  /** Paid for and not consumed, as the host has it: it outlives every page. */
  readonly paid: Row[] = [];
  /** Everything asked of the host, in order. */
  readonly calls: string[] = [];
  /** How a purchase window ends: paid; closed; paid, but Bridge says it failed; not yet (answer()). */
  window: 'pay' | 'close' | 'lost' | 'open' = 'pay';
  /** `old`: answers at wake(), with what was paid for when it was asked. */
  list: 'ok' | 'fail' | 'hang' | 'old' = 'ok';
  /** `lost`: the host has let go of the purchase, but Bridge says it failed; `mute`: it has, and
   *  nothing is said of it until wake(). */
  consumption: 'ok' | 'fail' | 'hang' | 'lost' | 'mute' = 'ok';
  catalog: unknown = null;
  /** Whether the host names a purchase (orderId, externalId); `same`: as Playgama's QA tool, one order
   *  number for all of them. */
  orders: boolean | 'same' = true;
  /** What the list says of a purchase's names: all, one of them alone, or neither (the QA tool). */
  lists: Named = 'all';
  /** What a purchase window's answer says of them. */
  receipt: Named = 'all';
  supported = true;
  private n = 0;
  private readonly waiting: ((paid: boolean) => void)[] = [];
  private readonly slow: (() => void)[] = [];

  /** The player pays in the open window, or closes it. */
  answer(paid: boolean): void {
    this.waiting.shift()?.(paid);
  }

  /** What hung so far answers after all. */
  wake(): void {
    for (const f of this.slow.splice(0)) f();
  }

  pay(id: string): Row {
    const n = ++this.n;
    const row: Row = { id, externalId: `x${n}`, status: 'PAID', ...(this.orders ? { orderId: this.orders === 'same' ? 'o' : `o${n}` } : {}) };
    this.paid.push(row);
    return row;
  }

  /** A purchase as the host tells of it: without `orders` it has no name at all. */
  private said(row: Row, how: Named): Partial<Row> {
    const { externalId, orderId, ...rest } = row;
    if (!this.orders || how === 'none') return rest;
    return { ...rest, ...(how === 'external' ? {} : { orderId }), ...(how === 'order' ? {} : { externalId }) };
  }

  page(): PaymentsShape {
    let known: Row[] = [];
    let buying: Promise<unknown> | null = null;
    const slowly = <T>(how: 'ok' | 'fail' | 'hang', go: () => T): Promise<T> => {
      if (how === 'ok') return Promise.resolve().then(go);
      if (how === 'fail') return Promise.reject(new Error('down'));
      return new Promise((resolve) => this.slow.push(() => resolve(go())));
    };
    return {
      isSupported: this.supported,
      getCatalog: () => (this.catalog === 'hang' ? never() : Promise.resolve(this.catalog)),
      purchase: (id) => {
        this.calls.push(`purchase ${id}`);
        if (buying) return buying;
        if (known.some((p) => p.id === id)) return Promise.reject(new Error('already active'));
        const how = this.window;
        const run = (async () => {
          const paid = how === 'open' ? await new Promise<boolean>((r) => this.waiting.push(r)) : how !== 'close';
          if (!paid) throw new Error('closed');
          const row = this.pay(id);
          if (how === 'lost') throw new Error('connection lost');
          known.push(row);
          return this.said(row, this.receipt);
        })();
        buying = run;
        const over = () => void (buying = null);
        run.then(over, over);
        return run;
      },
      getPurchases: () => {
        this.calls.push('list');
        const now = [...this.paid], old = this.list === 'old';
        return slowly(this.list === 'old' ? 'hang' : this.list, () => (known = old ? now : [...this.paid]).map((p) => this.said(p, this.lists)));
      },
      consumePurchase: (id) => {
        this.calls.push(`consume ${id}`);
        const p = known.find((k) => k.id === id);
        if (!p) return Promise.reject(new Error('no such purchase'));
        const how = this.consumption;
        const consume = () => {
          const at = this.paid.findIndex((k) => k.externalId === p.externalId);
          if (at >= 0) this.paid.splice(at, 1);
        };
        if (how === 'lost' || how === 'mute') {
          consume();
          return how === 'lost' ? Promise.reject(new Error('connection lost')) : new Promise((resolve) => this.slow.push(() => resolve({ id })));
        }
        return slowly(how, () => {
          known = known.filter((k) => k !== p);
          consume();
          return { id };
        });
      },
    };
  }
}
