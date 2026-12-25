// The shop's page and its pop-ups, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { grownSave, metaRig, type RigOptions } from '../../../test/metaRig';
import { SHOP_ECONOMY as E } from '../core/economy/shop';
import type { MetaDeps } from '../core/metaDeps';
import { PRODUCTS } from '../../../shared/products';
import { PassSystem } from '../pass/pass';
import { RecruitSystem } from '../recruit/recruit';
import { M, metaLang } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { PanelBook } from '../ui/PanelBook';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { clockText } from '../ui/words';
import { UnitsSystem } from '../units/units';
import panels, { parts } from './panels';
import { ShopSystem } from './shop';

// the panels' chunk is here, as it is a moment after the home is up
beforeAll(() => Promise.all([metaLang.load(), ...parts.map((p) => p.warm())]));
beforeEach(() => void fakeDom());
afterEach(() => vi.unstubAllGlobals());

type Id = 'shop' | 'shop.first' | 'shop.month' | 'shop.offer' | 'shop.noads';
const PRICE = (Object.keys(PRODUCTS) as Array<keyof typeof PRODUCTS>).map((id) => ({ id, price: `€ ${id}` }));
const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

async function rig(o: RigOptions & { pay?: Partial<FakePayments> } = {}) {
  const save = o.save ?? grownSave(), pay = Object.assign(new FakePayments(PRICE), o.pay);
  save.meta.loots = E.offer.matches;
  const r = metaRig({ payments: pay, ...o, save, makers: { shop: (h) => new ShopSystem(h), units: (h) => new UnitsSystem(h), recruit: (h) => new RecruitSystem(h), ...o.makers } });
  const deps = { hub: r.hub } as unknown as MetaDeps;
  r.hub.start();
  await settle();
  const open = async (id: Id, arg?: unknown) => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    const said = { open: vi.fn(), toast: vi.fn(), info: vi.fn(), sound: vi.fn(), close: vi.fn(), gain: vi.fn(async () => undefined) };
    const panel = panels(deps)[id]!() as MetaPanel, ctx = { id, body, foot, head, alive: true, ...said };
    panel.build(ctx as unknown as PanelCtx, arg);
    panel.shown?.();
    await settle();
    return { body, foot, panel, ctx, ...said };
  };
  return Object.assign(r, { deps, open, pay, shop: r.hub.registry.get('shop') });
}
const none = (n: FakeNode): boolean => n.classList.contains('m-shop-none');
const tiles = (body: FakeNode): FakeNode[] => body.querySelectorAll('.m-shop-tile').filter((t) => !none(t));
const buttons = (n: FakeNode): FakeNode[] => n.querySelectorAll('button').filter((b) => !none(b));
const cards = (body: FakeNode): string[] => body.querySelectorAll('.m-banner').filter((b) => !none(b)).map((b) => b.textContent);

