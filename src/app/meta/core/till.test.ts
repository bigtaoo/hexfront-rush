import { describe, expect, it, vi } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { grownSave, metaRig, type RigOptions } from '../../../test/metaRig';
import type { Save } from '../../save';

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

/** A second tab of the same player's, opened over the save as `first` last wrote it to the host. */
function tab(first: ReturnType<typeof shop>, before: string) {
  const other = shop({ pay: first.pay, save: JSON.parse(before) as Save });
  first.pay.stored = async () => first.disk;
  return other;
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

  it('on a host whose order numbers are all the same: what is bought for good is given after anything else', async () => {
    const r = shop();
    const buy = r.pay.buy.bind(r.pay);
    r.pay.buy = async (id) => {
      const p = await buy(id);
      return p && { ...p, token: 'o' };
    };
    await r.till.buy('gems_s');
    expect(r.save.meta.pay.done).toEqual(['o']);
    expect(await r.till.buy('no_ads')).toEqual([]);
    expect(r.save.meta.pay.noAds).toBe(true);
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

  it('asks the product before the host\'s window opens, and gives it all the same once it is paid for', async () => {
    const r = shop(), windows = vi.spyOn(r.pay, 'buy');
    let room = false;
    r.till.sell({ id: 'pass', cents: 499, give: () => [{ k: 'gems', n: 7 }], can: () => room });
    expect(await r.till.buy('pass')).toBeNull();
    expect(windows).not.toHaveBeenCalled();
    room = true;
    expect(await r.till.buy('pass')).toEqual([{ k: 'gems', n: 7 }]);
    room = false;
    r.pay.open.push({ id: 'pass', token: 'paid-before' });
    await r.till.restore();
    expect(r.save.meta.gems).toBe(14);
  });

  it('says which products have a price, once the host has named them and only while it sells', async () => {
    let sure = true;
    const r = shop({ pay: new FakePayments([{ id: 'gems_s', price: '1 €' }]), settled: () => sure });
    expect(r.till.priced('gems_s')).toBe(false);
    const list = vi.spyOn(r.pay, 'catalog').mockResolvedValueOnce([]);
    await r.till.prices();
    expect(r.till.priced('gems_s')).toBe(false);
    await r.till.prices();
    expect(list).toHaveBeenCalledTimes(2);
    expect([r.till.priced('gems_s'), r.till.priced('no_ads'), r.till.priced('unknown')]).toEqual([true, false, false]);
    sure = false;
    expect(r.till.priced('gems_s')).toBe(false);
  });

  it('says what came late, once it is saved, and nothing of what was bought at the button', async () => {
    const r = shop(), late = r.hear('late'), said: string[] = [];
    for (const e of ['grant', 'purchase', 'late'] as const) r.hub.bus.on(e, () => said.push(`${e} ${JSON.parse(r.disk).meta.gems}`));
    await r.till.buy('gems_s');
    expect(late).toEqual([]);
    said.length = 0;
    r.pay.stuck = true; // it is said though the host does not let go of it
    r.pay.open.push({ id: 'gems_s', token: 'late-1' }, { id: 'no_ads', token: 'late-2' });
    await r.till.restore();
    await r.till.restore();
    expect(late).toEqual([{ id: 'gems_s', items: [{ k: 'gems', n: 80 }] }]); // not of what is bought for good (D601)
    expect(said).toEqual(['grant 240', 'purchase 240', 'late 240', 'purchase 240']);
  });

  describe('a list the host could not read', () => {
    it('is not an empty one: it is asked for again on the next visit to the menu', async () => {
      const r = shop();
      r.pay.unread = true;
      r.pay.open.push({ id: 'gems_s', token: 'late-1' });
      r.hub.start();
      await settle();
      expect([r.save.meta.gems, r.till.restored]).toEqual([0, false]);
      r.pay.unread = false;
      r.hub.look();
      await settle();
      expect([r.save.meta.gems, r.till.restored]).toEqual([160, true]);
    });

    it('forgets no purchase that hangs, and sells no second one beside it', async () => {
      const r = shop();
      r.pay.tokens = false;
      r.pay.stuck = true;
      await r.till.buy('gems_s');
      r.pay.unread = true;
      expect(await r.till.buy('gems_s')).toBeNull();
      expect(r.save.meta.pay.done).toEqual(['gems_s']);
      r.pay.unread = r.pay.stuck = false;
      await r.till.restore();
      expect([r.save.meta.gems, r.pay.open]).toEqual([160, []]); // let go of, not given again
    });
  });

  describe('two tabs of one player', () => {
    it('what the other tab gave is neither given here nor let go of', async () => {
      const a = shop(), before = JSON.stringify(a.save);
      a.pay.stuck = true;
      await a.till.buy('gems_s');
      a.pay.stuck = false;
      const b = tab(a, before);
      await b.till.restore();
      expect([b.save.meta.gems, b.till.restored, a.pay.open.length]).toEqual([0, false, 1]);
      // this tab's save went over the other's: the goods are in neither, and come here
      a.pay.stored = async () => JSON.stringify(b.save);
      await b.till.restore();
      expect([b.save.meta.gems, b.till.restored, a.pay.open.length]).toEqual([160, true, 0]);
    });

    it('a window that answers with the other tab\'s purchase brings nothing', async () => {
      const a = shop(), before = JSON.stringify(a.save);
      a.pay.stuck = true;
      await a.till.buy('gems_s');
      const b = tab(a, before), [paid] = a.pay.open;
      vi.spyOn(a.pay, 'buy').mockResolvedValueOnce(paid!);
      expect(await b.till.buy('gems_s')).toBeNull();
      expect(b.save.meta.gems).toBe(0);
      a.pay.stuck = false;
      expect(await b.till.buy('gems_s')).toEqual([{ k: 'gems', n: 160 }]);
    });

    it('on a host that gives purchases no id, none is sold while the other tab\'s hangs', async () => {
      const a = shop(), before = JSON.stringify(a.save);
      a.pay.tokens = false;
      a.pay.stuck = true;
      await a.till.buy('gems_s');
      const b = tab(a, before), windows = vi.spyOn(a.pay, 'buy');
      expect(await b.till.buy('gems_s')).toBeNull();
      expect(windows).not.toHaveBeenCalled();
      a.pay.stuck = false;
      await a.till.restore();
      expect(await b.till.buy('gems_s')).toEqual([{ k: 'gems', n: 160 }]);
    });

    it('asks for the other\'s save when that holds goods this one lacks, once each time it finds them (D598)', async () => {
      const a = shop(), before = JSON.stringify(a.save), claim = vi.fn(async () => false);
      a.pay.stuck = true;
      await a.till.buy('gems_s');
      const b = shop({ pay: a.pay, save: JSON.parse(before) as Save, claim }), [paid] = a.pay.open;
      a.pay.stored = async () => a.disk;
      vi.spyOn(a.pay, 'buy').mockResolvedValueOnce(paid!);
      await b.till.buy('gems_s');
      expect([claim.mock.calls.length, b.till.restored]).toEqual([1, false]);
      a.pay.open.push({ ...paid! }); // listed twice: one question
      await b.till.restore();
      expect([claim.mock.calls.length, b.till.restored, b.save.meta.gems]).toEqual([2, false, 0]);
      // its own purchases ask nothing
      await a.till.restore();
      expect(claim).toHaveBeenCalledTimes(2);
    });

    it('on a host that gives purchases no id, opens no window over the other tab\'s goods (D598)', async () => {
      const a = shop(), before = JSON.stringify(a.save);
      a.pay.tokens = false;
      a.pay.stuck = true;
      await a.till.buy('gems_s');
      const bought = a.disk;
      a.pay.stuck = false;
      await a.till.restore(); // let go of, and the save that says so has not reached the store yet
      const b = shop({ pay: a.pay, save: JSON.parse(before) as Save, claim: async () => Boolean(Object.assign(b.save, JSON.parse(bought))) });
      a.pay.stored = async () => bought;
      const windows = vi.spyOn(a.pay, 'buy');
      expect([await b.till.buy('gems_s'), windows.mock.calls.length, b.save.meta.gems]).toEqual([null, 0, 160]);
      expect(await b.till.buy('gems_s')).toEqual([{ k: 'gems', n: 80 }]);
    });

    it('a store that cannot be read holds nothing back', async () => {
      const r = shop();
      for (const stored of [async () => null, async () => '{nonsense', async () => Promise.reject(new Error('down'))]) {
        r.pay.stored = stored;
        expect(await r.till.buy('gems_s')).not.toBeNull();
      }
      expect(r.save.meta.gems).toBe(320);
    });
  });
});
