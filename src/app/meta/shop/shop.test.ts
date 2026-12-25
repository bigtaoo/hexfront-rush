import { describe, expect, it, vi } from 'vitest';
import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { FakePayments } from '../../../platform/fakePayments';
import { DAY, grownSave, metaRig, type RigOptions } from '../../../test/metaRig';
import { SAVE_KEY, loadSave, type Save } from '../../save';
import { FRAME } from '../core/frames';
import { META_STATE } from '../core/metaState';
import { SHOP_ECONOMY as E } from '../core/economy/shop';
import type { MatchDone } from '../core/metaBus';
import { PRODUCTS, type ProductId } from '../../../shared/products';
import { UnitsSystem } from '../units/units';
import { gemsWorth, timesWorth } from './goodsValue';
import { offerId, OFFERS } from './offerBook';
import { ShopSystem } from './shop';

const HOUR = 3600000;
const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

/** A shop with the host's prices heard; `ready`: a player who may be shown offers. */
async function rig(o: RigOptions & { ready?: boolean } = {}) {
  const pay = new FakePayments(PRODUCTS_AT);
  const save = o.save ?? grownSave();
  if (o.ready) save.meta.loots = E.offer.matches;
  const r = metaRig({ payments: pay, ...o, save, makers: { shop: (h) => new ShopSystem(h), units: (h) => new UnitsSystem(h) } });
  r.hub.start();
  await settle();
  const shop = r.hub.registry.get('shop');
  const fight = async (won: boolean, mode: MatchDone['mode'] = 'quick'): Promise<void> => {
    r.hub.bus.emit('match', { kind: { kind: 'quick' }, mode, won, secs: 60, goals: 0, flips: 0, units: {}, builds: {}, events: [] } as unknown as MatchDone);
    await settle();
  };
  const next = async (days = 1): Promise<void> => {
    r.at += days * DAY;
    r.hub.look();
    await settle();
  };
  return Object.assign(r, { pay, shop, fight, next, meta: () => r.save.meta, now: () => r.hub.clock.moment() });
}
const PRODUCTS_AT = (Object.keys(PRODUCTS) as Array<keyof typeof PRODUCTS>).map((id) => ({ id, price: `${id} €` }));
/** Troop `u` one card short of its next step, high enough for the pack of cards. */
function near(save: ReturnType<typeof grownSave>, r: Awaited<ReturnType<typeof rig>>, u: number, short = 1): void {
  save.meta.unitLv[u] = E.offer.cards.level;
  save.meta.cards[u] = r.hub.registry.get('units').next(u)!.cards - short;
}

