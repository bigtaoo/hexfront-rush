import { describe, expect, it } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { DAY, grownSave, metaRig, NOON } from '../../../test/metaRig';
import { freshSave, type Save } from '../../save';
import { META_STATE } from '../core/metaState';
import { PASS_ECONOMY as P } from '../core/economy/pass';
import { xpAt } from '../core/economy/commander';
import { SHOP_ECONOMY } from '../core/economy/shop';
import type { Reward } from '../core/reward';
import type { ShopSystem } from '../shop/shop';
import { PassBook } from './PassBook';
import { PASS_CENTS, PASS_FRAME } from './PassDeal';

const MONTH = 30 * DAY; // from the middle of November into December
const SEASON = (2026 - 1970) * 12 + 10;

const start = (o: { save?: Save; level?: number; at?: number; payments?: FakePayments; settled?: () => boolean } = {}) => {
  const pay = o.payments ?? new FakePayments();
  // no tasks and no shop: the activity is what the test says, and nothing else comes up on the home page
  const rig = metaRig({ level: 3, ...o, payments: pay, makers: { tasks: () => ({ id: 'tasks' }), shop: () => ({ id: 'shop' }) as unknown as ShopSystem } });
  rig.hub.start();
  const sys = rig.hub.registry.get('pass');
  return Object.assign(rig, {
    pay, sys,
    act: (n: number) => rig.hub.bus.emit('activity', { n }),
    month: () => {
      rig.at += MONTH;
      rig.hub.look();
    },
    pass: () => rig.save.meta.pass,
    dots: () => rig.hub.dots('pass'),
    greets: () => rig.hub.registry.greets(rig.save, rig.hub.clock.moment()),
  });
};
const of = (list: readonly Reward[], k: string): number => list.filter((r) => r.k === k).reduce((n, r) => n + r.n, 0);
const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);

describe('levels', () => {
  it('come from activity alone, are said one by one, and end at the last', () => {
    const t = start(), ups = t.hear('passUp');
    t.act(79);
    expect(t.sys.book().level).toBe(0);
    t.act(1);
    t.act(170);
    expect(ups.map((e) => e.lv)).toEqual([1, 2, 3]);
    expect(t.sys.book().into).toBe(10);
    t.act(1e6);
    expect(t.sys.book().level).toBe(30);
    expect(t.pass().xp).toBe(2400);
    expect(ups).toHaveLength(30);
    const { writes } = t;
    t.act(50);
    for (const n of [0, -5, 1.5, NaN, Infinity]) t.act(n);
    expect(t.writes).toBe(writes);
  });

  it('do not grow before the pass is open', () => {
    const save = grownSave();
    save.meta.xp = xpAt(4);
    const t = start({ save });
    t.act(500);
    expect(t.pass().xp).toBe(0);
    expect(t.sys.claimAll()).toEqual([]);
  });

  it('nothing at all happens in a build without the pass', () => {
    for (const level of [0, 2]) {
      const t = start({ level }), before = JSON.stringify(t.save.meta.pass);
      t.act(800);
      t.month();
      expect(JSON.stringify(t.save.meta.pass)).toBe(before);
      expect(t.dots()).toBe(0);
      expect(Object.keys(t.save.meta.seen).filter((k) => k.startsWith('pass'))).toEqual([]);
    }
  });
});

