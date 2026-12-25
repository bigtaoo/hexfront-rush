// What the home keeps a place for: the entries at the left of the battle page, the expedition and the
// arena among the ways to play. Each is there once its system is open to the player and its panel is
// in the book, and not before.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { DAY, NOON, grownSave } from '../../../test/metaRig';
import type { SystemMakers } from '../core/metaRegistry';
import { M } from '../ui/MetaLang';
import type { PanelId } from '../ui/panelList';
import { ENTER_MS, EXIT_MS } from '../ui/PanelStack';
import { ShopSystem } from '../shop/shop';
import { homeRig, played } from './test/homeRig';

vi.mock('../ui/MetaFit', () => ({ MetaFit: class { start = vi.fn(); stop = vi.fn(); } }));
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const SETTLE = ENTER_MS + EXIT_MS;
const LATER: readonly PanelId[] = ['shop.first', 'shop.offer', 'pass', 'tasks.checkin', 'tasks', 'arena', 'exped'];

/** A grown player in phase 3 with every panel in and a host that sells; `o` takes away from that. */
async function up(o: Parameters<typeof homeRig>[0] = {}) {
  const r = await homeRig({ level: 3, save: grownSave(), panels: LATER, payments: new FakePayments(), ...o });
  r.home.show();
  await r.wait(SETTLE);
  const names = (side: string) => r.all(`.m-rail.${side} .m-entry`).map((e) => e.dataset.entry);
  return Object.assign(r, {
    left: () => names('left'),
    right: () => names('right'),
    dot: (id: PanelId) => {
      const d = r.q(`.m-entry[data-entry="${id}"] .m-dot`);
      return d.classList.contains('off') ? null : d.textContent;
    },
    async ways() {
      r.press(r.tab('adventure'));
      await r.wait(SETTLE);
      return r.all('.m-home-card').map((c) => c.firstElementChild!);
    },
  });
}

const offer = (ms: number) => {
  const save = grownSave();
  save.meta.offers.until = { offer_week: NOON + ms };
  save.meta.loots = 3; // or a promotion's offer does not stand
  return save;
};
/** Systems whose dots are what the test says. */
const dots = (of: Partial<Record<'shop' | 'pass' | 'tasks' | 'arena' | 'exped', number>>): SystemMakers =>
  Object.fromEntries(Object.entries(of).map(([id, n]) => [id, () => ({ id, dots: () => n })])) as unknown as SystemMakers;

