import type { PaymentsShape } from './bridge';

// A stand-in for the payments behind Playgama's Bridge in the tests, built after what Bridge 2.5.3
// does (docs/meta/pay.md): the host keeps what was paid for, `page()` is Bridge on one page with
// its own copy of that list, one promise is shared by every purchase window, and a consumption
// goes by the product's id. A test says how the next calls end.

type Row = { id: string; orderId?: string; externalId: string; status: string };

const never = () => new Promise<never>(() => {});

export class TestShop {
  /** Paid for and not consumed, as the host has it: it outlives every page. */
  readonly paid: Row[] = [];
  /** Everything asked of the host, in order. */
  readonly calls: string[] = [];
  /** How a purchase window ends: paid; closed; paid, but Bridge says it failed; not yet (answer()). */
  window: 'pay' | 'close' | 'lost' | 'open' = 'pay';
  list: 'ok' | 'fail' | 'hang' = 'ok';
  consumption: 'ok' | 'fail' | 'hang' = 'ok';
  catalog: unknown = null;
  /** Whether the host names a purchase (orderId). */
  orders = true;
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
    const row: Row = { id, externalId: `x${n}`, status: 'PAID', ...(this.orders ? { orderId: `o${n}` } : {}) };
    this.paid.push(row);
    return row;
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
          return { ...row };
        })();
        buying = run;
        const over = () => void (buying = null);
        run.then(over, over);
        return run;
      },
      getPurchases: () => {
        this.calls.push('list');
        return slowly(this.list, () => (known = [...this.paid]).map((p) => ({ ...p })));
      },
      consumePurchase: (id) => {
        this.calls.push(`consume ${id}`);
        const p = known.find((k) => k.id === id);
        if (!p) return Promise.reject(new Error('no such purchase'));
        return slowly(this.consumption, () => {
          known = known.filter((k) => k !== p);
          const at = this.paid.findIndex((k) => k.externalId === p.externalId);
          if (at >= 0) this.paid.splice(at, 1);
          return { id };
        });
      },
    };
  }
}