describe('rewards', () => {
  it('are what the track shows, once each', () => {
    const t = start(), said = t.hear('passClaim');
    t.act(3 * 80);
    expect(t.dots()).toBe(3);
    for (const lv of [1, 2, 3]) {
      const shown = t.sys.book().reward('free', lv);
      expect(t.sys.claim('free', lv)).toEqual(shown);
      expect(t.sys.claim('free', lv)).toEqual([]);
    }
    expect(t.sys.claim('free', 4)).toEqual([]);
    expect(t.sys.claim('paid', 1)).toEqual([]);
    expect(t.sys.claimAll()).toEqual([]);
    expect(t.dots()).toBe(0);
    expect(said).toEqual([1, 2, 3].map((lv) => ({ lv, track: 'free' })));
    expect(t.sent.filter(([n]) => n === 'reward_grant').map(([, d]) => d!.from)).toEqual(['pass', 'pass', 'pass']);
  });

  it('are taken together in one write', () => {
    const t = start();
    t.act(30 * 80);
    const { writes } = t, got = t.sys.claimAll();
    expect(t.writes).toBe(writes + 1);
    expect(of(got, 'gems')).toBe(6 * 50);
    expect(of(got, 'ticket')).toBe(6);
    expect(t.pass().free).toEqual(range(1, 30));
    expect(t.pass().paid).toEqual([]);
  });

  it('every one of them is a thing the wallet takes', () => {
    const t = start(), book = t.sys.book();
    for (const track of ['free', 'paid', 'top'] as const) {
      const [from, to] = PassBook.span(track);
      for (const lv of range(from, to)) {
        const list = book.reward(track, lv);
        expect(list.length).toBeGreaterThan(0);
        expect(t.hub.wallet.grant(list, 'pass')).toHaveLength(list.length);
      }
    }
  });

  it('no castle skin is sold while none can be put on: gems of their own instead', () => {
    const { save } = start(), list = new PassBook(save).reward('paid', 30);
    expect(list.some((r) => r.k === 'skin')).toBe(false);
    expect(of(list, 'gems')).toBe(50 + P.skinGems);
  });

  it('with skins there it is the season\'s own, another one each of three seasons', () => {
    const { save } = start(), skins = [0, 1, 2, 3].map((n) => {
      save.meta.pass.season = 680 + n;
      const list = new PassBook(save, true).reward('paid', 30);
      expect(of(list, 'gems')).toBe(50);
      return list.find((r) => r.k === 'skin')!;
    });
    expect(skins.every((r) => r.n === 1)).toBe(true);
    expect(new Set(skins.map((r) => r.id)).size).toBe(3);
    expect(skins[3]!.id).toBe(skins[0]!.id);
  });

  it('gives eggs in place of crowns to who has mounts, on every row, and to nobody else', () => {
    const { save } = start();
    for (const [track, lv] of [['free', 4], ['paid', 9], ['top', P.levels + 4]] as const) {
      const kinds = (mounts: boolean) => new PassBook(save, false, mounts).reward(track, lv).map((r) => r.k);
      expect(kinds(false)).not.toContain('egg');
      expect(kinds(true)).toContain('egg');
      expect(kinds(true).length).toBe(kinds(false).length);
    }
  });

  it('and gems again once no star is left for one more copy', () => {
    const { save } = start(), [r] = new PassBook(save, true).reward('paid', 30).filter((x) => x.k === 'skin');
    save.meta.skins.stars[r!.id!] = 1;
    save.meta.skins.spare[r!.id!] = 1;
    expect(new PassBook(save, true).reward('paid', 30).some((x) => x.k === 'skin')).toBe(true);
    save.meta.skins.spare[r!.id!] = 2;
    const list = new PassBook(save, true).reward('paid', 30);
    expect(list.some((x) => x.k === 'skin')).toBe(false);
    expect(of(list, 'gems')).toBe(50 + P.skinGems);
  });
});

