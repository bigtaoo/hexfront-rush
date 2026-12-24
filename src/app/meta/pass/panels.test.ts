// The pass's four panels on a small DOM (ui/test/fakeDom.ts) over a real hub and payments that take
// no money.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { DAY, grownSave, metaRig } from '../../../test/metaRig';
import type { MetaDeps } from '../core/metaDeps';
import { SHOP_ECONOMY } from '../core/economy/shop';
import { BIG_TIERS } from '../core/tierTable';
import { ICONS } from '../ui/iconList';
import { M, metaLang } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { PanelBook } from '../ui/PanelBook';
import { fakeDom, node } from '../ui/test/fakeDom';
import { FakeNode } from '../ui/test/fakeNode';
import { FUND_IDS } from './Funds';
import panels from './panels';
import { tierIcon, tierName } from '../arena/tierFace';
import { passName, seasonName } from './passWords';

const IDS = ['pass', 'pass.fund', 'pass.rankfund', 'pass.season'] as const;

beforeAll(() => metaLang.load());
beforeEach(() => {
  fakeDom();
  // the small DOM has no scrolling
  Object.assign(FakeNode.prototype, { scrollIntoView: () => undefined });
});
afterEach(() => vi.unstubAllGlobals());

const rig = (o: { payments?: FakePayments | null; level?: number } = {}) => {
  const pay = o.payments === undefined ? new FakePayments() : o.payments;
  const r = metaRig({ save: grownSave(), level: o.level ?? 3, payments: pay ?? undefined });
  r.hub.start();
  const deps = { hub: r.hub } as unknown as MetaDeps;
  const open = async (id: (typeof IDS)[number], arg?: unknown) => {
    const [body, foot, head] = [0, 1, 2].map(() => node(document.createElement('div'))) as [FakeNode, FakeNode, FakeNode];
    const said = { open: vi.fn(), gain: vi.fn(async () => undefined), toast: vi.fn(), close: vi.fn() };
    const panel = (await panels(deps)[id]!()) as MetaPanel;
    panel.build({ id, body, foot, head, alive: true, ...said } as unknown as PanelCtx, arg);
    await tick(); // the prices
    return { body, foot, panel, ...said };
  };
  return Object.assign(r, { pay: pay!, deps, open, sys: r.hub.registry.get('pass'), act: (n: number) => r.hub.bus.emit('activity', { n }) });
};
const tick = (): Promise<void> => new Promise((done) => setTimeout(done, 0));
const buttons = (n: FakeNode): FakeNode[] => n.querySelectorAll('button');
const says = (n: FakeNode, s: string): FakeNode | undefined => buttons(n).find((b) => b.textContent.includes(s));
const sold = (n: FakeNode): FakeNode[] => buttons(n).filter((b) => b.textContent.includes('€'));

describe('the pass\'s words', () => {
  it('has a name and an icon for everything put together from parts', () => {
    // the arena's own words: the pass has none of its own for a tier
    for (const big of BIG_TIERS) expect([M(`arena.${big}`), M(`pass.tier.${big}`)]).toEqual([expect.not.stringContaining('.'), `pass.tier.${big}`]);
    for (let rank = 0; rank <= 15; rank++) {
      expect(tierName(rank)).not.toContain('undefined');
      expect(ICONS).toHaveProperty(tierIcon(rank));
    }
    for (const id of FUND_IDS) for (const k of ['', 'How']) expect(M(`pass.fund.${id}${k}`)).not.toContain('pass.');
    expect(new Set([0, 1, 2].map(passName)).size).toBe(3);
    expect(seasonName((2026 - 1970) * 12 + 11)).toBe('December 2026');
  });
});

