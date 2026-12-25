// The expedition: a run from fight to fight, what is carried and paid, the cards, how it ends, the
// day's change, and the shop (exped.ts, buffs.ts, ExpedShop.ts).

import { describe, expect, it, vi } from 'vitest';
import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { DAY, grownSave, metaRig, type RigOptions } from '../../../test/metaRig';
import { midnight } from '../../../test/midnight';
import type { MatchKind } from '../../campaignUi';
import { freshSave, loadSave, SAVE_KEY, type Save } from '../../save';
import { EXPED_ECONOMY as E } from '../core/economy/exped';
import type { MetaSide } from '../core/loadoutDraft';
import type { MatchDone } from '../core/metaBus';
import { META_LEVEL_MAX } from '../core/metaGate';
import type { MetaRival } from '../core/metaRival';
import type { MetaHub } from '../core/metaHub';
import { Power } from '../core/power';
import { RIVAL_STYLES } from '../core/rivalLoadout';
import { tierOf } from '../core/tierTable';
import { BUFFS, buffed, buffHand, HAND } from './buffs';
import { ExpedSystem, IN_FIGHT, STEPS } from './exped';
import { SHOP_ROWS } from './ExpedShop';

/** Every match pays its own besides (rewards.ts): left out, so that what is counted is the expedition's. */
const silent = (id: 'rewards') => () => ({ id }) as never;

/** A player far enough for the expedition, and matches that end as the test says. */
function rig(o: RigOptions = {}) {
  const r = metaRig({ level: 2, save: grownSave(), ...o, makers: { rewards: silent('rewards'), ...o.makers, exped: (h: MetaHub) => new ExpedSystem(h) } });
  r.hub.start();
  const exped = r.hub.registry.get('exped');
  const played: Array<{ m: MatchKind; foe: MetaRival; mine: MetaSide }> = [];
  const launch = { meta: (m: MatchKind, foe: MetaRival, mine?: MetaSide) => void played.push({ m, foe, mine: mine ?? {} }) };
  const end = (won: boolean, castle = 100, kind: MatchKind = played[played.length - 1]!.m) => {
    const e: MatchDone & { castle: number } = { kind, mode: 'exped', won, secs: 200, goals: 0, flips: 0, units: {}, builds: {}, events: {}, castle };
    r.hub.bus.emit('match', e);
  };
  return Object.assign(r, {
    exped, played, launch, end,
    go: () => exped.fight(launch, (s) => `foe ${s}`),
    /** Fights and wins one, and turns the first card if there is one to turn. */
    win(castle = 100) {
      expect(exped.fight(launch, () => '')).toBe(true);
      end(true, castle);
      if (exped.hand()) exped.pick(0);
    },
    dot: () => r.hub.registry.dots('exped', r.hub.save, r.hub.clock.moment()),
    /** The same save on a page opened anew. */
    reopen: () => rig({ ...o, save: loadSave({ getItem: () => JSON.stringify(r.hub.save), setItem: () => undefined }), at: r.at }),
  });
}