describe('the shop\'s page', () => {
  it('is found by the shell, with its pop-ups', async () => {
    const book = PanelBook.found((await rig()).deps);
    expect((['shop', 'shop.first', 'shop.month', 'shop.offer', 'shop.noads'] as const).map((id) => book.has(id))).toEqual([true, true, true, true, true]);
  });

  it('shows the way to recruiting, every banner and shelf, each with the host\'s price', async () => {
    const r = await rig(), p = await r.open('shop'), said = cards(p.body);
    expect(said).toHaveLength(7);
    expect(said[0]).toContain(M('ui.sys.recruit'));
    for (const [i, id] of [[1, 'first_pack'], [3, 'month_card'], [4, 'fund_growth'], [5, 'fund_tier'], [6, 'no_ads']] as const) expect(said[i]).toContain(`€ ${id}`);
    expect(said[2]).toContain(M('shop.times', { x: r.shop.offers.times('week') }));
    expect(tiles(p.body)).toHaveLength(2 + 6);
    E.gems.forEach((_, i) => expect(tiles(p.body)[2 + i]!.textContent).toContain(`€ gems_${i + 1}`));
    p.panel.drop!();
  });

  it('has nothing that costs money where the host takes none or has no price, and keeps the rest', async () => {
    for (const r of [await rig({ pay: { supported: false } }), await rig({ payments: new FakePayments([{ id: 'other', price: '1' }]) }), await rig({ settled: () => false })]) {
      const p = await r.open('shop');
      expect(cards(p.body)).toHaveLength(1);
      expect(tiles(p.body)).toHaveLength(2);
      expect(p.body.textContent).not.toContain('€');
      p.panel.drop!();
    }
  });

  it('shows recruiting alone below the shop\'s own phase', async () => {
    const r = await rig({ level: 2 }), p = await r.open('shop');
    expect(cards(p.body)).toHaveLength(1);
    expect(p.body.querySelectorAll('.m-sec').filter((s) => !none(s))).toHaveLength(1);
    p.panel.drop!();
  });

  it('has a way to the two funds: with the price until bought, then with a dot until all is fetched', async () => {
    const r = await rig({ makers: { pass: (h) => new PassSystem(h) } }), p = await r.open('shop');
    const fund = (): string[] => cards(p.body).filter((c) => c.includes(M('pass.fund.growth')) || c.includes(M('pass.fund.tier')));
    expect(fund()).toHaveLength(2);
    expect(fund()[0]).toContain('€ fund_growth');
    p.body.querySelectorAll('.m-banner').find((b) => b.textContent.includes('€ fund_growth'))!.click();
    expect(p.open).toHaveBeenCalledWith('pass.fund');
    r.save.meta.xp = 1e6;
    await r.hub.till.buy('fund_growth');
    expect(fund()[0]).not.toContain('€');
    expect(p.body.textContent).toContain(M('pass.fund.growth'));
    r.hub.registry.get('pass').funds.claim('growth');
    expect(fund()).toHaveLength(1);
    expect(fund()[0]).toContain('€ fund_tier');
    p.panel.drop!();
  });

  it('shows the promotion\'s offer beside the fund of the same name, each with its own way', async () => {
    const r = await rig({ makers: { pass: (h) => new PassSystem(h) } });
    r.save.meta.offers.until['offer_tier'] = r.hub.clock.now() + 3600000;
    const p = await r.open('shop'), card = (words: string) => p.body.querySelectorAll('.m-banner').filter((b) => !none(b) && b.textContent.includes(words));
    expect([card(M('shop.offer_tier')).length, card(M('pass.fund.tier')).length]).toEqual([1, 1]);
    card(M('shop.offer_tier'))[0]!.click();
    expect(p.open).toHaveBeenLastCalledWith('shop.offer', 'offer_tier');
    card(M('pass.fund.tier'))[0]!.click();
    expect(p.open).toHaveBeenLastCalledWith('pass.rankfund');
    p.panel.drop!();
  });

  it('says how far the sure legend is, and leaves no word without a text', async () => {
    const r = await rig(), recruit = r.hub.registry.get('recruit'), pool = recruit.pools()[0]!;
    const p = await r.open('shop');
    expect(p.body.textContent).toContain(M(pool.words.sure, { n: recruit.left(pool) }));
    p.panel.drop!();
    vi.spyOn(recruit, 'left').mockReturnValue(1);
    for (const id of ['shop', 'shop.first', 'shop.month', 'shop.offer', 'shop.noads'] as const) {
      const q = await r.open(id);
      expect(q.body.textContent + q.foot.textContent).not.toMatch(/\b(home|shop|ui|recruit)\.[a-z]/i);
      if (id === 'shop') expect(q.body.textContent).toContain(M(pool.words.next));
      q.panel.drop?.();
    }
  });

  it('buys a pack once for two taps, then no longer says double', async () => {
    const r = await rig(), p = await r.open('shop'), tile = tiles(p.body)[2]!;
    expect(tile.textContent).toContain('×2');
    tile.click();
    tile.click();
    await settle();
    expect(p.gain).toHaveBeenCalledTimes(1);
    expect(p.gain).toHaveBeenCalledWith([{ k: 'gems', n: 200 }], undefined);
    expect([r.save.meta.gems, r.save.meta.pay.n]).toEqual([200, 1]);
    expect(tiles(p.body)[2]!.textContent).not.toContain('×2');
    p.panel.drop!();
  });

  it('says so when nothing was bought, and that the last one still runs', async () => {
    const r = await rig(), p = await r.open('shop');
    r.pay.refuse = true;
    tiles(p.body)[2]!.click();
    tiles(p.body)[3]!.click();
    await settle();
    expect(p.toast.mock.calls.map(([w]) => w as string)).toEqual([M('shop.busy'), M('shop.notBought')]);
    expect(p.gain).not.toHaveBeenCalled();
    p.panel.drop!();
  });

  it('shows what came late, on opening and while it is open, once', async () => {
    const r = await rig();
    r.pay.open.push({ id: 'gems_1', token: 'a' });
    await r.hub.till.restore();
    const p = await r.open('shop');
    expect(p.gain.mock.calls).toEqual([[[{ k: 'gems', n: 200 }], M('shop.late')]]);
    r.pay.open.push({ id: 'gems_1', token: 'b' });
    await r.hub.till.restore();
    await settle();
    expect(p.gain).toHaveBeenCalledTimes(2);
    // what holds nothing to show is said in words
    expect(p.toast).not.toHaveBeenCalled();
    r.hub.till.sell({ id: 'pass_gold', cents: 499, give: () => [] });
    r.pay.refuse = true;
    await r.shop.buy('no_ads'); // its window came to nothing, and then it had been paid for
    r.pay.open.push({ id: 'no_ads', token: 'c' }, { id: 'pass_gold', token: 'd' });
    await r.hub.till.restore();
    await settle();
    expect(p.toast.mock.calls).toEqual([[M('shop.noadsOn'), 'in_noads'], [M('shop.late')]]);
    p.panel.drop!();
  });

  it('trades gems for goods until the day\'s are gone, and says what is missing', async () => {
    const r = await rig(), p = await r.open('shop'), tap = () => tiles(p.body)[0]!.click();
    tap();
    expect(p.toast).toHaveBeenCalledWith(M('ui.lacking', { name: M('ui.good.gems') }), 'rw_gems');
    r.hub.wallet.grant([{ k: 'gems', n: 500 }], 'test');
    for (let i = 0; i < 4; i++) {
      tap();
      await settle();
    }
    expect([r.save.meta.crowns, r.save.meta.gems]).toEqual([900, 320]);
    expect(tiles(p.body)[0]!.textContent).toContain(M('ui.soldOut'));
    p.panel.drop!();
  });
});

