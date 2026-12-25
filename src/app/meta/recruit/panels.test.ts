// The recruits' table and the odds, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { UNIT_KEYS } from '../../../sim/rules';
import { metaRig } from '../../../test/metaRig';
import { motion } from '../../../view/motion';
import { freshSave } from '../../save';
import { RECRUIT_ECONOMY as E } from '../core/economy/recruit';
import type { MetaDeps } from '../core/metaDeps';
import { UNIT_LV_MAX } from '../core/metaState';
import { metaLang } from '../ui/MetaLang';
import { PanelBook } from '../ui/PanelBook';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { clockText } from '../ui/words';
import { UnitsSystem } from '../units/units';
import { percent } from './OddsPanel';
import panels from './panels';
import pool from './pool';
import type { Pool } from './poolType';
import { RecruitSystem, TEN } from './recruit';
import { realShare } from './roll';

beforeAll(() => metaLang.load());
beforeEach(() => {
  vi.useFakeTimers();
  fakeDom();
});
afterEach(() => {
  motion.setPref(false);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const SECOND: Pool = { ...pool, id: 'relics', system: 'relics', save: 'relicPull', seed: 'relicPull', ticket: undefined, ad: undefined, freeDaily: 0 };
const settle = (ms = 2000): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);

/** `free`: the day's free pull is still there. `offer`: what the ads say. */
function rig(o: { gems?: number; tickets?: number; free?: boolean; pity?: number; offer?: 'free' | 'ad' | null; pools?: readonly Pool[] } = {}) {
  const r = metaRig({ makers: { units: (h) => new UnitsSystem(h), recruit: (h) => new RecruitSystem(h, o.pools) } });
  Object.assign(r.save.meta, { gems: o.gems ?? 0, tickets: o.tickets ?? 0 });
  Object.assign(r.save.meta.pull, { pity: o.pity ?? 0, freeDay: o.free ? 0 : r.hub.clock.dayKey });
  let watched: ((ok: boolean) => void) | null = null;
  const ads = { offer: vi.fn(() => o.offer ?? null), watch: vi.fn((_: string, done: (ok: boolean) => void) => void (watched = done)) };
  const deps = { hub: r.hub, ads } as unknown as MetaDeps;
  const open = (id: 'recruit' | 'recruit.odds' = 'recruit', arg?: unknown) => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    const ctx = { id, body, foot, head, alive: true, close: vi.fn(), open: vi.fn(), toast: vi.fn(), sound: vi.fn() };
    const panel = panels(deps)[id]!() as MetaPanel;
    panel.build(ctx as unknown as PanelCtx, arg);
    const [one, ten] = foot.children as [FakeNode, FakeNode];
    return {
      ...ctx, ctx, panel, one, ten,
      cards: () => body.querySelectorAll('.m-flip'),
      up: () => body.querySelectorAll('.m-flip.up'),
      words: () => body.querySelector('.m-recruit-words')!.textContent,
      heard: () => ctx.sound.mock.calls.map((c) => c[0] as string),
    };
  };
  return Object.assign(r, { deps, ads, open, watched: (ok: boolean) => watched!(ok) });
}