describe('a run', () => {
  it('five fights won: each pays its own, the rivals grow, and then the day is done', () => {
    const r = rig(), steps = r.hear('expedStep'), clear = r.hear('expedClear'), start = r.hear('expedStart');
    const was = { crowns: r.hub.save.meta.crowns, medals: r.hub.save.meta.medals, plans: r.hub.save.meta.plans };
    expect(r.dot()).toBe(1);
    for (let i = 0; i < STEPS; i++) r.win();
    const sum = (k: string): number => E.steps.flat().filter((x) => x.k === k).reduce((a, x) => a + x.n, 0);
    const { meta } = r.hub.save;
    expect([meta.crowns - was.crowns, meta.medals - was.medals, meta.plans - was.plans]).toEqual([sum('crowns'), sum('medal'), sum('plans')]);
    expect(meta.exped).toMatchObject({ step: STEPS, over: false, n: 1 });
    expect(start).toEqual([{ n: 1 }]);
    expect(steps).toEqual([1, 2, 3, 4, 5].map((step) => ({ step, won: true })));
    expect(clear).toEqual([{ n: 1 }]);
    expect(r.go()).toBe(false);
    expect(r.exped.hand()).toBeNull();
    expect(r.dot()).toBe(0);
    expect(r.played.map((p) => p.m)).toEqual([0, 1, 2, 3, 4].map((step) => ({ kind: 'exped', step })));
    const powers = r.played.map((p) => p.foe.power);
    expect([...powers].sort((a, b) => a - b)).toEqual(powers);
    expect(r.sent.filter(([name]) => name === 'exped_step')).toHaveLength(STEPS);
  });

  it('meets five rivals of different styles, near the strength of the player\'s own small tier (D555)', () => {
    const r = rig();
    for (const rank of [6, 8]) {
      r.hub.save.meta.arena.rank = rank;
      const foes = E.rivals.map((_, i) => r.exped.foe(i)), { base } = tierOf(rank);
      expect(new Set(foes.map((f) => f.style)).size).toBe(Math.min(STEPS, RIVAL_STYLES));
      foes.forEach((f, i) => expect(Math.abs(f.power - (base * E.rivals[i]!) / 100)).toBeLessThan(base * 0.03));
    }
    expect(r.exped.foe(2)).toEqual(r.reopen().exped.foe(2));
  });

  it('whoever is stronger than their tier meets rivals that go by their own power (D555)', () => {
    const r = rig(), { meta } = r.hub.save;
    meta.unitLv.fill(12);
    const own = Power.of(r.hub.loadout.compile(r.hub.save, 'exped')), base = (own * E.own) / 100;
    expect(base).toBeGreaterThan(tierOf(0).base * 1.1);
    const foes = (): number[] => E.rivals.map((_, i) => r.exped.foe(i).power);
    foes().forEach((p, i) => expect(Math.abs(p - (base * E.rivals[i]!) / 100)).toBeLessThan(base * 0.03));
    // what a run brings, a hurt castle or a buff, is the player's gain or loss: the rivals stay as they are
    const was = foes();
    r.go();
    r.end(true, 50);
    r.exped.pick(r.exped.hand()!.findIndex((b) => BUFFS[b] !== 'heal'));
    expect(foes()).toEqual(was);
    // and with the arena's tier above that, the tier has it
    meta.arena.rank = 11;
    expect(tierOf(11).base).toBeGreaterThan(base);
    expect(Math.abs(r.exped.foe(0).power - (tierOf(11).base * E.rivals[0]!) / 100)).toBeLessThan(tierOf(11).base * 0.03);
  });

  it('a fight lost ends it; what was won stays, and there is no second try today', () => {
    const r = rig();
    r.win();
    const { crowns, medals } = r.hub.save.meta;
    expect(r.go()).toBe(true);
    r.end(false, 0);
    expect(r.hub.save.meta.exped).toMatchObject({ step: 1, over: true });
    expect(r.hub.save.meta).toMatchObject({ crowns, medals });
    expect(r.go()).toBe(false);
    expect(r.exped.hand()).toBeNull();
    expect(r.dot()).toBe(0);
  });

  it('the same result twice, or a match played again, pays nothing more', () => {
    const r = rig();
    r.go();
    r.end(true);
    const { crowns } = r.hub.save.meta;
    r.end(true);
    r.end(false);
    expect(r.hub.save.meta.crowns).toBe(crowns);
    expect(r.hub.save.meta.exped).toMatchObject({ step: 1, over: false });
  });

  it('the castle goes on with the hp it was left, and never with less than the floor', () => {
    const r = rig();
    const full = r.exped.side().castle ?? 100;
    r.go();
    r.end(true, 60);
    expect(r.hub.save.meta.exped.castle).toBe(60);
    expect(r.exped.side().castle).toBe(Math.round(full * 0.6));
    const hand = r.exped.hand()!, other = hand.findIndex((b) => BUFFS[b] !== 'heal');
    r.exped.pick(other);
    r.go();
    expect(r.played[1]!.mine.castle).toBe(Math.round(full * 0.6));
    r.end(true, 50);
    expect(r.hub.save.meta.exped.castle).toBe(30);
    r.exped.pick(r.exped.hand()!.findIndex((b) => BUFFS[b] !== 'heal'));
    r.go();
    r.end(true, 0); // the castle in rubble, the match won all the same
    expect(r.hub.save.meta.exped.castle).toBe(E.castleMin);
  });
});

