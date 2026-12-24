// What was paid for and came by itself is told on the next menu, over a reload as well (D601).

import { describe, expect, it, vi } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { grownSave, metaRig } from '../../../test/metaRig';
import { SAVE_KEY, loadSave, type Save } from '../../save';
import { LATE_MAX } from '../core/lateField';
import { META_STATE } from '../core/metaState';
import type { PanelCtx } from '../ui/panel';
import { Checkout } from './Checkout';
import { ShopSystem } from './shop';

const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

async function rig(pay = new FakePayments(), save: Save = grownSave()) {
  const r = metaRig({ payments: pay, save, makers: { shop: (h) => new ShopSystem(h) } });
  // the pass system's
  let fund = false;
  r.hub.till.sell({ id: 'fund_growth', cents: 499, give: () => [], mark: () => void (fund = true), owned: () => fund });
  r.hub.start();
  await settle();
  const shop = r.hub.registry.get('shop'), desk = (alive = true) => {
    const ctx = { alive, toast: vi.fn(), gain: vi.fn(async () => undefined) };
    return { ctx, said: ctx.gain.mock.calls as unknown as [readonly unknown[], string][], late: () => new Checkout(shop, ctx as unknown as PanelCtx).late() };
  };
  /** The page loaded again, over what was written last. */
  const reload = () => rig(pay, loadSave({ getItem: (k) => (k === SAVE_KEY ? r.disk : null), setItem: () => undefined }));
  return Object.assign(r, { pay, shop, desk, reload });
}

describe('goods that came with nobody at a button', () => {
  it('are told after a reload that came first, and then no more', async () => {
    const a = await rig();
    a.pay.open.push({ id: 'gems_2', token: 'late-1' });
    await a.hub.till.restore();
    const b = await a.reload(), d = b.desk();
    expect(b.shop.late.waits).toBe(true);
    await d.late();
    expect(d.said.map(([items]) => items)).toEqual([[{ k: 'gems', n: 640 }]]);
    expect((await b.reload()).shop.late.waits).toBe(false);
  });

  it('are in the save with the goods themselves: no write has the one without the other', async () => {
    const r = await rig(), seen: [number, number][] = [];
    for (const e of ['grant', 'purchase', 'late'] as const) r.hub.bus.on(e, () => {
      const { meta } = JSON.parse(r.disk) as Save;
      seen.push([meta.gems, meta.pay.late.length]);
    });
    r.pay.open.push({ id: 'gems_2', token: 'late-1' });
    await r.hub.till.restore();
    expect(seen).toEqual([[640, 1], [640, 1], [640, 1]]);
  });

  it('are told one after another, and those not yet told wait when the panel goes', async () => {
    const r = await rig(), d = r.desk();
    r.pay.open.push({ id: 'gems_1', token: 'a' }, { id: 'gems_2', token: 'b' });
    await r.hub.till.restore();
    d.ctx.gain.mockImplementation(async () => void (d.ctx.alive = false));
    await d.late();
    expect(d.said).toHaveLength(1);
    expect((await r.reload()).save.meta.pay.late.map((x) => x.id)).toEqual(['gems_2']);
  });

  it('what is bought for good and given again to a save that lost it is not told', async () => {
    const r = await rig();
    r.pay.open.push({ id: 'no_ads', token: 'x' }, { id: 'fund_growth', token: 'y' }, { id: 'first_pack', token: 'z' });
    await r.hub.till.restore();
    expect(r.save.meta.pay).toMatchObject({ noAds: true, first: true, late: [] });
    expect(r.shop.late.waits).toBe(false);
  });

  it('it is told when it was asked for on this page and its window answered too late', async () => {
    const r = await rig();
    const buy = vi.spyOn(r.pay, 'buy').mockResolvedValue(null);
    expect(await r.shop.buy('no_ads')).toBeNull();
    buy.mockRestore();
    r.pay.open.push({ id: 'no_ads', token: 'x' });
    await r.hub.till.restore();
    expect(r.save.meta.pay.late).toEqual([{ id: 'no_ads', items: [] }]);
    const d = r.desk();
    await d.late();
    expect(d.ctx.toast).toHaveBeenCalledTimes(1);
  });

  it('what is bought at the button leaves no note', async () => {
    const r = await rig();
    await r.shop.buy('gems_1');
    await r.shop.buy('no_ads');
    expect(r.save.meta.pay.late).toEqual([]);
  });

  it('as many as the save keeps: the newest', async () => {
    const r = await rig(), { late } = r.save.meta.pay;
    r.pay.open.push(...Array.from({ length: LATE_MAX + 3 }, (_, i) => ({ id: i < 3 ? 'gems_1' : 'gems_2', token: `t${i}` })));
    await r.hub.till.restore();
    expect(late.map((x) => x.id)).toEqual(Array(LATE_MAX).fill('gems_2'));
    expect(r.save.meta.pay.late).toBe(late);
  });
});

describe('the note in a save', () => {
  const read = (late: unknown) => META_STATE.clean({ pay: { late } }).pay.late;

  it('is none in an old one', () => {
    expect(META_STATE.clean({ pay: { n: 3 } }).pay.late).toEqual([]);
    expect(read('x')).toEqual([]);
  });

  it('keeps what makes sense and drops the rest', () => {
    const good = { id: 'gems_1', items: [{ k: 'gems', n: 200 }] }, card = { id: 'first_pack', items: [{ k: 'card', id: 3, n: 5 }] };
    expect(read([
      good, null, 7, [], { id: 'gems_1' }, { id: '', items: [] }, { id: 5, items: [] }, { id: 'x'.repeat(300), items: [] }, card,
      { id: 'no_ads', items: [] },
      // nothing of what it lists is a thing: nothing to tell
      { id: 'gems_2', items: [{ k: 'gold', n: 5 }, { k: 'gems', n: 0 }, { k: 'gems', n: 1.5 }, { k: 'card', n: 5 }, { k: 'card', id: 99, n: 5 }] },
      { id: 'gems_3', items: [null, { k: 'gems', n: 30, x: 1 }, { k: 'relic', id: 0, n: 1 }] },
    ])).toEqual([good, card, { id: 'no_ads', items: [] }, { id: 'gems_3', items: [{ k: 'gems', n: 30 }] }]);
    expect(read(Array(LATE_MAX * 2).fill(good))).toHaveLength(LATE_MAX);
  });
});
