import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { metaRig } from '../../../test/metaRig';
import { faultReport } from '../../../shared/faultReport';

const PRICES = [{ id: 'gems_s', price: '1 €' }];

function shop(mark?: () => void) {
  const pay = new FakePayments(PRICES), r = metaRig({ payments: pay }), { till } = r.hub;
  till.sell({ id: 'gems_s', cents: 99, give: () => [{ k: 'gems', n: 80 }], ...(mark && { mark }) });
  return Object.assign(r, { pay, till, checkout: () => r.sent.filter(([n]) => n.startsWith('checkout')) });
}

describe('the till when something throws', () => {
  let report: MockInstance<typeof faultReport.report>;
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    report = vi.spyOn(faultReport, 'report').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('says so, without what the error says of the purchase, and goes on', async () => {
    const r = shop(), buy = r.pay.buy.bind(r.pay);
    r.pay.buy = () => Promise.reject(new TypeError('order 4711 of player Q'));
    expect(await r.till.buy('gems_s')).toBeNull();
    r.pay.pending = () => Promise.reject('order 4711');
    await r.till.restore();
    expect(report.mock.calls).toEqual([['till', 'buy TypeError'], ['till', 'restore string']]);
    r.pay.buy = buy;
    expect(await r.till.buy('gems_s')).toEqual([{ k: 'gems', n: 80 }]);
  });

  it('asks for the prices again after they were refused', async () => {
    const r = shop(), catalog = r.pay.catalog.bind(r.pay);
    r.pay.catalog = () => Promise.reject(new Error('no'));
    expect((await r.till.prices()).size).toBe(0);
    expect(report.mock.calls).toEqual([['till', 'catalog Error']]);
    r.pay.catalog = catalog;
    expect((await r.till.prices()).get('gems_s')).toBe('1 €');
    expect(r.till.priced('gems_s')).toBe(true);
  });

  it('a product whose mark throws is given once, written down and let go of', async () => {
    const r = shop(() => {
      throw new Error('mark');
    });
    r.pay.stuck = true;
    expect(await r.till.buy('gems_s')).toEqual([{ k: 'gems', n: 80 }]);
    expect(JSON.parse(r.disk).meta).toMatchObject({ gems: 80, pay: { n: 1, cents: 99 } });
    expect(report.mock.calls.map(([kind]) => kind)).toEqual(['wallet']);
    r.pay.stuck = false;
    await r.till.restore();
    expect([r.save.meta.gems, r.pay.open]).toEqual([80, []]);
  });
});

describe('the till\'s windows', () => {
  it('are counted as they open and as they end: paid, nothing bought, thrown', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = shop(), start = ['checkout_start', { id: 'gems_s', cents: 99 }];
    const end = (how: string) => ['checkout_end', { id: 'gems_s', cents: 99, how }];
    await r.till.buy('gems_s');
    r.pay.refuse = true;
    await r.till.buy('gems_s');
    r.pay.buy = () => Promise.reject(new Error('no'));
    await r.till.buy('gems_s');
    expect(r.checkout()).toEqual([start, end('paid'), start, end('none'), start, end('threw')]);
    vi.restoreAllMocks();
  });

  it('are not counted where none opens', async () => {
    const r = shop();
    await r.till.buy('unknown');
    await r.till.restore();
    expect(r.checkout()).toEqual([]);
  });
});