describe('the entries at the left', () => {
  it('stand in their order once the panels are in and open', async () => {
    const r = await up({ save: offer(DAY) });
    expect(r.left()).toEqual(['shop.first', 'pass', 'shop.offer', 'tasks.checkin']);
    expect(r.right()).toEqual(['tasks', 'idle', 'recruit']);
  });

  it('are not there for a panel nobody has put in, one by one', async () => {
    expect((await up({ save: offer(DAY), panels: [] })).left()).toEqual([]);
    expect((await up({ save: offer(DAY), panels: [] })).right()).toEqual(['idle', 'recruit']);
    expect((await up({ save: offer(DAY), panels: ['pass'] })).left()).toEqual(['pass']);
  });

  it('are not there before the phase or the player has got that far', async () => {
    expect((await up({ save: offer(DAY), level: 1 })).left()).toEqual([]);
    expect((await up({ save: offer(DAY), level: 2 })).left()).toEqual(['tasks.checkin']);
    // 1-3 won, a commander of the first level: the shop is open, the pass and the tasks are not
    const r = await up({ save: played(3) });
    expect(r.left()).toEqual(['shop.first']);
    r.save.meta.xp = grownSave().meta.xp;
    await r.wait(5000);
    expect(r.left()).toEqual(['shop.first', 'pass', 'tasks.checkin']);
  });

  it('what is for sale is not there where the host sells nothing; the pass is', async () => {
    expect((await up({ save: offer(DAY), payments: undefined })).left()).toEqual(['pass', 'tasks.checkin']);
    const pay = new FakePayments();
    pay.supported = false;
    expect((await up({ save: offer(DAY), payments: pay })).left()).toEqual(['pass', 'tasks.checkin']);
  });

  it('the first pack is there once the host has named its price, and not for another\'s', async () => {
    const pay = new FakePayments(), all = pay.catalog.bind(pay);
    let known = false;
    pay.catalog = async (ids) => (known ? await all(ids) : (await all(ids)).filter((i) => i.id !== 'first_pack'));
    const r = await up({ save: offer(DAY), payments: pay });
    expect(r.left()).toEqual(['pass', 'shop.offer', 'tasks.checkin']);
    known = true;
    const s = await up({ save: offer(DAY), payments: pay });
    expect(s.left()).toEqual(['shop.first', 'pass', 'shop.offer', 'tasks.checkin']);
  });

  it('what was paid for and came by itself is shown on the home, once', async () => {
    const pay = new FakePayments();
    pay.open.push({ id: 'gems_1', token: 'late-1' });
    const r = await up({ payments: pay });
    await r.hub.till.restore();
    await r.wait(SETTLE);
    expect([r.shell.stack.top?.id, r.shell.stack.top?.frame.el.textContent]).toEqual(['gain', expect.stringContaining(M('shop.late'))]);
    r.key('Escape');
    r.home.hide(null);
    r.home.show();
    await r.wait(SETTLE);
    expect(r.shell.stack.top?.id).not.toBe('gain');
  });

  it('the same when it came while a match was on', async () => {
    const pay = new FakePayments();
    const r = await up({ payments: pay });
    r.home.hide(null);
    pay.open.push({ id: 'gems_1', token: 'late-1' });
    await r.hub.till.restore();
    await r.wait(SETTLE);
    expect(r.shell.stack.depth).toBe(0);
    r.home.show();
    await r.wait(SETTLE);
    expect(r.shell.stack.top?.id).toBe('gain');
  });

  it('the first pack goes once it is bought', async () => {
    const r = await up();
    expect(r.left()).toContain('shop.first');
    r.hub.wallet.grant([{ k: 'gems', n: 10 }], 'test', () => (r.save.meta.pay.first = true));
    expect(r.left()).not.toContain('shop.first');
  });

  it('an offer stands with its time under it and goes when that is over', async () => {
    const r = await up({ save: offer(20_000) });
    const clock = () => r.q('.m-entry[data-entry="shop.offer"] .m-clock').textContent;
    const pass = async (ms: number) => {
      for (let t = 0; t < ms; t += 1000) {
        r.at += 1000;
        await r.wait(1000);
      }
    };
    const first = clock();
    await pass(3000);
    expect(clock()).not.toBe(first);
    expect(r.q('.m-entry[data-entry="shop.offer"]').getAttribute('aria-label')).toBe(M('home.offer'));
    await pass(18_000);
    expect(r.left()).toEqual(['shop.first', 'pass', 'tasks.checkin']);
    // the next one that starts is there at the next look, and runs
    r.save.meta.offers.until = { offer_week: NOON, offer_tier: r.at + 60_000 };
    await pass(5000);
    const next = clock();
    await pass(2000);
    expect(clock()).not.toBe(next);
  });

  it('dots: the systems\' own; none on what is only for sale', async () => {
    const r = await up({ save: offer(DAY), makers: { ...dots({ pass: 3, tasks: 2 }), shop: (h) => Object.assign(new ShopSystem(h), { dots: () => 1 }) } });
    expect(['shop.first', 'pass', 'shop.offer', 'tasks.checkin', 'tasks'].map((id) => r.dot(id as PanelId))).toEqual([null, '3', null, '', '2']);
    // the check-in is done for today, a task's reward still waits
    r.save.meta.checkin.day = r.hub.clock.dayKey;
    await r.wait(5000);
    expect([r.dot('tasks.checkin'), r.dot('tasks')]).toEqual([null, '2']);
  });

  it('each opens its own panel', async () => {
    const r = await up({ save: offer(DAY) });
    for (const id of ['shop.first', 'pass', 'shop.offer', 'tasks.checkin'] as const) {
      r.press(r.q(`.m-entry[data-entry="${id}"]`));
      await r.wait(SETTLE);
      expect(r.shell.stack.top?.id).toBe(id);
      r.key('Escape');
      await r.wait(SETTLE);
    }
  });
});