describe('the pass\'s panel', () => {
  it('is found by the shell with the other three', () => {
    const book = PanelBook.found(rig().deps);
    expect(IDS.every((id) => book.has(id))).toBe(true);
  });

  it('takes one reward from its tile and the rest with one button', async () => {
    const r = rig(), p = await r.open('pass');
    const all = buttons(p.foot).at(-1)!;
    expect(all.disabled).toBe(true);
    r.act(5 * 80);
    expect(all.disabled).toBe(false);
    r.sys.claim('free', 1);
    all.click();
    expect(p.gain).toHaveBeenCalledTimes(1);
    expect(r.save.meta.pass.free).toEqual([1, 2, 3, 4, 5]);
    expect(all.disabled).toBe(true);
    all.click();
    expect(p.gain).toHaveBeenCalledTimes(1);
  });

  it('shows the free side alone, and nothing to buy, where no money can be taken', async () => {
    const shut = new FakePayments();
    shut.supported = false;
    for (const payments of [null, shut]) {
      const p = await rig({ payments }).open('pass', 'offers');
      expect(p.body.textContent).not.toContain(M('pass.gold'));
      for (const c of ['.m-pass-offers', '.m-tabs']) expect(p.body.querySelector(c)!.classList.contains('hidden'), c).toBe(true);
      expect(p.body.querySelector('.m-pass-road')!.classList.contains('hidden')).toBe(false);
      expect(p.body.querySelector('.m-pass-top')).toBeNull();
      expect(sold(p.body)).toEqual([]);
    }
  });

  it('keeps what was bought in sight where nothing is sold any more', async () => {
    const r = rig({ payments: null });
    r.save.meta.pass.tier = 1;
    r.save.meta.pay.funds = 1;
    const p = await r.open('pass', 'offers');
    expect(p.body.textContent).toContain(M('pass.gold'));
    expect(sold(p.body)).toEqual([]);
    says(p.body, M('pass.fund.growth'))!.click();
    expect(p.open).toHaveBeenCalledWith('pass.fund');
    expect(says(p.body, M('pass.fund.tier'))).toBeUndefined();
  });

  it('sells the advanced pass, then the way up, then neither', async () => {
    const r = rig();
    r.act(3 * 80);
    const p = await r.open('pass', 'offers');
    expect(sold(p.body)).toHaveLength(2);
    expect(p.body.textContent).toContain(M('pass.now', { n: 3 }));
    sold(p.body)[0]!.click();
    await tick();
    expect(r.save.meta.pass.tier).toBe(1);
    expect(p.toast).toHaveBeenCalledWith(M('pass.thanks', { name: M('pass.gold') }));
    expect(p.body.querySelector('.m-pass-offers')!.classList.contains('hidden')).toBe(true);
    expect(sold(p.body)).toHaveLength(1);
    sold(p.body)[0]!.click();
    await tick();
    expect(r.save.meta.pass.tier).toBe(2);
    expect(p.gain).toHaveBeenCalledTimes(1); // the frame
    expect(sold(p.body)).toEqual([]);
    expect(p.body.textContent).toContain(M('pass.hasKing'));
  });

  it('counts right what waits at once', async () => {
    for (const [i, id] of (['pass_gold', 'pass_king'] as const).entries()) {
      const r = rig();
      r.act(23 * 80);
      r.sys.claimAll();
      const p = await r.open('pass', 'offers');
      await r.hub.till.buy(id);
      const n = r.sys.book().waits().length;
      expect(n).toBe([23, 7 + 30 + 3][i]);
      p.panel.drop!();
      const again = rig();
      again.act(23 * 80);
      again.sys.claimAll();
      expect((await again.open('pass', 'offers')).body.textContent).toContain(M('pass.now', { n }));
    }
  });

  it('says so when a purchase was closed, and lets it be tried again', async () => {
    const r = rig(), p = await r.open('pass', 'offers');
    r.pay.refuse = true;
    sold(p.body)[0]!.click();
    await tick();
    expect(p.toast).toHaveBeenCalledWith(M('pass.notBought'));
    expect(r.save.meta.pass.tier).toBe(0);
    r.pay.refuse = false;
    sold(p.body)[0]!.click();
    await tick();
    expect(r.save.meta.pass.tier).toBe(1);
  });

  it('opens one purchase window only, however often it is tapped and drawn anew', async () => {
    const r = rig(), p = await r.open('pass', 'offers'), buy = vi.spyOn(r.pay, 'buy');
    sold(p.body)[0]!.click();
    r.act(80);
    sold(p.body)[0]!.click();
    await tick();
    expect(buy).toHaveBeenCalledTimes(1);
  });

  it('starts anew when the month ends under it, and lets go when it closes', async () => {
    const r = rig();
    r.act(400);
    const p = await r.open('pass'), all = buttons(p.foot).at(-1)!;
    expect(all.disabled).toBe(false);
    r.at += 30 * DAY;
    r.hub.look();
    expect(all.disabled).toBe(true);
    p.panel.drop!();
    r.act(400);
    expect(all.disabled).toBe(true);
  });
});

describe('a fund\'s panel', () => {
  it('names each step, sells the fund, and pays the steps reached before', async () => {
    const r = rig(), before = r.save.meta.gems; // commander 20
    const p = await r.open('pass.fund');
    for (const n of SHOP_ECONOMY.growth.at) expect(p.body.textContent).toContain(M('pass.fund.lv', { n }));
    expect(says(p.body, M('ui.claim'))).toBeUndefined();
    sold(p.foot)[0]!.click();
    await tick();
    expect(r.save.meta.pay.funds).toBe(1);
    expect(sold(p.foot)).toEqual([]);
    says(p.body, M('ui.claim'))!.click();
    expect(r.save.meta.gems).toBe(before + SHOP_ECONOMY.growth.gems[0]!);
    says(p.foot, M('ui.claimAll'))!.click();
    expect(r.save.meta.gems).toBe(before + SHOP_ECONOMY.growth.gems.slice(0, 4).reduce((a, b) => a + b));
    expect(says(p.body, M('ui.claim'))).toBeUndefined();
  });

  it('has nothing to buy where no money can be taken', async () => {
    const p = await rig({ payments: null }).open('pass.rankfund');
    expect(buttons(p.foot)).toEqual([]);
    expect(p.body.textContent).toContain(tierName(3));
  });
});

describe('the season\'s page', () => {
  it('comes once with a new season, says what was paid, and not again', async () => {
    const r = rig();
    const greets = () => r.hub.registry.greets(r.save, r.hub.clock.moment());
    r.act(3 * 80);
    expect(greets()).not.toBe('pass.season');
    r.at += 30 * DAY;
    r.hub.look();
    expect(greets()).toBe('pass.season');
    const p = await r.open('pass.season');
    expect(p.body.textContent).toContain(M('pass.over', { name: 'November 2026' }));
    expect(p.body.textContent).toContain(M('pass.paidOut'));
    p.panel.shown!();
    expect(greets()).not.toBe('pass.season');
    p.panel.drop!();
    expect((await r.open('pass.season')).body.textContent).not.toContain('November');
  });

  it('leads to the pass', async () => {
    const p = await rig().open('pass.season');
    buttons(p.foot)[0]!.click();
    expect(p.open).toHaveBeenCalledWith('pass');
  });
});
