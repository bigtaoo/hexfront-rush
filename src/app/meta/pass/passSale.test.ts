// The pass's panel by what the host sells: the paid column is there for what has a price, or is held.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { grownSave, metaRig } from '../../../test/metaRig';
import type { MetaDeps } from '../core/metaDeps';
import { M, metaLang } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { fakeDom, node } from '../ui/test/fakeDom';
import { FakeNode } from '../ui/test/fakeNode';
import panels from './panels';

beforeAll(() => metaLang.load());
beforeEach(() => {
  fakeDom();
  Object.assign(FakeNode.prototype, { scrollIntoView: () => undefined });
});
afterEach(() => vi.unstubAllGlobals());
const tick = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

const rig = (pay: FakePayments, tier = 0) => {
  const r = metaRig({ save: grownSave(), level: 3, payments: pay });
  r.hub.start();
  r.hub.registry.get('pass').look();
  r.save.meta.pass.tier = tier;
  const open = async (arg?: unknown) => {
    const [body, foot, head] = [0, 1, 2].map(() => node(document.createElement('div'))) as [FakeNode, FakeNode, FakeNode];
    const said = { open: vi.fn(), gain: vi.fn(async () => undefined), toast: vi.fn(), close: vi.fn() };
    const panel = (await panels({ hub: r.hub } as unknown as MetaDeps).pass!()) as MetaPanel;
    panel.build({ id: 'pass', body, foot, head, alive: true, ...said } as unknown as PanelCtx, arg);
    const first = columns(body);
    await tick();
    return { body, first, ...said };
  };
  return Object.assign(r, { open });
};
/** The columns of the track, and whether the supreme pass's levels stand under it. */
const columns = (body: FakeNode): [number, boolean] => [body.querySelector('.m-track2')!.classList.contains('n2') ? 2 : 1, !!body.querySelector('.m-pass-top')];
/** Whether there is a second tab to go to. */
const tabs = (body: FakeNode): boolean => !body.querySelector('.m-tabs')!.classList.contains('hidden');

describe('the paid side of the pass', () => {
  it('is not there where the host has no price for the pass, unless it is held', async () => {
    const none = await rig(new FakePayments([{ id: 'gems_1', price: '1 €' }])).open();
    expect([none.first, columns(none.body)]).toEqual([[1, false], [1, false]]);
    expect([tabs(none.body), tabs((await rig(new FakePayments([])).open('offers')).body)]).toEqual([false, false]);
    const held = await rig(new FakePayments([]), 1).open();
    expect(columns(held.body)).toEqual([2, true]);
  });

  it('comes with the price, and is there at once when it was heard before', async () => {
    const pay = new FakePayments(), catalog = pay.catalog.bind(pay);
    let say = (): void => undefined;
    const asked = new Promise<void>((done) => (say = done));
    pay.catalog = async (ids) => (await asked, catalog(ids));
    const r = rig(pay), p = await r.open();
    expect([p.first, columns(p.body), tabs(p.body)]).toEqual([[1, false], [1, false], false]);
    say();
    await tick();
    expect([columns(p.body), tabs(p.body)]).toEqual([[2, true], true]);
    expect(p.body.querySelectorAll('.m-track2')).toHaveLength(2);
    expect((await r.open()).first).toEqual([2, true]);
  });

  it('can be bought after a purchase that threw', async () => {
    const r = rig(new FakePayments()), p = await r.open('offers'), buy = r.hub.till.buy.bind(r.hub.till);
    const gold = () => p.body.querySelectorAll('button').find((b) => b.textContent.includes('€'))!;
    r.hub.till.buy = () => Promise.reject(new Error('no'));
    gold().click();
    await tick();
    expect(p.toast.mock.calls).toEqual([[M('ui.failed')]]);
    r.hub.till.buy = buy;
    gold().click();
    await tick();
    expect(r.save.meta.pass.tier).toBe(1);
  });
});