describe('one at a time', () => {
  it('counts down to Monday where the free one is the week\'s', () => {
    const weekly: Pool = { ...SECOND, freeWeekly: 1 };
    const r = rig({ pools: [pool, weekly] }), p = r.open('recruit', 'relics');
    expect(p.body.querySelector('.m-clock')).toBeNull();
    p.cards()[0]!.click();
    expect(p.body.querySelector('.m-clock')!.textContent).toContain(clockText(r.hub.clock.left('week')));
  });

  it('is found by the shell, with the odds', () => {
    const book = PanelBook.found(rig().deps);
    expect([book.has('recruit'), book.has('recruit.odds')]).toEqual([true, true]);
  });

  it('turns the card tapped for the free pull, then waits for gems', async () => {
    const r = rig({ free: true, gems: E.one }), p = r.open();
    expect(p.cards().length).toBe(9);
    p.cards()[4]!.click();
    expect(r.save.meta.pull.n).toBe(1); // in the save before the card is up
    await settle();
    expect(p.cards().map((c) => c.classList.contains('up'))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => i === 4));
    p.cards()[0]!.click(); // gems are never spent by a card
    await settle();
    expect([r.save.meta.pull.n, r.save.meta.gems, p.up().length]).toEqual([1, E.one, 1]);
  });

  it('turns cards for tickets as fast as they are tapped, one ticket each', async () => {
    const r = rig({ tickets: 3 }), p = r.open();
    for (const i of [0, 1, 2, 3]) {
      p.cards()[i]!.click();
      await Promise.resolve();
      await Promise.resolve();
    }
    await settle();
    expect([r.save.meta.tickets, r.save.meta.pull.n, p.up().length]).toEqual([0, 3, 3]);
  });

  it('takes gems at the button and lets the player choose the card', async () => {
    const r = rig({ gems: E.one * 2 }), p = r.open();
    p.one.click();
    await settle();
    expect([r.save.meta.gems, p.up().length, p.body.querySelectorAll('.m-deal.open').length, p.ten.disabled]).toEqual([E.one, 0, 1, true]);
    p.cards()[7]!.click();
    await settle();
    expect([r.save.meta.gems, p.cards()[7]!.classList.contains('up'), p.ten.disabled]).toEqual([E.one, true, false]);
    p.one.click();
    p.one.click(); // pressed again it turns a card itself and pays nothing
    await settle();
    expect([r.save.meta.gems, r.save.meta.pull.n, p.up().length]).toEqual([0, 2, 2]);
  });

  it('deals anew once all nine lie open', async () => {
    const r = rig({ tickets: 12 }), p = r.open();
    for (let i = 0; i < 9; i++) {
      p.one.click();
      await settle();
    }
    expect([p.up().length, r.save.meta.tickets]).toEqual([9, 3]);
    p.one.click();
    await settle();
    expect([p.cards().length, p.up().length, r.save.meta.tickets]).toEqual([9, 1, 2]);
  });

  it('says what is missing and changes nothing without gems', async () => {
    const r = rig({ gems: E.one - 1 }), p = r.open(), was = JSON.stringify(r.save.meta.pull);
    p.one.click();
    p.ten.click();
    await settle();
    expect([p.toast.mock.calls.length, p.heard(), JSON.stringify(r.save.meta.pull), p.up().length]).toEqual([2, ['error', 'error'], was, 0]);
  });

  it('does not tell of the certain one before its card is up', async () => {
    const r = rig({ tickets: 1, pity: E.pity - 1 }), p = r.open(), before = p.words();
    p.cards()[0]!.click();
    expect(r.save.meta.pull.pity).toBe(0);
    expect(p.words()).toBe(before);
    await settle();
    expect(p.words()).toContain(String(E.pity));
    expect(p.up()[0]!.classList.contains('q3')).toBe(true);
    expect(p.heard()).toEqual(['tap', 'legend']);
  });

  it('shows the crowns a troop at the top level gives', async () => {
    const r = rig({ tickets: 1, pity: E.pity - 1 });
    r.save.meta.unitLv.fill(UNIT_LV_MAX);
    const crowns = r.save.meta.crowns, p = r.open();
    p.one.click();
    await settle();
    const got = r.save.meta.crowns - crowns;
    expect(got).toBeGreaterThan(0);
    expect(p.up()[0]!.textContent).toContain(`+${got} `);
  });
});

