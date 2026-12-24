import { describe, expect, it } from 'vitest';
// the build's own config, plain JavaScript without types of its own
// @ts-expect-error no declaration file
import { BRIDGE_CONFIG } from '../../../vite.playgama.config.js';
import { PRODUCT_IDS } from '../../app/meta/core/products';
import { grownSave, metaRig } from '../../test/metaRig';
import { ANSWER_MS, BridgePayments, WINDOW_MS } from './bridgePayments';
import { HandClock } from './testClock';
import { TestShop } from './testShop';

/** One player: the host's shop and the save as the host has it, over as many pages as it takes. */
class Player {
  readonly shop = new TestShop();
  readonly clock = new HandClock();
  /** The save the host holds; only a confirmed write reaches it. */
  stored = JSON.stringify(grownSave());
  /** How the host takes a write. */
  writes: 'ok' | 'fail' | 'hang' = 'ok';

  page(settled: () => boolean = () => true) {
    const windows: boolean[] = [];
    const api = this.shop.page();
    const pay = new BridgePayments({
      api: () => api,
      wait: this.clock.wait,
      saved: async () => {
        if (this.writes === 'hang') return new Promise<never>(() => {});
        if (this.writes === 'fail') return false;
        this.stored = r.disk;
        this.shop.calls.push('save');
        return true;
      },
      window: (open) => void windows.push(open),
      stored: async () => this.stored,
    });
    const r = metaRig({ payments: pay, settled, save: JSON.parse(this.stored) });
    const { till } = r.hub;
    till.sell({ id: 'gems_1', cents: 99, give: () => [{ k: 'gems', n: 100 }] });
    till.sell({ id: 'gems_2', cents: 299, give: () => [{ k: 'gems', n: 1000 }] });
    till.sell({ id: 'no_ads', cents: 299, give: () => [], mark: () => (r.save.meta.pay.noAds = true), owned: () => r.save.meta.pay.noAds });
    // as metaHub.ts is asked to wire it (docs/meta/pay.md)
    pay.onLate(() => void till.restore());
    return { pay, till, windows, get gems() { return r.save.meta.gems; }, get noAds() { return r.save.meta.pay.noAds; } };
  }

  /** What `job` comes to once the clock went on by `ms`. */
  async after<T>(job: Promise<T>, ms = 0): Promise<T> {
    await this.clock.pass(ms);
    return Promise.race([job, Promise.reject(new Error('still waiting'))]);
  }
}