describe('the shop\'s goods', () => {
  it('sells each for the host\'s price and gives what the table says', async () => {
    const r = await rig(), sent = r.sent;
    expect(r.shop.price('gems_1')).toBe('gems_1 €');
    expect(await r.shop.buy('gems_3')).toEqual([{ k: 'gems', n: 1100 }]);
    expect(await r.shop.buy('gems_3')).toEqual([{ k: 'gems', n: 550 }]);
    expect(await r.shop.buy('gems_4')).toEqual([{ k: 'gems', n: 2400 }]);
    expect(r.meta().pay.doubled).toEqual({ gems_3: true, gems_4: true });
    expect(r.meta().gems).toBe(1100 + 550 + 2400);
    expect(sent.filter(([n]) => n === 'purchase')).toHaveLength(3);
    expect(r.shop.late.waits).toBe(false);
  });

  it('gives the first pack once, with a legendary card and the frame, the same as it was shown', async () => {
    const r = await rig(), shown = r.shop.firstGift(), got = (await r.shop.buy('first_pack'))!;
    expect(got).toEqual(shown);
    expect(UNITS[UNIT_KEYS[got[0]!.id!]!].rarity).toBe(3);
    expect(got.find((x) => x.k === 'frame')).toEqual({ k: 'frame', id: FRAME.first, n: 1 });
    expect(r.meta().pay.first).toBe(true);
    expect(await r.shop.buy('first_pack')).toBeNull();
    expect(r.meta().gems).toBe(300);
  });

  it('puts everything a product shows into the save, for each of them', async () => {
    const { first, gems, card, offer: o } = E;
    const shows: Partial<Record<ProductId, readonly { k: string; n: number }[]>> = {
      first_pack: first.gift, month_card: [{ k: 'gems', n: card.now }],
      ...Object.fromEntries(gems.map((p, i) => [`gems_${i + 1}`, [{ k: 'gems', n: 2 * p.gems }]])),
      offer_week: o.gift, offer_tier: o.tier.gift, offer_supply: o.supply.gift, offer_cards: [...o.cards.gift, { k: 'card', n: o.cards.cards[0]! }],
    };
    expect([...Object.keys(shows), 'no_ads'].sort()).toEqual(Object.keys(PRODUCTS).filter((id) => !/^(pass|fund)_/.test(id)).sort());
    for (const id of Object.keys(shows) as ProductId[]) {
      const r = await rig(), sum = (row: readonly number[]): number => row.reduce((a, n) => a + n, 0);
      r.shop.offers.pick(UNIT_KEYS.findIndex((u) => UNITS[u].rarity === 0));
      // an offer is sold in its days only
      if (id.startsWith('offer_')) [r.meta().loots, r.meta().offers.until[id]] = [E.offer.matches, r.now().ms + HOUR];
      const has = (): Record<string, number> => {
        const m = r.meta();
        return { gems: m.gems, crowns: m.crowns, ticket: m.tickets, plans: m.plans, card: sum(m.cards), frame: m.frames.length };
      };
      const was = has(), want = { ...was };
      for (const { k, n } of shows[id]!) want[k] = want[k]! + n;
      await r.shop.buy(id);
      expect(has(), id).toEqual(want);
    }
  });

  it('puts the first pack\'s frame on, and leaves another one that is worn', async () => {
    const bare = await rig(), king = await rig();
    king.meta().frames = [FRAME.king];
    king.meta().frame = FRAME.king;
    for (const r of [bare, king]) await r.shop.buy('first_pack');
    expect([bare.meta().frame, king.meta().frame]).toEqual([FRAME.first, FRAME.king]);
    expect(king.meta().frames).toEqual([FRAME.king, FRAME.first]);
  });

  it('takes the ads away for good and gives nothing else', async () => {
    const r = await rig();
    expect(await r.shop.buy('no_ads')).toEqual([]);
    expect([r.meta().pay.noAds, r.hub.adFree]).toEqual([true, true]);
    expect(await r.shop.buy('no_ads')).toBeNull();
  });

  it('has no prices and sells nothing where the host takes no money, below the shop\'s phase, or behind its stage', async () => {
    const none = new FakePayments(PRODUCTS_AT);
    none.supported = false;
    const locked = grownSave();
    locked.stages = locked.stages.map(() => 0);
    for (const r of [await rig({ payments: none, ready: true }), await rig({ level: 2, ready: true }), await rig({ save: locked, ready: true })]) {
      expect(r.shop.price('gems_1')).toBeNull();
      expect(await r.shop.buy('gems_1')).toBeNull();
      expect([r.shop.greets(r.save, r.now()), r.shop.dots(r.save, r.now()), r.meta().pay.n]).toEqual([null, 0, 0]);
      expect(r.meta().offers.until).toEqual({});
    }
  });

  it('gives nothing for a refused purchase, and can be asked again', async () => {
    const r = await rig();
    r.pay.refuse = true;
    expect(await r.shop.buy('gems_1')).toBeNull();
    expect([r.meta().gems, r.meta().pay.doubled, r.shop.busy]).toEqual([0, {}, false]);
    r.pay.refuse = false;
    expect(await r.shop.buy('gems_1')).toEqual([{ k: 'gems', n: 200 }]);
  });

  it('opens one purchase at a time', async () => {
    const r = await rig(), one = r.shop.buy('gems_1');
    expect(r.shop.busy).toBe(true);
    expect(await r.shop.buy('gems_1')).toBeNull();
    expect(await one).toEqual([{ k: 'gems', n: 200 }]);
    expect(r.meta().pay.n).toBe(1);
  });

  it('gives a purchase the host never confirms once, not again at the next start', async () => {
    const r = await rig();
    r.pay.stuck = true;
    await r.shop.buy('gems_1');
    const before = r.meta().gems;
    await r.hub.till.restore();
    expect(r.meta().gems).toBe(before);
  });

  it('keeps what arrived late until it is shown, and shows it once', async () => {
    const r = await rig();
    // a pass is the pass system's, and shown like the rest
    r.hub.till.sell({ id: 'pass_gold', cents: 499, give: () => [] });
    r.pay.open.push({ id: 'gems_2', token: 'late-1' }, { id: 'no_ads', token: 'late-2' }, { id: 'pass_gold', token: 'late-3' });
    await r.hub.till.restore();
    await settle();
    expect(r.meta().gems).toBe(640);
    // what was bought at a button is not among them
    await r.shop.buy('gems_1');
    expect([r.shop.late.next(), r.shop.late.next(), r.shop.late.next()]).toEqual([{ id: 'gems_2', items: [{ k: 'gems', n: 640 }] }, { id: 'pass_gold', items: [] }, null]);
    expect(r.shop.late.waits).toBe(false);
  });
});

