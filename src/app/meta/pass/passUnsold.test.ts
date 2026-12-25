import { describe, expect, it } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { DAY, metaRig } from '../../../test/metaRig';
import { PASS_ECONOMY as P } from '../core/economy/pass';
import type { Reward } from '../core/reward';
import type { ShopSystem } from '../shop/shop';
import { PassBook } from './PassBook';

const of = (list: readonly Reward[], k: string): number => list.filter((r) => r.k === k).reduce((n, r) => n + r.n, 0);
const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);

describe('the season\'s skin where nothing is sold (D695)', () => {
  /** Payments the host does not have. */
  const none = (): FakePayments => Object.assign(new FakePayments(), { supported: false });
  const skins = (list: readonly Reward[]): number => of(list, 'skin');
  const last = (o: { payments?: FakePayments; settled?: () => boolean } = {}) => {
    // no tasks and no shop: the activity is what the test says
    const rig = metaRig({ level: 5, ...o, makers: { tasks: () => ({ id: 'tasks' }), shop: () => ({ id: 'shop' }) as unknown as ShopSystem } });
    rig.hub.start();
    const t = Object.assign(rig, { sys: rig.hub.registry.get('pass'), pass: () => rig.save.meta.pass });
    t.pass().xp = P.levels * P.activity;
    return t;
  };

  it('is on the last level of the free side, beside what is there anyway, once', () => {
    const t = last({ payments: none() }), book = t.sys.book(), list = book.reward('free', P.levels);
    expect(list.map((r) => [r.k, r.n])).toEqual([['ticket', 2], ['gems', 50], ['skin', 1]]);
    expect(list[2]!.id).toBe(new PassBook(t.save, true).reward('paid', P.levels).find((r) => r.k === 'skin')!.id);
    expect(range(1, P.levels - 1).some((lv) => skins(book.reward('free', lv)))).toBe(false);
    expect([skins(t.sys.claim('free', P.levels)), t.sys.claim('free', P.levels)]).toEqual([1, []]);
  });

  it('comes with the season\'s end for who left it there', () => {
    const t = last({ payments: none() }), given = t.hear('grant');
    t.at += 30 * DAY; // from the middle of November into December
    t.hub.look();
    expect(given.filter((g) => g.from === 'pass').map((g) => skins(g.items))).toEqual([1]);
  });

  it('is on the paid side only where the pass is sold, and where the host has not answered yet', () => {
    for (const o of [{ payments: new FakePayments() }, { settled: () => false, payments: new FakePayments() }, { settled: () => false, payments: none() }]) {
      const book = last(o).sys.book();
      expect([skins(book.reward('free', P.levels)), skins(book.reward('paid', P.levels))]).toEqual([0, 1]);
    }
  });

  it('is not there twice for who holds a pass bought elsewhere', () => {
    const t = last({ payments: none() });
    t.pass().tier = 1;
    expect(skins(t.sys.claimAll())).toBe(1);
  });
});