describe('Bridge payments behind the till', () => {
  it('sells: window, goods, save, and only then the consumption', async () => {
    const p = new Player(), a = p.page();
    expect(await p.after(a.till.buy('gems_1'))).toEqual([{ k: 'gems', n: 100 }]);
    expect(p.shop.calls).toEqual(['purchase gems_1', 'save', 'consume gems_1']);
    expect(JSON.parse(p.stored).meta).toMatchObject({ gems: 100, pay: { done: ['o1|x1'] } });
    expect(a.windows).toEqual([true, false]);
    expect(p.shop.paid).toEqual([]);
    expect(await p.after(a.till.buy('gems_1'))).toEqual([{ k: 'gems', n: 100 }]);
    expect(a.gems).toBe(200);
  });

  it('a closed window sells nothing, and the next one opens', async () => {
    const p = new Player(), a = p.page();
    p.shop.window = 'close';
    expect(await p.after(a.till.buy('gems_1'))).toBeNull();
    expect([a.gems, a.windows]).toEqual([0, [true, false]]);
    p.shop.window = 'pay';
    expect(await p.after(a.till.buy('gems_1'))).not.toBeNull();
  });

  it('paid, but the answer said it failed: given from the host\'s list', async () => {
    const p = new Player(), a = p.page();
    p.shop.window = 'lost';
    expect(await p.after(a.till.buy('gems_1'))).toEqual([{ k: 'gems', n: 100 }]);
    expect([a.gems, p.shop.paid.length]).toEqual([100, 0]);
  });

  it('a window that stays open past the wait: the game goes on, and what is paid then is given', async () => {
    const p = new Player(), a = p.page();
    p.shop.window = 'open';
    const buy = a.till.buy('gems_1');
    await p.clock.pass(WINDOW_MS - 1);
    expect(a.windows).toEqual([true]);
    expect(await p.after(buy, 1)).toBeNull();
    expect(a.windows).toEqual([true, false]);
    // no other window over the one still open
    expect(await p.after(a.till.buy('gems_2'))).toBeNull();
    expect(p.shop.calls).toEqual(['purchase gems_1']);
    p.shop.answer(true);
    await p.clock.pass();
    expect([a.gems, p.shop.paid.length]).toEqual([100, 0]);
    p.shop.window = 'pay';
    expect(await p.after(a.till.buy('gems_2'))).toEqual([{ k: 'gems', n: 1000 }]);
    expect(a.gems).toBe(1100);
  });

  it('asked for again while its window is still open: waits on that one, pays once', async () => {
    const p = new Player(), a = p.page();
    p.shop.window = 'open';
    await p.after(a.till.buy('gems_1'), 0).catch(() => undefined);
    await p.clock.pass(WINDOW_MS);
    const again = a.till.buy('gems_1');
    await p.clock.pass();
    p.shop.answer(true);
    expect(await p.after(again)).toEqual([{ k: 'gems', n: 100 }]);
    expect([a.gems, p.shop.calls.filter((c) => c === 'purchase gems_1').length]).toEqual([100, 1]);
  });

  it('the window answers in the very moment the wait ends: not lost', async () => {
    const p = new Player(), a = p.page();
    p.shop.window = 'open';
    const buy = a.till.buy('gems_1');
    await p.clock.pass();
    const over = p.clock.pass(WINDOW_MS);
    p.shop.answer(true);
    await over;
    await p.clock.pass();
    await buy;
    expect([a.gems, p.shop.paid.length]).toEqual([100, 0]);
  });

  it('paid and the page closed before the goods: given on the next start, once', async () => {
    const p = new Player();
    p.shop.pay('gems_1');
    const a = p.page();
    await p.after(a.till.restore());
    await p.after(a.till.restore());
    expect([a.gems, p.shop.paid.length]).toEqual([100, 0]);
    const b = p.page();
    await p.after(b.till.restore());
    expect(b.gems).toBe(100);
  });

  it('given and the page closed before the save got through: not consumed, given on the next start', async () => {
    const p = new Player(), a = p.page();
    p.writes = 'hang';
    await p.after(a.till.buy('gems_1'), 0).catch(() => undefined);
    await p.clock.pass(ANSWER_MS);
    expect(p.shop.calls).toEqual(['purchase gems_1']);
    p.writes = 'ok';
    const b = p.page();
    expect(b.gems).toBe(0);
    await p.after(b.till.restore());
    expect([b.gems, p.shop.paid.length]).toEqual([100, 0]);
  });

  it('a save the host refuses is not consumed on, and sells no second of the same', async () => {
    const p = new Player(), a = p.page();
    p.writes = 'fail';
    await p.after(a.till.buy('gems_1'));
    expect([p.shop.paid.length, p.shop.calls]).toEqual([1, ['purchase gems_1']]);
    expect(await p.after(a.till.buy('gems_1'))).toBeNull();
    p.writes = 'ok';
    expect(await p.after(a.till.buy('gems_1'))).not.toBeNull();
    expect([a.gems, p.shop.paid.length]).toEqual([200, 0]);
  });

  it('the same purchase answered and listed twice is given once', async () => {
    const p = new Player(), a = p.page();
    p.shop.consumption = 'fail';
    await p.after(a.till.buy('gems_1'));
    p.shop.paid.push({ ...p.shop.paid[0]! });
    await p.after(a.till.restore());
    await p.after(a.till.restore());
    expect(a.gems).toBe(100);
  });

  it('a consumption that failed is tried again, at once and on the next start, and gives nothing more', async () => {
    const p = new Player(), a = p.page();
    p.shop.consumption = 'fail';
    await p.after(a.till.buy('gems_1'));
    expect(p.shop.calls.filter((c) => c === 'consume gems_1')).toHaveLength(2);
    expect([a.gems, p.shop.paid.length]).toEqual([100, 1]);
    p.shop.consumption = 'ok';
    const b = p.page();
    await p.after(b.till.restore());
    expect([b.gems, p.shop.paid.length]).toEqual([100, 0]);
  });

  it('a consumption without an answer holds back every other until it has one', async () => {
    const p = new Player(), a = p.page();
    p.shop.consumption = 'hang';
    const buy = a.till.buy('gems_1');
    await p.clock.pass();
    expect(await p.after(buy, ANSWER_MS)).toEqual([{ k: 'gems', n: 100 }]);
    p.shop.consumption = 'ok';
    expect(await p.after(a.till.buy('gems_2'))).toEqual([{ k: 'gems', n: 1000 }]);
    expect(p.shop.calls.filter((c) => c.startsWith('consume'))).toEqual(['consume gems_1']);
    p.shop.wake();
    await p.clock.pass();
    expect(p.shop.paid.map((r) => r.id)).toEqual(['gems_2']);
    const b = p.page();
    await p.after(b.till.restore());
    expect([b.gems, p.shop.paid.length]).toEqual([1100, 0]);
  });

  it('a thing bought for good is never consumed, and comes back to a save that lost it', async () => {
    const p = new Player(), a = p.page();
    await p.after(a.till.buy('no_ads'));
    await p.after(a.till.restore());
    expect(await a.pay.consume({ id: 'no_ads', token: 'o1' })).toBe(false);
    expect(a.noAds).toBe(true);
    // nothing of it reached the host's save: the next start has it from the host's list
    const b = p.page();
    expect(b.noAds).toBe(false);
    await p.after(b.till.restore());
    expect(b.noAds).toBe(true);
    expect(p.shop.calls.some((c) => c.startsWith('consume'))).toBe(false);
    expect(p.shop.paid).toHaveLength(1);
  });

  it('nothing is sold or given while the save is in doubt', async () => {
    const p = new Player();
    p.shop.pay('gems_2');
    let known = false;
    const a = p.page(() => known);
    expect(await p.after(a.till.buy('gems_1'))).toBeNull();
    await p.after(a.till.restore());
    expect((await p.after(a.till.prices())).size).toBe(0);
    expect(p.shop.calls).toEqual([]);
    known = true;
    await p.after(a.till.restore());
    expect(a.gems).toBe(1000);
  });

  it('a list that comes after the wait is still given, and one refused is read once more', async () => {
    const p = new Player(), a = p.page();
    p.shop.pay('gems_1');
    p.shop.list = 'hang';
    const restore = a.till.restore();
    await p.clock.pass();
    await p.after(restore, ANSWER_MS);
    expect(a.gems).toBe(0);
    p.shop.list = 'ok';
    p.shop.wake();
    await p.clock.pass();
    expect([a.gems, p.shop.paid.length]).toEqual([100, 0]);
    p.shop.list = 'fail';
    p.shop.calls.length = 0;
    expect(await p.after(a.pay.pending())).toEqual({ list: [], whole: false });
    expect(p.shop.calls).toEqual(['list', 'list']);
  });

  it('a list that could not be read is not taken for an empty one', async () => {
    const p = new Player();
    p.shop.pay('gems_1');
    p.shop.list = 'fail';
    const a = p.page();
    await p.after(a.till.restore());
    expect([a.gems, a.till.restored]).toEqual([0, false]);
    p.shop.list = 'ok';
    await p.after(a.till.restore());
    expect([a.gems, a.till.restored]).toEqual([100, true]);
  });

  it('a list that cannot be read does not hold back what a slow window answered', async () => {
    const p = new Player(), a = p.page();
    p.shop.window = 'open';
    const buy = a.till.buy('gems_1');
    await p.clock.pass(WINDOW_MS);
    expect(await buy).toBeNull();
    p.shop.list = 'fail';
    p.shop.answer(true);
    await p.clock.pass();
    expect([a.gems, p.shop.paid.length, a.till.restored]).toEqual([100, 0, false]);
  });

  it('two tabs at once: the second gets the first one\'s purchase from the list, and gives nothing', async () => {
    const p = new Player(), a = p.page(), b = p.page();
    p.shop.consumption = 'fail';
    expect(await p.after(a.till.buy('gems_1'))).toHaveLength(1);
    p.shop.window = 'close'; // the host sells no second while the first is open
    expect(await p.after(b.till.buy('gems_1'))).toBeNull();
    await p.after(b.till.restore());
    expect([a.gems, b.gems, p.shop.paid.length, JSON.parse(p.stored).meta.gems]).toEqual([100, 0, 1, 100]);
    // the first tab lets go of it, and the second can buy one of its own
    p.shop.consumption = 'ok';
    p.shop.window = 'pay';
    await p.after(a.till.restore());
    expect([a.gems, p.shop.paid.length]).toEqual([100, 0]);
    await p.after(b.till.restore());
    expect(b.till.restored).toBe(true);
    expect(await p.after(b.till.buy('gems_1'))).toHaveLength(1);
    expect([b.gems, p.shop.paid.length]).toEqual([100, 0]);
  });

  it('two tabs at once: goods the other tab\'s save lost again come to this one', async () => {
    const p = new Player(), a = p.page(), b = p.page(), none = p.stored;
    p.shop.consumption = 'fail';
    await p.after(a.till.buy('gems_1'));
    await p.after(b.till.restore());
    expect([b.gems, b.till.restored]).toEqual([0, false]);
    p.stored = none; // the second tab wrote its own save over it
    p.shop.consumption = 'ok';
    await p.after(b.till.restore());
    expect([b.gems, p.shop.paid.length, b.till.restored]).toEqual([100, 0, true]);
  });

  it('the line back: what was paid for meanwhile is given; nothing is read before the game asked', async () => {
    const p = new Player(), a = p.page();
    await p.after(a.pay.recheck());
    expect(p.shop.calls).toEqual([]);
    await p.after(a.till.restore());
    p.shop.pay('gems_2');
    await p.after(a.pay.recheck());
    expect(a.gems).toBe(1000);
  });

  it('a host that names no purchase: each one given once', async () => {
    const p = new Player(), a = p.page();
    p.shop.orders = false;
    await p.after(a.till.buy('gems_1'));
    p.shop.consumption = 'fail';
    await p.after(a.till.buy('gems_1'));
    expect([a.gems, p.shop.paid.length]).toEqual([200, 1]);
    expect(await p.after(a.till.buy('gems_1'))).toBeNull();
    p.shop.consumption = 'ok';
    const b = p.page();
    await p.after(b.till.restore());
    expect([b.gems, p.shop.paid.length]).toEqual([200, 0]);
  });

  it('a host with one order number for every purchase: each one paid for is given (D622)', async () => {
    for (const lists of ['all', 'none'] as const) {
      const p = new Player(), a = p.page();
      p.shop.orders = 'same';
      p.shop.lists = lists;
      expect(await p.after(a.till.buy('gems_1'))).toEqual([{ k: 'gems', n: 100 }]);
      expect(await p.after(a.till.buy('no_ads'))).toEqual([]);
      expect(await p.after(a.till.buy('gems_2'))).toEqual([{ k: 'gems', n: 1000 }]);
      expect(await p.after(a.till.buy('gems_1'))).toEqual([{ k: 'gems', n: 100 }]);
      expect([a.gems, a.noAds, p.shop.paid.map((r) => r.id)]).toEqual([1200, true, ['no_ads']]);
      // paid for with the page gone, on a save that has given others of that number
      p.shop.pay('gems_1');
      const b = p.page();
      await p.after(b.till.restore());
      expect([b.gems, p.shop.paid.map((r) => r.id)]).toEqual([1300, ['no_ads']]);
    }
  });

  it('one order number for every purchase, and one that was given is not let go of: not given again', async () => {
    const p = new Player(), a = p.page();
    p.shop.orders = 'same';
    await p.after(a.till.buy('gems_2'));
    p.shop.consumption = 'fail';
    await p.after(a.till.buy('gems_1'));
    await p.after(a.till.restore());
    const b = p.page();
    await p.after(b.till.restore());
    p.shop.consumption = 'ok';
    await p.after(b.till.restore());
    expect([a.gems, b.gems, p.shop.paid.length]).toEqual([1100, 1100, 0]);
  });

  it('a list that leaves out one of a purchase\'s two names: known by the other, given once', async () => {
    const p = new Player(), a = p.page();
    p.shop.lists = 'order';
    p.shop.consumption = 'fail';
    await p.after(a.till.buy('gems_1'));
    await p.after(a.till.restore());
    const other = p.page();
    p.shop.consumption = 'ok';
    await p.after(other.till.restore());
    expect([a.gems, other.gems, p.shop.paid.length]).toEqual([100, 100, 0]);
    expect(await p.after(other.till.buy('gems_1'))).not.toBeNull();
    expect(other.gems).toBe(200);
  });
});