describe('the expedition and the arena among the ways to play', () => {
  const titles = (cards: Awaited<ReturnType<Awaited<ReturnType<typeof up>>['ways']>>) => cards.map((c) => c.querySelector('b')!.textContent);

  it('are there with their panels, in phase 2, and open them', async () => {
    expect(titles(await (await up({ panels: [] })).ways())).toHaveLength(4);
    expect(titles(await (await up({ level: 1 })).ways())).toHaveLength(4);
    const r = await up({ level: 2 }), cards = await r.ways();
    expect(titles(cards).slice(1, 3)).toEqual([M('ui.sys.exped'), M('ui.sys.arena')]);
    for (const [i, id] of [[1, 'exped'], [2, 'arena']] as const) {
      r.press(cards[i]!);
      await r.wait(SETTLE);
      expect(r.shell.stack.top?.id).toBe(id);
      r.key('Escape');
      await r.wait(SETTLE);
    }
  });

  it('wait for the player as the gate says', async () => {
    const cards = await (await up({ save: played(4) })).ways();
    expect(titles(cards)).toHaveLength(4);
  });

  it('say how far they are, today\'s run only, on the same buttons', async () => {
    const save = grownSave();
    save.meta.exped.step = 3;
    save.meta.exped.day = Math.floor(NOON / DAY) - 1;
    save.meta.arena.pts = 412;
    const of = { exped: 0, arena: 0 };
    const makers = { exped: () => ({ id: 'exped', dots: () => of.exped }), arena: () => ({ id: 'arena', dots: () => of.arena }) } as unknown as SystemMakers;
    const r = await up({ save, makers }), cards = await r.ways();
    const right = (i: number) => cards[i]!.querySelector('.m-right')!.textContent;
    expect([right(1), right(2)]).toEqual(['0/5', M('home.points', { n: 412 })]);
    expect(cards[1]!.querySelector('.m-dot')).toBeNull();
    save.meta.exped.day = r.hub.clock.dayKey;
    of.exped = 1;
    r.hub.wallet.grant([{ k: 'gems', n: 1 }], 'test');
    expect(right(1)).toBe('3/5');
    expect(cards[1]!.isConnected).toBe(true);
    expect(cards[1]!.querySelector('.m-dot')).not.toBeNull();
    expect(cards[2]!.querySelector('.m-dot')).toBeNull();
  });
});

describe('the next one to come', () => {
  const next = (r: Awaited<ReturnType<typeof up>>) => r.all('.m-lockNext').filter((c) => !c.classList.contains('hidden')).map((c) => c.querySelector('b')!.textContent);

  it('stands last on the page, locked, one only', async () => {
    const r = await up({ save: played(4) });
    await r.ways();
    expect(next(r)).toEqual([M('ui.sys.arena')]);
  });

  it('is gone once all are open, and is none that has no panel', async () => {
    const all = await up({ level: 5 });
    await all.ways();
    expect(next(all)).toEqual([]);
    const none = await up({ level: 3, save: played(4), panels: [] });
    await none.ways();
    expect(next(none)).toEqual([]);
  });
});

describe('a midnight that passes on the page', () => {
  it('brings the day\'s challenge back to no stars, and the first wins back', async () => {
    const save = grownSave(), today = Math.floor(NOON / DAY);
    save.dailyDay = today;
    save.dailyGoals = 7;
    save.meta.firstWin = { day: today, modes: { daily: true } };
    const r = await up({ save });
    vi.setSystemTime(NOON);
    await r.ways();
    const card = r.all('.m-home-card').find((c) => c.querySelector('.m-right')?.textContent.startsWith('★'))!;
    const corner = () => !!card.querySelector('.m-home-first');
    r.hub.wallet.grant([{ k: 'gems', n: 1 }], 'test');
    expect([card.querySelector('.m-right')!.textContent, corner()]).toEqual(['★ 3/3', false]);
    r.at = NOON + DAY;
    vi.setSystemTime(NOON + DAY);
    await r.wait(6000);
    expect([card.querySelector('.m-right')!.textContent, corner()]).toEqual(['★ 0/3', true]);
  });
});
