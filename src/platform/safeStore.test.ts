import { describe, expect, it, vi } from 'vitest';
import { LaterPayments } from './laterPayments';
import type { Payments } from './payments';
import { SafeStore, type KeyValueStore } from './types';

/** A browser's storage: what is on the disk, every write in order, and a switch that refuses them. */
function disk() {
  const on = new Map<string, string>(), writes: [string, string][] = [];
  const d = {
    on, writes, full: false,
    getItem: (k: string) => on.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (d.full) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
      writes.push([k, v]);
      on.set(k, v);
    },
  };
  return d satisfies KeyValueStore;
}

/** A batching store whose microtask is run by hand. */
function batching() {
  const d = disk(), ticks: (() => void)[] = [], page = { hidden: false };
  const store = new SafeStore(d, { later: (fn) => void ticks.push(fn), hidden: () => page.hidden });
  return { d, page, store, ticks, tick: () => ticks.splice(0).forEach((f) => f()) };
}

describe('a write that fails (D633)', () => {
  it('is said, with the key and the reason, and the next write tries again', () => {
    const d = disk(), store = new SafeStore(d), said = vi.fn();
    store.onFail(said);
    d.full = true;
    store.setItem('k', 'a');
    expect(said).toHaveBeenCalledWith('k: QuotaExceededError');
    d.full = false;
    store.setItem('k', 'b');
    expect([d.on.get('k'), said.mock.calls.length]).toEqual(['b', 1]);
  });

  it('is said late to a listener that came late, and one that throws harms nothing', () => {
    const d = disk(), store = new SafeStore(d), said = vi.fn(() => {
      throw new Error('listener');
    });
    d.full = true;
    store.setItem('k', 'a');
    store.onFail(said);
    expect(said).toHaveBeenCalledTimes(1);
    expect(() => store.setItem('k', 'b')).not.toThrow();
    expect(said).toHaveBeenCalledTimes(2);
  });

  it('is said where there is no storage at all: nothing outlives the page there either', () => {
    const store = new SafeStore(null), said = vi.fn();
    store.onFail(said);
    store.setItem('k', 'a');
    expect(said).toHaveBeenCalledWith('k: no storage');
    expect(store.getItem('k')).toBe('a');
  });

  it('leaves the session its own newest value, not the old one on the disk', () => {
    const d = disk(), store = new SafeStore(d);
    store.setItem('k', 'old');
    d.full = true;
    store.setItem('k', 'new');
    expect(store.getItem('k')).toBe('new');
    // what another tab got written since outweighs it, and is not written over by the retry
    d.on.set('k', 'theirs');
    d.full = false;
    expect(store.getItem('k')).toBe('theirs');
    store.flush();
    expect(d.on.get('k')).toBe('theirs');
  });

  it('is tried again as the page goes', () => {
    const d = disk(), store = new SafeStore(d);
    d.full = true;
    store.setItem('k', 'a');
    d.full = false;
    store.flush();
    expect(d.on.get('k')).toBe('a');
  });
});

describe('writes of one task go as one (D636)', () => {
  it('writes the last of them once, and reads it back meanwhile', () => {
    const { d, store, ticks, tick } = batching();
    for (const v of ['1', '2', '3']) store.setItem('k', v);
    expect([d.writes, store.getItem('k'), ticks.length]).toEqual([[], '3', 1]);
    tick();
    expect(d.writes).toEqual([['k', '3']]);
    store.setItem('k', '4');
    tick();
    expect(d.writes).toEqual([['k', '3'], ['k', '4']]);
  });

  it('writes at once while the page is hidden, and what was waiting with it', () => {
    const { d, page, store, tick } = batching();
    store.setItem('a', '1');
    page.hidden = true;
    store.setItem('b', '2');
    expect(d.writes).toEqual([['a', '1'], ['b', '2']]);
    tick();
    expect(d.writes).toHaveLength(2);
  });

  it('writes what waits when the page is hidden or closed (flush), once', () => {
    const { d, store, tick } = batching();
    store.setItem('k', '1');
    store.flush();
    expect(d.writes).toEqual([['k', '1']]);
    store.flush();
    tick();
    expect(d.writes).toHaveLength(1);
  });

  it('says a write that fails in the batch, and keeps it for the next', () => {
    const { d, store, tick } = batching(), said = vi.fn();
    store.onFail(said);
    d.full = true;
    store.setItem('k', '1');
    tick();
    expect([said.mock.calls, store.getItem('k')]).toEqual([[['k: QuotaExceededError']], '1']);
    d.full = false;
    store.setItem('k', '2');
    tick();
    expect(d.on.get('k')).toBe('2');
  });

  it('is on the disk before the next task, whether or not the one that wrote it went through', async () => {
    const d = disk(), store = SafeStore.batched(d);
    let seen: string | null = null;
    await new Promise<void>((done) => {
      // the next task: a reload's teardown (faultGuard.ts), a tab closed, a click
      setTimeout(() => {
        seen = d.getItem('k');
        done();
      }, 0);
      void Promise.resolve().then(() => {
        store.setItem('k', 'paid');
        throw new Error('the task died after its write');
      }).catch(() => {});
    });
    expect(seen).toBe('paid');
  });

  it('is on the disk before the shop hears that a purchase is used up', async () => {
    const d = disk(), store = SafeStore.batched(d);
    const seen: (string | null)[] = [];
    const shop = { consume: () => (seen.push(d.getItem('k')), Promise.resolve(true)) } as unknown as Payments;
    const pay = new LaterPayments(async () => shop);
    await pay.consume({} as Parameters<Payments['consume']>[0]); // its code is in from here on
    store.setItem('k', 'goods');
    void pay.consume({} as Parameters<Payments['consume']>[0]); // till.ts settle: in the same task as the write
    await vi.waitFor(() => expect(seen).toEqual([null, 'goods']));
  });

  it('writes at once unless it was asked to batch: the host\'s own store counts on it (storeRetry.test.ts)', () => {
    const d = disk();
    new SafeStore(d).setItem('k', '1');
    expect(d.writes).toEqual([['k', '1']]);
  });
});
