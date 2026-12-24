import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DevPayments, LATE_MS } from './devPayments';
import { LaterPayments } from './laterPayments';
import type { Payments } from './payments';
import type { KeyValueStore } from './types';
import { WebPlatform } from './web';

/** One browser's storage, as every tab of the page sees it. */
const browser = (): KeyValueStore & { all: Map<string, string> } => {
  const all = new Map<string, string>();
  return { all, getItem: (k) => all.get(k) ?? null, setItem: (k, v) => void all.set(k, v) };
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the dev server\'s pretend shop', () => {
  it('has one list for every tab, and keeps it over a reload', async () => {
    const store = browser(), a = new DevPayments(store), b = new DevPayments(store);
    const p = (await a.buy('gems_1'))!;
    expect((await b.pending()).list).toEqual([p]);
    const q = (await b.buy('gems_1'))!;
    expect(q.token).not.toBe(p.token);
    expect(await b.consume(p)).toBe(true);
    expect(await a.consume(p)).toBe(false);
    expect((await new DevPayments(store).pending()).list).toEqual([q]);
  });

  it('says what is stored now, another tab\'s writing too', async () => {
    const store = browser(), a = new DevPayments(store);
    expect(await a.stored!('hexfront_save')).toBeNull();
    store.setItem('hexfront_save', 'theirs');
    expect(await a.stored!('hexfront_save')).toBe('theirs');
  });

  it('goes on with nothing where the browser keeps nothing, or something else is kept there', async () => {
    const a = new DevPayments(null), p = (await a.buy('gems_1'))!;
    expect((await a.pending()).list).toEqual([p]);
    const store = browser(), b = new DevPayments(store);
    await b.buy('gems_1');
    for (const k of store.all.keys()) store.all.set(k, '{"no":1}');
    expect((await b.pending()).list).toEqual([]);
  });

  it('late: the window answers nothing, and the purchase turns up by itself after a while', async () => {
    const store = browser(), a = new DevPayments(store, true), told = vi.fn();
    a.onLate(told);
    expect(await a.buy('gems_1')).toBeNull();
    expect((await a.pending()).list).toEqual([]);
    await vi.advanceTimersByTimeAsync(LATE_MS);
    expect(told).toHaveBeenCalledTimes(1);
    expect((await a.pending()).list.map((p) => p.id)).toEqual(['gems_1']);
    // whoever listens from now on is told at once
    const after = vi.fn();
    a.onLate(after);
    expect(after).toHaveBeenCalledTimes(1);
  });
});

describe('payments that come in later', () => {
  it('say all the shop behind them says: what is stored, and what came late', async () => {
    let tell = (): void => undefined, loads = 0;
    const shop = {
      supported: true, stored: async (k: string) => `${k}!`, onLate: (f: () => void) => void (tell = f),
    } as unknown as Payments;
    const pay: Payments = new LaterPayments(async () => (loads++, shop)), told = vi.fn();
    pay.onLate!(told); // before the code is there
    await vi.advanceTimersByTimeAsync(0);
    tell();
    expect(told).toHaveBeenCalledTimes(1);
    pay.onLate!(told); // and after
    await vi.advanceTimersByTimeAsync(0);
    tell();
    expect(told).toHaveBeenCalledTimes(2);
    expect([await pay.stored!('a'), loads]).toEqual(['a!', 1]);
  });

  it('do without either where the shop has neither', async () => {
    const pay: Payments = new LaterPayments(async () => ({ supported: true }) as unknown as Payments);
    pay.onLate!(() => undefined);
    expect(await pay.stored!('a')).toBeNull();
  });
});

describe('the address', () => {
  it('?pay=fake shares the browser\'s storage between two tabs, ?pay=late is late as well', async () => {
    const store = browser();
    vi.stubGlobal('window', { localStorage: store });
    const [a, b] = [1, 2].map(() => new WebPlatform('?pay=fake', 'localhost').payments!) as [Payments, Payments];
    const p = await a.buy('gems_1');
    expect((await b.pending()).list).toEqual([p]);
    store.setItem('hexfront_save', 'theirs');
    expect(await a.stored!('hexfront_save')).toBe('theirs');
    const late = new WebPlatform('?pay=late', 'localhost').payments!;
    expect(await late.buy('gems_2')).toBeNull();
    expect(new WebPlatform('?pay=late', 'example.com').payments).toBeUndefined();
  });
});