describe('a castle whose percent and what is left of it come to exactly 100 (D554)', () => {
  for (const [percent, left] of [[125, 80], [200, 50]] as const) {
    it(`${percent}% with ${left}% left goes in with 100, not with ${percent}`, () => {
      const r = rig();
      const compile = r.hub.loadout.compile.bind(r.hub.loadout);
      vi.spyOn(r.hub.loadout, 'compile').mockImplementation((save, mode) => ({ ...compile(save, mode), castle: percent }));
      r.go();
      expect(r.played[0]!.mine.castle).toBe(percent);
      r.end(true, left);
      r.exped.pick(r.exped.hand()!.findIndex((b) => BUFFS[b] !== 'heal'));
      r.go();
      expect(r.played[1]!.mine.castle).toBe(100);
    });
  }
});

describe('a fight that was left', () => {
  it('with the page: found lost as it opens again, said once', () => {
    const r = rig();
    r.win();
    r.go();
    expect(r.hub.save.meta.seen[IN_FIGHT]).toBe(2);
    expect(r.dot()).toBe(0);
    const again = r.reopen(), told = () => again.sent.filter(([name]) => name === 'exped_step');
    expect(told()).toEqual([['exped_step', { step: 2, won: false }]]);
    expect(again.hub.save.meta.seen[IN_FIGHT]).toBeUndefined();
    expect(again.hub.save.meta.exped).toMatchObject({ step: 1, over: true });
    expect(again.go()).toBe(false);
    again.hub.bus.emit('open', { day: again.hub.clock.dayKey });
    expect(told()).toHaveLength(1);
  });

  it('by the menu: lost once the panel looks, or another match ends', () => {
    const a = rig();
    a.go();
    a.exped.abandon();
    expect(a.hub.save.meta.exped).toMatchObject({ step: 0, over: true });
    const b = rig();
    b.go();
    b.end(true, 100, { kind: 'quick' });
    expect(b.hub.save.meta.exped).toMatchObject({ step: 0, over: true });
  });

  it('by a fault of the game\'s: it never was, and can be fought again', () => {
    const a = rig();
    a.go();
    a.exped.void();
    expect(a.exped.run()).toMatchObject({ step: 0, over: false });
    expect(a.hub.save.meta.seen[IN_FIGHT]).toBeUndefined();
    a.exped.abandon();
    expect(a.exped.run().over).toBe(false);
    expect(a.go()).toBe(true);
  });

  it('a save arriving late does not end the fight this page is in', () => {
    const r = rig();
    r.go();
    r.hub.bus.emit('open', { day: r.hub.clock.dayKey });
    r.end(true);
    expect(r.hub.save.meta.exped).toMatchObject({ step: 1, over: false });
  });
});

describe('the next day', () => {
  it('that begins while a fight is being begun does not take the run away under it', () => {
    const r = rig();
    r.win();
    const { day, n } = r.save.meta.exped, starts = r.hear('expedStart');
    midnight(r);
    expect(r.go()).toBe(true);
    expect(r.save.meta.exped).toMatchObject({ day, n, step: 1 });
    expect(r.save.meta.exped.buffs).toHaveLength(1);
    expect([starts, r.played[1]!.m]).toEqual([[], { kind: 'exped', step: 1 }]);
  });

  it('begins a new run with a whole castle, no buffs and other cards; reading alone changes nothing', () => {
    const r = rig();
    r.win(40);
    r.at += DAY;
    const before = JSON.stringify(r.hub.save.meta.exped);
    expect(r.exped.run()).toMatchObject({ n: 2, step: 0, over: false, castle: 100, buffs: [] });
    expect(r.dot()).toBe(1);
    expect(JSON.stringify(r.hub.save.meta.exped)).toBe(before);
    r.go();
    expect(r.hub.save.meta.exped).toMatchObject({ n: 2, step: 0, day: r.hub.clock.dayKey, buffs: [] });
    expect(r.played[1]!.m).toEqual({ kind: 'exped', step: 0 });
  });

  it('a fight begun before midnight pays into its own run, and today\'s is still to come', () => {
    const r = rig();
    r.win();
    r.go();
    r.at += DAY;
    const { medals } = r.hub.save.meta;
    r.end(true, 70);
    expect(r.hub.save.meta.medals - medals).toBe(10);
    expect(r.hub.save.meta.exped).toMatchObject({ n: 1, step: 2 });
    expect(r.exped.run()).toMatchObject({ n: 2, step: 0, castle: 100 });
    expect(r.exped.hand()).toBeNull();
    expect(r.go()).toBe(true);
    r.at += DAY;
    r.end(false);
    expect(r.exped.run()).toMatchObject({ n: 3, step: 0, over: false });
  });
});