describe('the month card', () => {
  it('is none in a save that never had one, also before its first day is written down', async () => {
    const r = await rig(), other = grownSave();
    expect(other.meta.clock.day).toBe(-1);
    expect([r.hub.registry.perks(other).idleHours, r.hub.registry.dots('shop', other, r.hub.clock.moment())]).toEqual([0, 0]);
  });

  it('gives gems at once, then each day it is fetched, thirty times', async () => {
    const r = await rig();
    expect([r.shop.dots(r.save, r.now()), r.shop.card.claim()]).toEqual([0, null]);
    await r.shop.buy('month_card');
    expect(r.meta().gems).toBe(300);
    let days = 0;
    for (let i = 0; i < 35; i++, await r.next()) {
      if (r.shop.dots(r.save, r.now())) days++;
      const got = r.shop.card.claim();
      expect(r.shop.card.claim()).toBeNull();
      expect(r.shop.dots(r.save, r.now())).toBe(0);
      if (i < E.card.days) expect(got).toEqual([{ k: 'gems', n: 100 }]);
      else expect(got).toBeNull();
    }
    expect([days, r.meta().gems]).toEqual([30, 3300]);
  });

  it('puts a second card\'s days behind the first\'s, and holds no third', async () => {
    const r = await rig(), day = r.now().day;
    await r.shop.buy('month_card');
    await r.next(10);
    expect(r.shop.card.left(r.now().day)).toBe(20);
    await r.shop.buy('month_card');
    expect(r.meta().pay.card).toBe(day + 59);
    expect(r.shop.card.room(r.now().day)).toBe(false);
    await r.next(60);
    expect(r.shop.card.left(r.now().day)).toBe(0);
    await r.shop.buy('month_card');
    expect(r.shop.card.left(r.now().day)).toBe(30);
  });

  it('is not sold while two cards\' days are held, also not past the button', async () => {
    const r = await rig(), windows = vi.spyOn(r.pay, 'buy');
    await r.shop.buy('month_card');
    await r.shop.buy('month_card');
    expect(await r.shop.buy('month_card')).toBeNull();
    expect([r.shop.card.left(r.now().day), windows.mock.calls.length]).toEqual([60, 2]);
  });

  it('has sixty days left at the most after the clock went back too', async () => {
    const r = await rig({ ready: true });
    for (let i = 0; i < 2; i++) await r.shop.buy('month_card');
    const { day, ms } = r.now();
    META_STATE.rewind!(r.meta(), { ms: ms - 40 * DAY, day: day - 40, week: 0, season: 0 });
    expect(r.shop.card.left(day - 40)).toBe(60);
  });

  it('pays the days past sixty in gems when cards come late, each once', async () => {
    const r = await rig(), { days, now, daily } = E.card;
    r.meta().pay.card = r.now().day + 34;
    r.pay.stuck = true;
    r.pay.open.push({ id: 'month_card', token: 'late-1' }, { id: 'month_card', token: 'late-2' });
    await r.hub.till.restore();
    const over = 35 + 2 * days - 60;
    expect(over).toBe(35);
    expect([r.shop.card.left(r.now().day), r.meta().gems]).toEqual([60, 2 * now + over * daily]);
    expect(r.meta().pay.late.map((x) => x.items)).toEqual([
      [{ k: 'gems', n: now }, { k: 'gems', n: 5 * daily }],
      [{ k: 'gems', n: now }, { k: 'gems', n: 30 * daily }],
    ]);
    // the next page, over the save as it was written: nothing comes twice
    const again = await rig({ save: JSON.parse(r.disk) as Save, payments: r.pay });
    r.pay.stuck = false;
    await again.hub.till.restore();
    await again.hub.till.restore();
    expect([again.shop.card.left(again.now().day), again.meta().gems, r.pay.open]).toEqual([60, 2 * now + over * daily, []]);
  });

  it('lets the mine cart hold more on its days only', async () => {
    const r = await rig();
    expect(r.hub.perks().idleHours).toBe(0);
    await r.shop.buy('month_card');
    expect(r.hub.perks().idleHours).toBe(4);
    await r.next(29);
    expect(r.hub.perks().idleHours).toBe(4);
    await r.next();
    expect(r.hub.perks().idleHours).toBe(0);
  });
});