describe('what is bought', () => {
  it('the advanced pass opens every level reached already', async () => {
    const t = start();
    t.act(7 * 80);
    t.sys.claimAll();
    expect(t.sys.deal.offers()).toEqual(['pass_gold', 'pass_king']);
    expect(await t.hub.till.buy('pass_gold')).toEqual([]);
    expect(t.sys.book().waits()).toEqual(range(1, 7).map((lv) => ({ track: 'paid', lv })));
    expect(t.sys.deal.offers()).toEqual(['pass_up']);
    expect(t.sys.claimAll().length).toBeGreaterThan(0);
    expect(t.dots()).toBe(0);
  });

  it('the supreme pass jumps ten levels, says them, and gives a frame that is worn', async () => {
    const t = start(), ups = t.hear('passUp');
    t.act(4 * 80 + 30);
    ups.length = 0;
    expect(await t.hub.till.buy('pass_king')).toEqual([{ k: 'frame', id: PASS_FRAME, n: 1 }]);
    expect(ups.map((e) => e.lv)).toEqual(range(5, 14));
    expect(t.sys.book().into).toBe(30);
    expect(t.save.meta.frame).toBe(PASS_FRAME);
    expect(t.sys.deal.offers()).toEqual([]);
  });

  it('loses no level of the jump, bought first or last, in one go or in two', async () => {
    const ends: unknown[] = [];
    for (const when of ['first', 'last', 'twice'] as const) {
      const t = start();
      if (when === 'first') await t.hub.till.buy('pass_king');
      t.act(30 * 80);
      if (when === 'last') await t.hub.till.buy('pass_king');
      if (when === 'twice') {
        await t.hub.till.buy('pass_gold');
        await t.hub.till.buy('pass_up');
      }
      t.act(500);
      expect(t.sys.book().level).toBe(40);
      t.sys.claimAll();
      expect(t.pass().top).toEqual(range(31, 40));
      ends.push({ ...t.pass(), gems: t.save.meta.gems, crowns: t.save.meta.crowns, frames: t.save.meta.frames });
    }
    expect(ends[1]).toEqual(ends[0]);
    expect(ends[2]).toEqual(ends[0]);
  });

  it('a second season’s supreme pass pays for the frame owned already', async () => {
    const t = start();
    await t.hub.till.buy('pass_king');
    t.month();
    expect(t.sys.deal.frame()).toEqual({ k: 'gems', n: P.frameGems });
    expect(await t.hub.till.buy('pass_king')).toEqual([{ k: 'gems', n: P.frameGems }]);
    expect(t.pass().tier).toBe(2);
  });

  it('is only what the player can still use: no pass twice, no step up from nothing', async () => {
    const t = start();
    const tries = async () => {
      const got = [];
      for (const id of ['pass_gold', 'pass_king', 'pass_up']) got.push([id, await t.hub.till.buy(id)]);
      return got;
    };
    expect(await t.hub.till.buy('pass_up')).toBeNull();
    await t.hub.till.buy('pass_gold');
    expect(await t.hub.till.buy('pass_gold')).toBeNull();
    expect(await t.hub.till.buy('pass_king')).toBeNull();
    expect(await t.hub.till.buy('pass_up')).not.toBeNull();
    expect(await tries()).toEqual([['pass_gold', null], ['pass_king', null], ['pass_up', null]]);
    expect(t.save.meta.pay.n).toBe(2);
    // the page stayed open into the next month and nobody looked: it is on sale again
    t.at += MONTH;
    expect(await t.hub.till.buy('pass_gold')).not.toBeNull();
    expect(t.pass()).toMatchObject({ season: SEASON + 1, tier: 1 });
  });

  it('a refused purchase changes nothing', async () => {
    const t = start(), before = JSON.stringify(t.save);
    t.pay.refuse = true;
    for (const id of ['pass_gold', 'pass_king', 'fund_growth', 'fund_tier']) expect(await t.hub.till.buy(id)).toBeNull();
    expect(JSON.stringify(t.save)).toBe(before);
  });

  it('one the host cannot let go of is given once, and not again on the next page', async () => {
    const t = start();
    t.pay.stuck = true;
    await t.hub.till.buy('pass_king');
    expect(t.pay.open).toHaveLength(1);
    const xp = t.pass().xp, { gems } = t.save.meta;
    const again = start({ save: JSON.parse(t.disk) as Save, payments: t.pay });
    await again.hub.till.restore();
    expect(again.pass()).toMatchObject({ tier: 2, xp });
    expect(again.save.meta.gems).toBe(gems);
    t.pay.stuck = false;
    await again.hub.till.restore();
    expect(t.pay.open).toHaveLength(0);
  });

  it('money arriving when there is nothing left to open comes as the gems it would have bought', async () => {
    const pack = (cents: number): number => SHOP_ECONOMY.gems.find((x) => x.cents === cents)!.gems;
    const arrive = async (tier: number, id: string) => {
      const pay = new FakePayments(), save = grownSave();
      Object.assign(save.meta.pass, { season: SEASON, tier });
      save.meta.frames = [PASS_FRAME];
      await pay.buy(id);
      const t = start({ save, payments: pay });
      await t.hub.till.restore();
      return [t.pass().tier, t.save.meta.gems, t.pass().xp];
    };
    expect(await arrive(0, 'pass_up')).toEqual([1, 0, 0]);
    expect(await arrive(1, 'pass_up')).toEqual([2, P.frameGems, 800]);
    expect(await arrive(2, 'pass_up')).toEqual([2, pack(499), 0]);
    expect(await arrive(1, 'pass_gold')).toEqual([1, pack(499), 0]);
    expect(await arrive(2, 'pass_gold')).toEqual([2, pack(499), 0]);
    expect(await arrive(1, 'pass_king')).toEqual([2, P.frameGems + pack(499), 800]);
    expect(await arrive(2, 'pass_king')).toEqual([2, pack(999), 0]);
    expect(PASS_CENTS.pass_up + PASS_CENTS.pass_gold).toBe(PASS_CENTS.pass_king);
  });

  it('paid for in one season and delivered in the next, it opens the new one', async () => {
    const pay = new FakePayments();
    await pay.buy('pass_king');
    const save = grownSave();
    Object.assign(save.meta.pass, { season: SEASON - 1, xp: 160, free: [1] });
    const t = start({ save, payments: pay });
    await t.hub.till.restore();
    expect(t.pass()).toMatchObject({ season: SEASON, tier: 2, xp: 800, free: [], paid: [] });
  });
});