describe('ten at once', () => {
  it('turns them all, the best last', async () => {
    const r = rig({ gems: E.ten, pity: E.pity - 3 }), p = r.open();
    p.ten.click();
    expect([r.save.meta.gems, r.save.meta.pull.n]).toEqual([0, TEN]);
    await settle();
    expect(p.up().length).toBe(TEN);
    expect(p.cards()[9]!.classList.contains('q3')).toBe(true);
    expect(p.heard()[0]).toBe('coin');
  });

  it('is laid open by a tap, with one sound, and a hasty second press buys nothing', async () => {
    const r = rig({ gems: E.ten * 2, pity: E.pity - 3 }), p = r.open();
    p.ten.click();
    p.ten.click();
    await vi.advanceTimersByTimeAsync(5);
    expect([p.up().length, r.save.meta.gems]).toEqual([TEN, E.ten]);
    await settle();
    expect(p.heard().filter((c) => c === 'legend').length).toBe(1);
    expect([p.up().length, r.save.meta.pull.n]).toEqual([TEN, TEN]);
  });

  it('is laid open at once with less motion', async () => {
    motion.setPref(true);
    const r = rig({ gems: E.ten }), p = r.open();
    p.ten.click();
    await vi.advanceTimersByTimeAsync(5);
    expect(p.up().length).toBe(TEN);
  });

  it('stays on the table while tickets are left, and the next pull deals anew', async () => {
    const r = rig({ tickets: TEN + 2 }), p = r.open();
    p.ten.click();
    await settle();
    expect(p.up().length).toBe(TEN);
    p.one.click();
    await settle();
    expect([p.cards().length, p.up().length, r.save.meta.tickets]).toEqual([9, 1, 1]);
    expect(p.heard()).not.toContain('coin');
  });
});

describe('the ad, the pools, the odds', () => {
  it('gives one card for the ad watched, and none for one broken off', async () => {
    const r = rig({ offer: 'ad' }), p = r.open(), ad = p.body.querySelector('.m-recruit-slot .mbtn')!;
    ad.click();
    r.watched(false);
    expect(r.save.meta.pull.n).toBe(0);
    ad.click();
    r.watched(true);
    p.cards()[2]!.click();
    await settle();
    expect([r.save.meta.pull.n, p.up().length]).toEqual([1, 1]);
  });

  it('has no switcher with one pool, and one with two', async () => {
    expect(rig({ pools: [pool] }).open().body.querySelectorAll('.m-tabs').length).toBe(0);
    const r = rig({ pools: [pool, SECOND], gems: E.one }), p = r.open('recruit', 'relics');
    expect(p.body.querySelectorAll('.tab').length).toBe(2);
    p.one.click();
    await settle();
    expect([r.save.meta.relicPull.n, r.save.meta.pull.n]).toEqual([1, 0]);
    p.panel.drop!();
  });

  it('lets go of the bus when it is closed', () => {
    const r = rig(), p = r.open();
    p.panel.drop!();
    r.ads.offer.mockClear();
    r.hub.wallet.grant({ k: 'gems', n: 5 }, 'test');
    expect(r.ads.offer).not.toHaveBeenCalled();
  });

  it('writes the odds out of the table: every rarity, every troop, the cards, the real share', () => {
    const p = rig().open('recruit.odds', 'units');
    const heads = p.body.querySelectorAll('h3 b').map((x) => x.textContent), lines = p.body.querySelectorAll('.m-recruit-lot li');
    expect(heads).toEqual(E.odds.map((o) => percent(o / 100)));
    expect(lines.length).toBe(UNIT_KEYS.length);
    pool.lots.forEach((lot, i) => {
      const own = p.body.querySelectorAll('.m-recruit-lot')[i]!.querySelectorAll('li');
      for (const li of own) expect(li.textContent).toContain(`×${E.cards[i]}${percent(E.odds[i]! / 100 / lot.prizes.length)}`);
    });
    const rules = p.body.querySelectorAll('.m-recruit-rules li').map((x) => x.textContent).join(' ');
    expect(rules).toContain(String(E.pity));
    expect(rules).toContain(percent(realShare(pool)));
    expect(rules).not.toMatch(/[{}]/);
  });

  it('opens on a fresh save without an error', () => {
    const r = rig();
    r.save = freshSave();
    expect(() => r.open()).not.toThrow();
  });
});
