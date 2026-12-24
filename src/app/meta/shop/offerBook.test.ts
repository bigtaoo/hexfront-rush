// The limited offers: who sees which, what comes up by itself, and what is over. How each begins is in
// shop.test.ts.

import { describe, expect, it } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { DAY, grownSave, metaRig, type RigOptions } from '../../../test/metaRig';
import { xpAt } from '../core/economy/commander';
import { SHOP_ECONOMY as E } from '../core/economy/shop';
import type { MatchDone } from '../core/metaBus';
import { UnitsSystem } from '../units/units';
import { ShopSystem } from './shop';

const HOUR = 3600000;
const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

/** A player of `level` with `loots` matches, `days` after their first day; -1: it is not counted yet,
 *  null: they played before it was counted. */
async function rig(o: RigOptions & { level?: number; loots?: number; days?: number | null } = {}) {
  const { level = 20, loots = E.offer.matches, days = 0, ...rest } = o, save = o.save ?? grownSave();
  if (!o.save) {
    save.meta.xp = xpAt(level);
    save.meta.loots = loots;
  }
  const r = metaRig({ payments: new FakePayments(), ...rest, level: 3, save, makers: { shop: (h) => new ShopSystem(h), units: (h) => new UnitsSystem(h) } });
  const today = r.hub.clock.moment().day;
  if (!o.save) save.firstDay = days === null ? -2 : days < 0 ? -1 : today - days;
  r.hub.start();
  await settle();
  const { offers } = r.hub.registry.get('shop');
  const look = async (ms = 0): Promise<void> => {
    r.at += ms;
    r.hub.look();
    await settle();
  };
  const lose = async (n = 3): Promise<void> => {
    for (let i = 0; i < n; i++) r.hub.bus.emit('match', { kind: { kind: 'quick' }, mode: 'quick', won: false, secs: 60, goals: 0, flips: 0, units: {}, builds: {}, events: [] } as unknown as MatchDone);
    await settle();
  };
  const now = () => r.hub.clock.moment();
  return Object.assign(r, { offers, shop: r.hub.registry.get('shop'), look, lose, now, standing: () => offers.standing(now().ms) });
}
const promoted = { rank: 3, big: true } as const;

describe('the offer of the week', () => {
  it('is for a commander of level 5, or from the second day on, however few the matches', async () => {
    const who = [
      [{ level: 4, loots: 30, days: 0 }, false], [{ level: 5, loots: 0, days: 0 }, true],
      [{ level: 1, loots: 0, days: 1 }, true], [{ level: 1, loots: 9, days: -1 }, false], [{ level: 1, loots: 9, days: null }, true],
    ] as const;
    for (const [of, stands] of who) {
      const r = await rig(of);
      expect([r.standing(), r.shop.greets(r.save, r.now())], JSON.stringify(of)).toEqual(stands ? [['week'], 'shop.offer'] : [[], null]);
    }
  });

  it('comes with the second day while the page is open', async () => {
    const r = await rig({ level: 1, loots: 0, days: 0 });
    expect(r.standing()).toEqual([]);
    await r.look(DAY);
    expect(r.standing()).toEqual(['week']);
  });

  it('leaves the others to the matches played, and none comes in the tutorial', async () => {
    const r = await rig({ loots: 0 });
    r.hub.bus.emit('promoted', promoted);
    expect(r.standing()).toEqual(['week']);
    r.save.tutorialDone = false;
    expect(r.standing()).toEqual([]);
  });
});

describe('what comes up by itself', () => {
  it('is never the supplies: they light the entry until they were looked at', async () => {
    const r = await rig();
    r.offers.seen('week');
    expect(r.offers.waits(r.now())).toBe(false);
    await r.lose();
    expect([r.standing(), r.offers.due(r.now()), r.shop.greets(r.save, r.now())]).toEqual([['supply', 'week'], null, null]);
    expect(r.offers.waits(r.now())).toBe(true);
    r.offers.seen('supply');
    expect(r.offers.waits(r.now())).toBe(false);
    // looked at, but not one of the times an offer came up by itself
    expect(r.save.meta.offers.pops).toBe(1);
    r.hub.bus.emit('promoted', promoted);
    expect(r.offers.due(r.now())).toBe('tier');
  });

  it('is counted anew on a new day, the page still open', async () => {
    const r = await rig();
    r.offers.seen('week');
    r.hub.bus.emit('promoted', promoted);
    r.offers.seen('tier');
    r.save.meta.offers.shown = {};
    expect(r.offers.due(r.now())).toBeNull();
    await r.look(DAY);
    expect(r.offers.due(r.now())).toBe('week');
  });
});

describe('an offer that was bought', () => {
  it('does not stand again when the clock goes back', async () => {
    const r = await rig();
    await r.look(5 * HOUR);
    expect(await r.shop.buy('offer_week')).toEqual(E.offer.gift);
    await r.look(-4 * HOUR);
    expect(r.standing()).toEqual([]);
    expect(await r.shop.buy('offer_week')).toBeNull();
    // nor on the next page
    const again = await rig({ save: r.save, at: r.at });
    expect([again.standing(), again.offers.ends(again.now().ms)]).toEqual([[], 0]);
  });

  it('comes again with its next run', async () => {
    const r = await rig();
    await r.shop.buy('offer_week');
    await r.look(7 * DAY);
    expect(r.standing()).toEqual(['week']);
    expect(await r.shop.buy('offer_week')).toEqual(E.offer.gift);
    expect(r.standing()).toEqual([]);
  });

  it('is not what the entry counts down to', async () => {
    const r = await rig();
    await r.lose();
    expect(r.offers.ends(r.now().ms)).toBe(r.now().ms + 24 * HOUR);
    await r.shop.buy('offer_supply');
    expect(r.offers.ends(r.now().ms)).toBe(r.offers.until('week'));
  });
});