describe('the turn of the season', () => {
  it('pays what was reached and not taken, then starts at nothing, once', async () => {
    const t = start(), said = t.hear('passClaim');
    await t.hub.till.buy('pass_gold');
    t.act(5 * 80);
    t.sys.claim('free', 1);
    t.sys.claim('paid', 5);
    said.length = 0;
    const owed = t.sys.book().waits(), { gems } = t.save.meta;
    expect(owed).toHaveLength(8);
    t.month();
    expect(t.pass()).toEqual({ season: SEASON + 1, xp: 0, tier: 0, free: [], paid: [], top: [] });
    expect(t.save.meta.gems).toBe(gems + 50); // the free side's fifth level
    expect(said).toEqual(owed);
    const { writes } = t;
    t.hub.look();
    t.sys.look();
    expect(t.sys.claimAll()).toEqual([]);
    expect(t.writes).toBe(writes);
    expect(t.dots()).toBe(0);
  });

  it('greets once with what the last one gave', () => {
    const t = start();
    expect(t.greets()).toBeNull(); // the first season ever has nothing behind it
    expect(t.sys.ended()).toBeNull();
    t.act(5 * 80);
    t.month();
    expect(t.greets()).toBe('pass.season');
    expect(t.sys.ended()).toMatchObject({ season: SEASON, tier: 0, xp: 400 });
    expect(of(t.sys.ended()!.gifts, 'gems')).toBe(50);
    // closing the page before it was read keeps it
    const next = start({ save: JSON.parse(t.disk) as Save, at: t.at });
    expect(next.sys.ended()!.gifts).toEqual(t.sys.ended()!.gifts);
    t.sys.seasonSeen();
    expect(t.greets()).toBeNull();
    expect(t.sys.ended()).toBeNull();
    expect(Object.keys(t.save.meta.seen).filter((k) => k.startsWith('pass.gift'))).toEqual([]);
    const { writes } = t;
    t.sys.seasonSeen();
    expect(t.writes).toBe(writes);
    t.month();
    expect(t.greets()).toBe('pass.season');
  });

  it('is noticed by activity too, before it counts', () => {
    const t = start();
    t.act(400);
    t.at += MONTH; // the page stayed open over midnight and nobody looked
    expect(t.dots()).toBe(0);
    t.act(30);
    expect(t.pass()).toMatchObject({ season: SEASON + 1, xp: 30 });
  });

  it('tells a player without the pass nothing', () => {
    const save = grownSave();
    save.meta.xp = xpAt(3);
    const t = start({ save });
    t.month();
    save.meta.xp = xpAt(9);
    expect(t.greets()).toBeNull();
  });

  it('a clock that ran ahead and was put right does not cost the pass that was paid for', async () => {
    const t = start();
    await t.hub.till.buy('pass_king');
    t.act(3 * 80);
    t.month();
    expect(t.pass().tier).toBe(0);
    t.at -= MONTH;
    t.hub.look();
    t.sys.look();
    expect(t.pass()).toMatchObject({ season: SEASON, tier: 2, xp: 800 + 240 });
    expect(t.sys.claimAll()).toEqual([]);
    expect(t.greets()).toBeNull();
    t.act(80);
    expect(t.dots()).toBe(2);
    t.month();
    expect(t.pass().tier).toBe(0);
    expect(t.greets()).toBe('pass.season');
  });

  it('a clock put back into the month before changes nothing of a pass played on, and pays nothing', async () => {
    const t = start();
    t.act(4 * 80);
    t.at = Date.UTC(2026, 11, 3, 12);
    t.hub.look();
    t.sys.seasonSeen();
    await t.hub.till.buy('pass_silver');
    t.act(5 * 80);
    t.sys.claim('free', 1);
    t.sys.claim('free', 2);
    const was = JSON.stringify([t.pass(), t.save.meta.gems, t.save.meta.crowns]), grants = t.hear('grant');
    for (const at of [Date.UTC(2026, 10, 18), Date.UTC(2026, 10, 30, 12), Date.UTC(2026, 11, 3, 12)]) {
      t.at = at;
      t.hub.look();
      t.sys.look();
      expect(JSON.stringify([t.pass(), t.save.meta.gems, t.save.meta.crowns])).toBe(was);
    }
    expect(grants).toEqual([]);
    expect(t.greets()).toBeNull();
  });

  it('a clock moved to and fro over the turn of a pass not yet played on pays its end once', () => {
    const t = start(), DEC = Date.UTC(2026, 11, 3, 12);
    t.act(4 * 80);
    const grants = t.hear('grant');
    t.at = DEC;
    t.hub.look();
    t.sys.look();
    const paid = grants.length, { gems, crowns } = t.save.meta;
    expect(paid).toBeGreaterThan(0);
    for (let i = 0; i < 3; i++) {
      t.at = Date.UTC(2026, 10, 18);
      t.hub.look();
      t.sys.look();
      expect([t.pass().xp, t.sys.claimAll()]).toEqual([320, []]); // November as it was, all of it taken
      t.at = DEC;
      t.hub.look();
      t.sys.look();
      expect(t.pass()).toMatchObject({ xp: 0, tier: 0, free: [] });
    }
    expect([grants.length, t.save.meta.gems, t.save.meta.crowns]).toEqual([paid, gems, crowns]);
  });
});