describe('the buffs', () => {
  it('three different cards, the same after a reload, one of them turned', () => {
    const r = rig();
    r.go();
    r.end(true, 80);
    const hand = r.exped.hand()!;
    expect(new Set(hand).size).toBe(HAND);
    expect(r.reopen().exped.hand()).toEqual(hand);
    expect(r.go()).toBe(false); // the card first
    expect(r.exped.pick(7)).toBeNull();
    expect(r.exped.pick(1)).toBe(hand[1]);
    expect(r.exped.pick(0)).toBeNull();
    expect(r.hub.save.meta.exped.buffs).toEqual([hand[1]]);
    expect(r.go()).toBe(true);
  });

  it('deals every buff in time, the repair only to a castle that is hurt', () => {
    const seen = new Set<number>();
    for (let n = 1; n < 60; n++) {
      buffHand(7, n, 1, 50).forEach((b) => seen.add(b));
      expect(buffHand(7, n, 1, 100)).not.toContain(BUFFS.indexOf('heal'));
    }
    expect(seen.size).toBe(BUFFS.length);
  });

  it('the repair gives hp back at once, up to whole', () => {
    const heal = BUFFS.indexOf('heal');
    for (const [left, want] of [[50, 50 + E.buffs.heal], [95, 100]] as const) {
      const r = rig();
      let i = -1;
      for (let day = 0; day < 40 && i < 0; day++, r.at += i < 0 ? DAY : 0) {
        r.go();
        r.end(true, left);
        i = r.exped.hand()!.indexOf(heal);
      }
      r.exped.pick(i);
      expect(r.hub.save.meta.exped.castle).toBe(want);
    }
  });

  it('each one makes the side stronger, twice as much taken twice', () => {
    const base = Power.of({});
    BUFFS.forEach((b, i) => {
      if (b === 'heal') return expect(buffed({}, [i])).toEqual({});
      const one = Power.of(buffed({}, [i])), two = Power.of(buffed({}, [i, i]));
      if (b !== 'gold') expect(one).toBeGreaterThan(base);
      expect(two).toBeGreaterThanOrEqual(one);
      expect(buffed({}, [i, i])).not.toEqual(buffed({}, [i]));
    });
    expect(buffed({}, [0, 0]).gold).toBe(60 + 2 * E.buffs.gold);
    const side = { unitAtk: Array<number>(UNIT_KEYS.length).fill(130) };
    expect(buffed(side, [1]).unitAtk![0]).toBe(130 + E.buffs.army);
    expect(side.unitAtk[0]).toBe(130);
  });
});