describe('gems for goods', () => {
  it('gives each a few times a day, and anew the next', async () => {
    const r = await rig(), { shop } = r;
    expect(shop.trade.buy('crowns')).toBeNull();
    r.meta().gems = 10000;
    for (let i = 0; i < 3; i++) expect(shop.trade.buy('crowns')).toEqual([E.trade.crowns.gift]);
    expect(shop.trade.buy('crowns')).toBeNull();
    expect(shop.trade.buy('plans')).toEqual([E.trade.plans.gift]);
    expect([r.meta().gems, r.meta().crowns, r.meta().plans]).toEqual([10000 - 240, 900, 6]);
    await r.next();
    expect([shop.trade.left('crowns', r.now().day), shop.trade.left('plans', r.now().day)]).toEqual([3, 3]);
    expect(shop.trade.buy('plans')).not.toBeNull();
    expect(shop.trade.left('crowns', r.now().day)).toBe(3);
  });

  it('works where the host takes no money', async () => {
    const none = new FakePayments();
    none.supported = false;
    const r = await rig({ payments: none });
    r.meta().gems = 60;
    expect(r.shop.trade.buy('plans')).not.toBeNull();
  });
});

describe('the limited offers', () => {
  it('are worth more than the gems of their price, by the tables', async () => {
    const r = await rig({ ready: true });
    for (const o of OFFERS) {
      const pack = E.gems.find((x) => x.cents === r.shop.offers.cents(o));
      expect(pack, o).toBeDefined();
      expect(r.shop.offers.cents(o)).toBeGreaterThanOrEqual(99);
      expect(r.shop.offers.cents(o)).toBeLessThanOrEqual(999);
      const x = r.shop.offers.times(o);
      expect(x, o).toBeGreaterThanOrEqual(1.8);
      expect(x * pack!.gems, o).toBeLessThanOrEqual(gemsWorth(r.shop.offers.gift(o)) + 1e-6);
    }
    expect(timesWorth(123, [{ k: 'gems', n: 5 }])).toBe(0);
  });

  it('do not come in the tutorial or a player\'s first matches', async () => {
    const r = await rig();
    r.save.tutorialDone = false;
    r.hub.bus.emit('promoted', { rank: 3, big: true });
    r.meta().loots = E.offer.matches - 2; // each match pays, and is counted (rewards.ts)
    await r.fight(false);
    expect([r.shop.offers.standing(r.now().ms), r.shop.greets(r.save, r.now())]).toEqual([[], null]);
    r.save.tutorialDone = true;
    r.meta().loots = E.offer.matches - 2;
    await r.fight(false);
    expect(r.shop.offers.standing(r.now().ms)).toEqual(['week']); // it waits for no matches (offerBook.test.ts)
    await r.fight(true);
    expect(r.shop.offers.standing(r.now().ms)).toEqual(['tier', 'week']);
  });

  it('bring the week\'s own once a week, until its three days or the week are over', async () => {
    // a Wednesday noon: three days are Saturday noon
    const r = await rig({ ready: true }), begun = r.now().ms;
    expect(r.shop.offers.until('week')).toBe(begun + 72 * HOUR);
    await r.next(3);
    expect(r.shop.offers.standing(r.now().ms)).toEqual([]);
    await r.next(1); // Sunday, the same week
    expect(r.shop.offers.standing(r.now().ms)).toEqual([]);
    await r.next(1);
    expect(r.shop.offers.standing(r.now().ms)).toEqual(['week']);
    // come back on a Sunday: it ends with the week
    await r.next(13);
    expect(r.shop.offers.until('week') - r.now().ms).toBe(12 * HOUR);
    await r.next(1);
    expect(r.shop.offers.until('week') - r.now().ms).toBe(72 * HOUR);
  });

  it('come up once a day each and twice a day at most', async () => {
    const r = await rig({ ready: true }), said = r.hear('offer');
    expect(r.shop.greets(r.save, r.now())).toBe('shop.offer');
    expect(r.shop.offers.due(r.now())).toBe('week');
    r.shop.offers.seen('week');
    expect(r.shop.greets(r.save, r.now())).toBeNull();
    r.hub.bus.emit('promoted', { rank: 3, big: true });
    expect(r.shop.offers.due(r.now())).toBe('tier');
    r.shop.offers.seen('tier');
    for (let i = 0; i < 3; i++) await r.fight(false);
    expect(r.shop.offers.standing(r.now().ms)).toEqual(['tier', 'supply', 'week']);
    expect(r.shop.offers.due(r.now())).toBeNull(); // twice was enough
    await r.next();
    expect(r.shop.offers.due(r.now())).toBe('week'); // another day, the page left or not
    expect(said.map((x) => `${x.id} ${x.act}`)).toEqual(['offer_week show', 'offer_tier show']);
    expect(r.sent.filter(([n]) => n === 'offer_show').map(([, d]) => d)).toEqual([{ id: 'offer_week', auto: true }, { id: 'offer_tier', auto: true }]);
  });

  it('are counted over a reload on the same day, and anew on another', async () => {
    const r = await rig({ ready: true });
    r.shop.offers.seen('week');
    r.hub.bus.emit('promoted', { rank: 3, big: true });
    r.shop.offers.seen('tier');
    r.meta().offers.shown = {};
    const again = await rig({ save: r.save });
    expect(again.shop.offers.due(again.now())).toBeNull();
    const morrow = await rig({ save: r.save, at: r.at + DAY });
    expect(morrow.shop.offers.due(morrow.now())).toBe('week');
  });

  it('bring the promotion\'s for a big tier never reached before', async () => {
    const r = await rig({ ready: true }), { offers } = r.shop;
    r.hub.bus.emit('promoted', { rank: 4, big: false });
    expect(offers.until('tier')).toBe(0);
    r.hub.bus.emit('promoted', { rank: 6, big: true });
    expect(offers.until('tier')).toBe(r.now().ms + 24 * HOUR);
    await r.next(2);
    for (const rank of [3, 6]) r.hub.bus.emit('promoted', { rank, big: true });
    expect(offers.standing(r.now().ms)).not.toContain('tier');
    r.hub.bus.emit('promoted', { rank: 9, big: true });
    expect(offers.standing(r.now().ms)).toContain('tier');
  });

  it('bring supplies after three losses in a row, and not again for three days', async () => {
    const r = await rig({ ready: true }), { offers } = r.shop;
    const lose = async (n: number): Promise<void> => {
      for (let i = 0; i < n; i++) await r.fight(false);
    };
    await lose(2);
    await r.fight(true);
    await lose(2);
    await r.fight(false, 'tutorial');
    expect(offers.until('supply')).toBe(0);
    await lose(1);
    const end = offers.until('supply');
    expect(end).toBe(r.now().ms + 24 * HOUR);
    await r.next(3);
    await lose(3);
    expect(offers.until('supply')).toBe(end);
    await r.next(1);
    await lose(1);
    expect(offers.until('supply')).toBeGreaterThan(end);
  });

  it('bring cards when a troop lacks a few, and let the player pick another', async () => {
    const r = await rig({ ready: true }), { offers } = r.shop;
    expect(offers.near()).toBeNull();
    near(r.save, r, 4);
    near(r.save, r, 2, 5);
    await r.fight(true);
    expect(offers.standing(r.now().ms)).toEqual(['cards', 'week']);
    expect([offers.near(), offers.picked()]).toEqual([4, 4]);
    offers.pick(7);
    const card = offers.cards(7);
    expect(card.n).toBe(E.offer.cards.cards[UNITS[UNIT_KEYS[7]!].rarity]);
    expect(await r.shop.buy('offer_cards')).toEqual([card, ...E.offer.cards.gift]);
    expect(offers.standing(r.now().ms)).toEqual(['week']);
    await r.next(6);
    expect(offers.standing(r.now().ms)).not.toContain('cards');
    await r.next(1);
    expect(offers.standing(r.now().ms)).toContain('cards');
  });

  it('keep the promotion\'s until the host has named its prices, also over a reload', async () => {
    const pay = new FakePayments(PRODUCTS_AT);
    const list = vi.spyOn(pay, 'catalog').mockResolvedValue([]);
    const r = await rig({ ready: true, payments: pay });
    r.hub.bus.emit('promoted', { rank: 6, big: true });
    r.hub.bus.emit('promoted', { rank: 6, big: true });
    expect(r.shop.offers.until('tier')).toBe(0);
    const again = await rig({ save: JSON.parse(r.disk) as Save, payments: pay, at: r.at + HOUR });
    expect(again.shop.offers.until('tier')).toBe(0);
    list.mockRestore();
    await again.fight(true);
    expect(again.shop.offers.until('tier')).toBe(again.now().ms + 24 * HOUR);
    // once: it neither begins anew nor comes back after its day
    await again.next(2);
    expect(again.shop.offers.standing(again.now().ms)).not.toContain('tier');
    again.hub.bus.emit('promoted', { rank: 6, big: true });
    expect(again.shop.offers.standing(again.now().ms)).not.toContain('tier');
  });

  it('keep the promotion\'s that came while nothing could be bought, was still too early, or the shop shut', async () => {
    let sure = true;
    const shut: Record<string, (r: Awaited<ReturnType<typeof rig>>, on: boolean) => void> = {
      till: (_, on) => void (sure = !on),
      tutorial: (r, on) => void (r.save.tutorialDone = !on),
      'first matches': (r, on) => void (r.meta().loots = on ? 0 : E.offer.matches),
      'stage of the shop': (r, on) => void (r.save.stages = r.save.stages.map(() => (on ? 0 : 1))),
    };
    for (const [why, set] of Object.entries(shut)) {
      const r = await rig({ ready: true, settled: () => sure }), { offers } = r.shop;
      set(r, true);
      r.hub.bus.emit('promoted', { rank: 3, big: true });
      await r.fight(true);
      expect([offers.until('tier'), (JSON.parse(r.disk) as Save).meta.offers.bought['tier.due']], why).toEqual([0, 1]);
      set(r, false);
      await r.fight(true);
      expect(offers.until('tier'), why).toBe(r.now().ms + 24 * HOUR);
      expect(r.meta().offers.bought['tier.due'], why).toBeUndefined();
    }
  });

  it('begin on the first menu after the save became certain, with no match in between', async () => {
    let sure = false;
    const r = await rig({ ready: true, settled: () => sure });
    r.hub.bus.emit('promoted', { rank: 3, big: true });
    expect(r.shop.offers.until('tier')).toBe(0);
    sure = true;
    r.hub.look();
    await settle();
    expect([r.shop.price('gems_1'), r.shop.offers.until('tier')]).toEqual(['gems_1 €', r.now().ms + 24 * HOUR]);
  });

  it('are not sold outside their period, also not past the button', async () => {
    const r = await rig({ ready: true }), windows = vi.spyOn(r.pay, 'buy');
    expect(await r.shop.buy('offer_tier')).toBeNull();
    expect(windows).not.toHaveBeenCalled();
    r.hub.bus.emit('promoted', { rank: 3, big: true });
    expect(await r.shop.buy('offer_tier')).toEqual(E.offer.tier.gift);
    expect(await r.shop.buy('offer_tier')).toBeNull();
    expect(windows).toHaveBeenCalledTimes(1);
  });

  it('are gone once bought, and what was paid for late still comes', async () => {
    const r = await rig({ ready: true });
    expect(await r.shop.buy('offer_week')).toEqual(E.offer.gift);
    expect(r.shop.offers.standing(r.now().ms)).toEqual([]);
    expect(r.sent.filter(([n]) => n === 'offer_buy')).toEqual([['offer_buy', { id: 'offer_week' }]]);
    await r.next(1);
    expect(r.shop.offers.standing(r.now().ms)).toEqual([]); // the same week
    r.pay.open.push({ id: 'offer_tier', token: 'late' });
    await r.hub.till.restore();
    expect(r.meta().pay.late.map((x) => x.id)).toEqual(['offer_tier']);
  });

  it('stand in a save that was tampered with no longer than the save allows', () => {
    const raw = { v: 1, meta: { offers: { day: 'x', pops: -4, shown: { offer_week: {}, 7: null }, until: { offer_week: 9e99, offer_tier: 'soon' }, bought: { 'trade.crowns': -1, pick: 999 } }, pay: { card: 1e12, cardDay: [], doubled: 5 } } };
    const save = loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify(raw) : null), setItem: vi.fn() });
    const r = metaRig({ save, makers: { shop: (h) => new ShopSystem(h), units: (h) => new UnitsSystem(h) } });
    r.hub.start();
    const shop = r.hub.registry.get('shop'), now = r.hub.clock.moment();
    expect(shop.card.left(now.day)).toBeLessThanOrEqual(60);
    expect(shop.trade.left('crowns', now.day)).toBe(3);
    expect(shop.offers.picked()).toBeLessThan(UNIT_KEYS.length);
    for (const o of OFFERS) expect(shop.offers.gift(o).every((x) => x.n > 0), offerId(o)).toBe(true);
    expect(shop.offers.standing(now.ms)).toEqual([]);
  });
});