describe('the funds', () => {
  it('pay the steps reached before the purchase, once, and are bought once', async () => {
    const t = start(), at = SHOP_ECONOMY.growth.at;
    expect(t.sys.funds.claim('growth')).toEqual([]);
    expect(t.sys.funds.state('growth', 0)).toBe('shut');
    expect(await t.hub.till.buy('fund_growth')).toEqual([]);
    expect(await t.hub.till.buy('fund_growth')).toBeNull();
    const steps = at.filter((lv) => lv <= 20).length;
    expect(t.dots()).toBe(steps);
    expect(t.sys.funds.claim('growth', 0)).toEqual([{ k: 'gems', n: 300 }]);
    expect(t.sys.funds.claim('growth', 0)).toEqual([]);
    expect(of(t.sys.funds.claim('growth'), 'gems')).toBe(500 + 700 + 1000);
    expect(t.dots()).toBe(0);
    t.save.meta.xp = xpAt(30);
    expect(t.sys.funds.waits('growth')).toEqual([4, 5]);
    t.sys.funds.claim('growth');
    expect(t.sys.funds.done('growth')).toBe(true);
    expect(t.save.meta.gems).toBe(t.sys.funds.total('growth'));
    expect(t.sent.filter(([n]) => n === 'reward_grant').every(([, d]) => d!.from === 'fund')).toBe(true);
  });

  it('the tier fund goes by the best tier ever, not the present one', async () => {
    const t = start();
    Object.assign(t.save.meta.arena, { rank: 2, best: 7 });
    await t.hub.till.buy('fund_tier');
    expect(t.sys.funds.waits('tier')).toEqual([0, 1]);
    expect(t.save.meta.pay.funds).toBe(2);
    t.month();
    expect(t.sys.funds.waits('tier')).toEqual([0, 1]);
  });

  it('a save that lost its fund is given it again', async () => {
    const t = start();
    await t.hub.till.buy('fund_growth');
    const next = start({ payments: t.pay });
    await next.hub.till.restore();
    expect(next.sys.funds.owns('growth')).toBe(true);
  });
});

describe('a save with nonsense in it', () => {
  it('neither breaks nor pays', () => {
    const save = freshSave();
    save.tutorialDone = true;
    save.meta = META_STATE.clean({
      ...grownSave().meta,
      pass: { season: 'x', xp: 1e15, tier: 9, free: [-1, 2.5, 'a', 999, 3], paid: null, top: {} },
      pay: { funds: 1, growth: [77, -1], tier: 'no' },
      seen: { 'pass.last.season': 5, 'pass.last.tier': 88, 'pass.gift.nothing': 4, 'pass.gift.card_x': 2, 'pass.gift.gems': 3 },
    });
    const t = start({ save });
    t.act(100);
    t.month();
    expect(t.sys.ended()!.gifts.every((r) => r.n > 0)).toBe(true);
    expect(t.greets()).toBe('pass.season');
    expect(t.sys.claim('top', 31)).toEqual([]);
    for (const lv of [0, -1, 1.5, 31, NaN]) expect(t.sys.claim('free', lv)).toEqual([]);
  });
});

it('the clock the tests start from is in the season they think', () => {
  const t = start();
  expect(t.at).toBe(NOON);
  expect(t.hub.clock.season).toBe(SEASON);
});
