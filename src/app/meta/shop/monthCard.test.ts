// The month card and the device's clock: what a wrong date does to its days and to the gems of a day.
// The rest of the card's rules are in shop.test.ts.

import { describe, expect, it } from 'vitest';
import { DAY, metaRig } from '../../../test/metaRig';
import { ShopSystem } from './shop';

function rig() {
  const r = metaRig({ makers: { shop: (h) => new ShopSystem(h) } });
  r.hub.start();
  const next = (days = 1): void => {
    r.at += days * DAY;
    r.hub.look();
  };
  return Object.assign(r, { shop: r.hub.registry.get('shop'), next, meta: () => r.save.meta, now: () => r.hub.clock.moment() });
}

describe('the month card and a wrong clock', () => {
  it('keeps every day it had left through a clock that read 2020 once', () => {
    const r = rig(), { day } = r.now(), { at } = r;
    r.meta().pay.card = day + 24;
    expect(r.shop.card.left(day)).toBe(25);
    r.at = Date.UTC(2020, 0, 1);
    r.hub.look();
    expect(r.shop.card.left(r.now().day)).toBe(25);
    r.at = at;
    r.hub.look();
    expect([r.now().day, r.shop.card.left(r.now().day)]).toEqual([day, 25]);
  });

  it('gives a day\'s gems once, also when the clock is put back and walked through the days again', () => {
    const r = rig(), { day } = r.now();
    r.meta().pay.card = day + 24;
    const claims = (): number => (r.shop.card.claim() ? 1 : 0);
    let got = claims();
    for (let i = 0; i < 5; i++) {
      r.next();
      got += claims();
    }
    expect(got).toBe(6);
    r.next(-5);
    for (let i = 0; i < 5; i++) {
      got += claims();
      r.next();
    }
    got += claims();
    expect([got, r.now().day, r.hub.dots('shop')]).toEqual([6, day + 5, 0]);
    r.next();
    expect(claims()).toBe(1);
  });
});