describe('the shop', () => {
  const rich = (level = META_LEVEL_MAX) => {
    const r = rig({ level });
    Object.assign(r.hub.save.meta, { medals: 1000, crowns: 5000 });
    return { ...r, shop: r.exped.shop, meta: r.hub.save.meta };
  };

  it('sells each row so many times a day and no more', () => {
    const r = rich();
    for (const row of SHOP_ROWS) {
      const troop = r.shop.troops(row)[0];
      for (let i = 0; i < E.shop[row].daily; i++) expect(r.shop.buy(row, troop), row).toHaveLength(1);
      expect(r.shop.left(row)).toBe(0);
      expect(r.shop.buy(row, troop)).toBeNull();
    }
  });

  it('has relic shards once there are relics, and not before', () => {
    const r = rich(), none = rich(2);
    expect([none.shop.rows().includes('shards'), none.shop.buy('shards'), none.meta.medals]).toEqual([false, null, 1000]);
    expect(r.shop.rows()).toEqual(SHOP_ROWS);
    expect(r.shop.buy('shards')).toEqual([{ k: 'shard', n: E.shop.shards.n }]);
    expect([r.meta.shards, r.meta.medals]).toEqual([E.shop.shards.n, 1000 - E.shop.shards.price]);
  });

  it('counts anew on another day', () => {
    const r = rig();
    r.hub.save.meta.medals = 1000;
    for (let i = 0; i < 3; i++) r.exped.shop.buy('plans');
    expect(r.exped.shop.left('plans')).toBe(0);
    r.at += DAY;
    expect(r.exped.shop.left('plans')).toBe(3);
    r.exped.shop.buy('plans');
    expect(r.hub.save.meta.exped.bought).toEqual({ plans: 1 });
  });

  it('cards are of the troop named, and of the row\'s rarity only', () => {
    const r = rich(), epic = UNIT_KEYS.findIndex((k) => UNITS[k].rarity === 2);
    const was = r.hub.save.meta.cards[epic]!;
    expect(r.shop.buy('epic', epic)).toEqual([{ k: 'card', id: epic, n: 2 }]);
    expect(r.hub.save.meta.cards[epic]).toBe(was + 2);
    expect(r.shop.buy('common', epic)).toBeNull();
    expect(r.shop.buy('epic')).toBeNull();
    expect(r.hub.save.meta.medals).toBe(1000 - 18);
  });

  it('is never saved paid for and not delivered (D556)', () => {
    const r = rig(), { meta } = r.hub.save, shots: Array<{ medals: number; plans: number; n: number }> = [];
    meta.medals = 100;
    const was = { medals: meta.medals, plans: meta.plans };
    // every write of the save, as a page closed right after it would find it
    Object.defineProperty(r, 'disk', {
      set: (v: string) => {
        const m = (JSON.parse(v) as Save).meta;
        shots.push({ medals: m.medals, plans: m.plans, n: m.exped.bought.plans ?? 0 });
      },
    });
    expect(r.exped.shop.buy('plans')).toEqual([{ k: 'plans', n: E.shop.plans.n }]);
    const { price, n } = E.shop.plans;
    expect(shots.length).toBeGreaterThan(0);
    for (const s of shots) expect(s).toEqual({ medals: was.medals - price, plans: was.plans + n, n: 1 });
  });

  it('too poor: nothing sold, nothing counted', () => {
    const r = rig();
    Object.assign(r.hub.save.meta, { medals: 9, crowns: 399 });
    expect(r.exped.shop.buy('plans')).toBeNull();
    expect(r.exped.shop.buy('plansForCrowns')).toBeNull();
    expect(r.exped.shop.left('plans')).toBe(3);
    expect(r.hub.save.meta.medals).toBe(9);
  });
});

describe('whoever is not there yet', () => {
  it('nothing begins below level 2, or for a new player', () => {
    for (const r of [rig({ level: 1 }), rig({ level: 0 }), rig({ save: freshSave() })]) {
      const was = JSON.stringify(r.hub.save.meta.exped);
      expect(r.go()).toBe(false);
      expect(r.dot()).toBe(0);
      r.hub.bus.emit('open', { day: r.hub.clock.dayKey });
      expect(JSON.stringify(r.hub.save.meta.exped)).toBe(was);
      expect(r.played).toHaveLength(0);
    }
  });

  it('a broken save opens as something that can be played', () => {
    for (const exped of [null, 7, { day: 'x', step: 99, over: 3, castle: -5, buffs: [99, 'a', -1], n: 1.5, bought: [] }, { day: 1e99, buffs: {} }]) {
      const raw = { ...grownSave(), meta: { ...grownSave().meta, exped, seen: { [IN_FIGHT]: 'no' } } };
      const save: Save = loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify(raw) : null), setItem: () => undefined });
      const r = rig({ save });
      expect(r.dot()).toBeLessThanOrEqual(1);
      expect(JSON.stringify(r.exped.side())).not.toMatch(/null|NaN/);
      r.exped.hand();
      expect(r.go()).toBe(true);
    }
  });
});