describe('BridgePayments', () => {
  it('shows only prices the console gave, as they are written', async () => {
    const p = new Player(), a = p.page();
    p.shop.catalog = [
      { id: 'gems_1', price: '0,99 €', priceValue: 0.99 },
      { id: 'gems_2', price: 'undefined Gam' },
      { id: 'gems_3', price: '' },
      { id: 'month_card', price: '49 YAN' },
      { id: 'retired', price: '1 €' },
      null,
    ];
    expect(await p.after(a.pay.catalog(['gems_1', 'gems_2', 'gems_3']))).toEqual([{ id: 'gems_1', price: '0,99 €' }]);
    p.shop.catalog = 'nonsense';
    expect(await p.after(a.pay.catalog(['gems_1']))).toEqual([]);
    p.shop.catalog = 'hang';
    const late = a.pay.catalog(['gems_1']);
    await p.clock.pass();
    expect(await p.after(late, ANSWER_MS)).toEqual([]);
  });

  it('settles everything on a host with nothing behind it', async () => {
    const wait = () => Promise.resolve();
    for (const api of [undefined, {}, { isSupported: true }, { isSupported: true, purchase: () => { throw new Error('no'); }, getPurchases: () => 'x' }]) {
      const pay = new BridgePayments({ api: () => api, wait, saved: async () => true, window: () => { throw new Error('the game'); }, stored: async () => null });
      expect(pay.supported).toBe(api?.isSupported === true);
      expect([await pay.catalog(['gems_1']), await pay.buy('gems_1'), await pay.pending(), await pay.consume({ id: 'gems_1' })]).toEqual([[], null, { list: [], whole: !api?.isSupported }, false]);
    }
  });

  it('never consumes another purchase in place of the one it was asked for', async () => {
    const p = new Player(), a = p.page();
    p.shop.pay('gems_1');
    p.shop.pay('gems_1');
    expect((await p.after(a.pay.pending())).list.map((x) => x.token)).toEqual(['o1|x1', 'o2|x2']);
    expect(await p.after(a.pay.consume({ id: 'gems_1', token: 'o2' }))).toBe(false);
    expect(p.shop.paid).toHaveLength(2);
    // in the list's order both go
    await p.after(a.till.restore());
    expect([a.gems, p.shop.paid.length]).toEqual([200, 0]);
  });

  it('news from before the game listened is told once it does', async () => {
    const shop = new TestShop(), clock = new HandClock(), api = shop.page();
    const pay = new BridgePayments({ api: () => api, wait: clock.wait, saved: async () => true, window: () => {}, stored: async () => null });
    shop.window = 'open';
    const buy = pay.buy('gems_1');
    await clock.pass(WINDOW_MS);
    expect(await buy).toBeNull();
    shop.answer(true);
    await clock.pass();
    let told = 0;
    pay.onLate(() => void told++);
    expect(told).toBe(1);
    // and buying it again answers with it, no second window
    expect(await pay.buy('gems_1')).toEqual({ id: 'gems_1', token: 'o1|x1' });
    expect(shop.calls).toEqual(['purchase gems_1']);
  });

  it('Bridge is told of exactly what the game sells', () => {
    const { payments } = BRIDGE_CONFIG as { payments: { id: string }[] };
    expect(payments).toEqual(PRODUCT_IDS.map((id) => ({ id })));
  });
});
