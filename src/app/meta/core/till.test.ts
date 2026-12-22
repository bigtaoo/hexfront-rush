import { describe, expect, it, vi } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { grownSave, metaRig, type RigOptions } from '../../../test/metaRig';

const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

function shop(o: RigOptions & { pay?: FakePayments } = {}) {
  const pay = o.pay ?? new FakePayments();
  const r = metaRig({ payments: pay, ...o });
  const { till } = r.hub;
  till.sell({ id: 'gems_s', cents: 99, give: () => [{ k: 'gems', n: r.save.meta.pay.n ? 80 : 160 }] });
  till.sell({ id: 'no_ads', cents: 299, give: () => [], mark: () => (r.save.meta.pay.noAds = true), owned: () => r.save.meta.pay.noAds });
  return Object.assign(r, { pay, till });
}

describe('the till', () => {
  it('gives what was bought, writes it down, and only then lets go of the purchase', async () => {
    const r = shop(), said = r.hear('purchase');
    let atConsume = '';
    const consume = r.pay.consume.bind(r.pay);
    r.pay.consume = (p) => {
      atConsume = r.disk;
      return consume(p);
    };
    expect(await r.till.buy('gems_s')).toEqual([{ k: 'gems', n: 160 }]);
    expect(JSON.parse(atConsume).meta).toMatchObject({ gems: 160, pay: { n: 1, cents: 99, done: [expect.stringMatching(/^fake-/)] } });
    expect(r.pay.open).toEqual([]);
    expect(await r.till.buy('gems_s')).toEqual([{ k: 'gems', n: 80 }]);
    expect(said.map((e) => e.first)).toEqual([true, false]);
    expect(r.sent.filter(([n]) => n === 'purchase').map(([, d]) => d.id)).toEqual(['gems_s', 'gems_s']);
  });

  it('nothing bought, nothing given', async () => {
    const r = shop();
    r.pay.refuse = true;
    expect(await r.till.buy('gems_s')).toBeNull();
    expect(await r.till.buy('unknown')).toBeNull();
    expect([r.save.meta.gems, r.save.meta.pay.n, r.writes]).toEqual([0, 0, 0]);
  });

  it('paid for and the page gone: given on the next start, once', async () => {
    const pay = new FakePayments();
    await pay.buy('gems_s');
    const r = shop({ pay });
    await r.till.restore();
    await r.till.restore();
    expect(r.save.meta.gems).toBe(160);
    expect(pay.open).toEqual([]);
  });

  it('given and never let go of: not given a second time', async () => {
    const r = shop();
    r.pay.stuck = true;
    await r.till.buy('gems_s');
    expect(r.pay.open).toHaveLength(1);
    // the next page, over the save as it was written
    const later = shop({ pay: r.pay, save: JSON.parse(r.disk) });
    r.pay.stuck = false;
    await later.till.restore();
    expect([later.save.meta.gems, r.pay.open.length]).toEqual([160, 0]);
  });

  it('on a host that gives purchases no id: each one given once, and one that hangs sells no second', async () => {
    const r = shop();
    r.pay.tokens = false;
    await r.till.buy('gems_s');
    await r.till.buy('gems_s');
    expect(r.save.meta.gems).toBe(240);
    r.pay.stuck = true;
    await r.till.buy('gems_s');
    expect(r.save.meta.gems).toBe(320);
    expect(await r.till.buy('gems_s')).toBeNull();
    expect([r.save.meta.gems, r.pay.open.length]).toEqual([320, 1]);
    r.pay.stuck = false;
    expect(await r.till.buy('gems_s')).toEqual([{ k: 'gems', n: 80 }]);
    expect(r.pay.open).toEqual([]);
  });

  it('bought for good: never let go of, not sold twice, given again to a save that lost it', async () => {
    const r = shop();
    await r.till.buy('no_ads');
    expect([r.save.meta.pay.noAds, r.pay.open.length, r.hub.adFree]).toEqual([true, 1, true]);
    expect(await r.till.buy('no_ads')).toBeNull();
    const fresh = shop({ pay: r.pay, save: grownSave() });
    await fresh.till.restore();
    expect(fresh.save.meta.pay.noAds).toBe(true);
  });

  it('a product this build does not know is left for one that does', async () => {
    const r = shop();
    await r.pay.buy('of_the_future');
    await r.till.restore();
    expect(r.pay.open).toHaveLength(1);
    expect(r.save.meta.pay.n).toBe(0);
  });

  it('is shut while the save is in doubt, and opens by itself once it is certain', async () => {
    let sure = false;
    const pay = new FakePayments();
    await pay.buy('gems_s');
    const r = shop({ pay, settled: () => sure });
    r.hub.start();
    await settle();
    expect([r.till.open, r.save.meta.gems, await r.till.buy('gems_s')]).toEqual([false, 0, null]);
    sure = true;
    r.hub.look();
    await settle();
    expect([r.till.open, r.save.meta.gems]).toEqual([true, 160]);
  });

  it('is shut where nothing can be bought, before its phase, and with the meta game off', async () => {
    const none = new FakePayments();
    none.supported = false;
    for (const r of [shop({ pay: none }), shop({ level: 2 }), shop({ level: 0 }), metaRig()]) {
      expect(r.hub.till.open).toBe(false);
      expect((await r.hub.till.prices()).size).toBe(0);
      expect(await r.hub.till.buy('gems_s')).toBeNull();
    }
  });

  it('shows the host\'s prices, and asks again after a list that did not come', async () => {
    const r = shop();
    const list = vi.spyOn(r.pay, 'catalog').mockResolvedValueOnce([]);
    expect((await r.till.prices()).size).toBe(0);
    expect([...(await r.till.prices()).keys()]).toEqual(['gems_s', 'no_ads']);
    await r.till.prices();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('a host that throws costs nothing but the purchase', async () => {
    const r = shop(), err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(r.pay, 'buy').mockRejectedValueOnce(new Error('host'));
    expect(await r.till.buy('gems_s')).toBeNull();
    expect(await r.till.buy('gems_s')).toEqual([{ k: 'gems', n: 160 }]);
    err.mockRestore();
  });
});