describe('the pop-ups', () => {
  it('sell the first pack once and close', async () => {
    const r = await rig(), p = await r.open('shop.first');
    buttons(p.foot)[0]!.click();
    await settle();
    expect(p.gain).toHaveBeenCalledWith(r.shop.firstGift(), undefined);
    expect(p.close).toHaveBeenCalledTimes(1);
    const again = await r.open('shop.first');
    expect(buttons(again.foot)[0]!.textContent).toContain(M('ui.soldOut'));
    again.panel.drop!();
  });

  it('stay open after a refusal', async () => {
    const r = await rig({ pay: { refuse: true } }), p = await r.open('shop.noads');
    buttons(p.foot)[0]!.click();
    await settle();
    expect(p.toast).toHaveBeenCalledWith(M('shop.notBought'));
    expect(p.close).not.toHaveBeenCalled();
    p.panel.drop!();
  });

  it('give the month card\'s gems of the day once, and sell a second card but no third', async () => {
    const r = await rig(), p = await r.open('shop.month');
    expect(buttons(p.foot)).toHaveLength(1);
    await r.shop.buy('month_card');
    await settle();
    const [claim, buy] = buttons(p.foot) as [FakeNode, FakeNode];
    claim.click();
    await settle();
    claim.click();
    expect(p.gain.mock.calls).toEqual([[[{ k: 'gems', n: 100 }]]]);
    buy.click();
    await settle();
    expect(p.body.textContent).toContain(M('shop.monthLeft', { n: 60 }));
    buy.click();
    await settle();
    expect(r.save.meta.pay.n).toBe(2);
    p.panel.drop!();
  });

  it('count an offer as seen, tell its end truly and let the player pick the troop', async () => {
    const r = await rig(), said = r.hear('offer');
    r.save.meta.unitLv[1] = E.offer.cards.level;
    r.save.meta.cards[1] = r.hub.registry.get('units').next(1)!.cards - 1;
    await r.shop.refresh();
    expect(r.shop.greets(r.save, r.hub.clock.moment())).toBe('shop.offer');
    const p = await r.open('shop.offer');
    expect(p.body.textContent).toContain(M('shop.offer_cards'));
    expect(p.body.textContent).toContain(M('shop.ends', { t: clockText(24 * 3600000) }));
    p.body.querySelectorAll('.m-cell').at(-1)!.click();
    expect(r.shop.offers.picked()).not.toBe(1);
    const gift = r.shop.offers.gift('cards');
    buttons(p.foot).at(-1)!.click();
    await settle();
    expect(p.gain).toHaveBeenCalledWith(gift, undefined);
    p.ctx.alive = false;
    p.panel.drop!();
    expect(said.map((x) => x.act)).toEqual(['show', 'close']);
  });

  it('cannot sell an offer that ran out while it was open', async () => {
    const r = await rig(), p = await r.open('shop.offer');
    r.at = r.shop.offers.until('week') + 1;
    buttons(p.foot).at(-1)!.click();
    await settle();
    expect(r.save.meta.pay.n).toBe(0);
    p.panel.drop!();
    const late = await r.open('shop.offer', 'offer_week');
    expect(buttons(late.foot).at(-1)!.textContent).toContain(M('ui.timeUp'));
    late.panel.drop!();
  });

  it('say so where a thing is not sold', async () => {
    const r = await rig({ pay: { supported: false } });
    for (const id of ['shop.first', 'shop.month', 'shop.noads'] as const) {
      const p = await r.open(id);
      expect(p.foot.textContent, id).toContain(M('shop.closed'));
      p.panel.drop!();
    }
    const p = await r.open('shop.offer');
    expect(p.body.textContent).toContain(M('ui.timeUp'));
    expect(p.foot.children).toHaveLength(0);
  });
});
