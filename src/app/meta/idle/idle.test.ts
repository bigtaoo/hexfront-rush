// The mine cart: what it loads, what a claim takes, the quick hauls, the dot (haul.ts, idle.ts).

import { describe, expect, it } from 'vitest';
import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { grownSave, metaRig, NOON, DAY, type RigOptions } from '../../../test/metaRig';
import { freshSave, loadSave, SAVE_KEY, type Save } from '../../save';
import { META_ADS } from '../core/economy/ads';
import { IDLE_ECONOMY as E } from '../core/economy/idle';
import type { MetaDeps } from '../core/metaDeps';
import type { Perks } from '../core/perks';
import type { Reward } from '../core/reward';
import { crownsIn, haul, HOUR_MS as H, pack } from './haul';
import { IdleSystem } from './idle';

const MINE = 1;
const sum = (list: readonly Reward[], k: string): number => list.filter((r) => r.k === k).reduce((n, r) => n + r.n, 0);
const kinds = (list: readonly Reward[]) => ({ crowns: sum(list, 'crowns'), plans: sum(list, 'plans'), card: sum(list, 'card') });

/** A cart that set off at `at` (NOON), with other systems' perks if given. */
function rig(o: RigOptions & { perk?: Partial<Perks> } = {}) {
  const { perk } = o;
  const r = metaRig({ ...o, makers: { ...o.makers, idle: (h) => new IdleSystem(h), ...(perk && { talent: () => ({ id: 'talent', perks: (_: Save, p: Perks) => void Object.assign(p, perk) }) }) } });
  r.hub.start();
  const idle = r.hub.registry.get('idle');
  return Object.assign(r, { idle, go: (hours: number) => void (r.at += hours * H) });
}
/** The ads as the game has them (ads.ts watch): `ends` says how each one ends, null for never. */
function ads(r: ReturnType<typeof rig>, ends: boolean | null = true, how: 'ad' | 'free' = 'ad'): MetaDeps['ads'] {
  return {
    offer: (p) => (r.hub.quota.left(p) > 0 ? how : null),
    watch: (p, done) => {
      if (ends === null) return;
      if (ends) {
        r.hub.quota.use(p);
        r.hub.persist();
      }
      done(ends);
    },
  };
}
const stored = (raw: unknown): Save => loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify(raw) : null), setItem: () => undefined });

describe('a stretch of loading', () => {
  it('two end to end hold what the one over both holds, wherever it is cut', () => {
    for (const milli of [6300, 7777, 19999, 33333]) {
      const whole = kinds(haul(NOON + 1234567, NOON + 1234567 + 8 * H, milli, 1));
      for (const step of [H / 7, 1.3 * H, 2 * H, 5 * H]) {
        const parts = { crowns: 0, plans: 0, card: 0 };
        for (let a = 0; a < 8 * H; a += Math.floor(step)) {
          const got = kinds(haul(NOON + 1234567 + a, NOON + 1234567 + Math.min(8 * H, a + Math.floor(step)), milli, a));
          for (const k of ['crowns', 'plans', 'card'] as const) parts[k] += got[k];
        }
        expect(parts).toEqual(whole);
      }
    }
  });

  it('is counted exactly, at moments far from 1970 as well', () => {
    for (const from of [1, NOON, NOON + 987654321, 8e15 - 1]) {
      for (const milli of [6300, 9999999]) {
        const to = from + 8 * H + 17, big = (t: number) => (BigInt(t) * BigInt(milli)) / BigInt(1000 * H);
        expect(crownsIn(from, to, milli)).toBe(Number(big(to) - big(from)));
      }
    }
  });

  it('a full cart always holds the same number of cards, and a plan or two', () => {
    const plans: number[] = [];
    for (let m = 0; m < 24 * 60; m += 7) {
      const got = kinds(haul(NOON + m * 60000, NOON + m * 60000 + E.capHours * H, 6300, m + 1));
      expect(got.card).toBe(E.capHours / E.cardHours);
      plans.push(got.plans);
    }
    expect([Math.min(...plans), Math.max(...plans)]).toEqual([1, 2]);
  });

  it('holds only cards of the odds\' rarities, about as often as they say', () => {
    const seen = [0, 0, 0, 0];
    for (let i = 1; i <= 600; i++) for (const c of haul(NOON, NOON + 8 * H, 6300, i * 7919)) if (c.k === 'card') seen[UNITS[UNIT_KEYS[c.id!]!].rarity]! += c.n;
    expect(seen.slice(2)).toEqual([0, 0]);
    expect(seen[0]! / 2400).toBeCloseTo(E.cardOdds[0] / 100, 1);
  });

  it('packs the same thing into one', () => {
    expect(pack([{ k: 'card', id: 2, n: 1 }, { k: 'crowns', n: 5 }, { k: 'card', id: 2, n: 1 }, { k: 'card', id: 3, n: 1 }])).toEqual([{ k: 'card', id: 2, n: 2 }, { k: 'crowns', n: 5 }, { k: 'card', id: 3, n: 1 }]);
  });
});

describe('the cart', () => {
  it('sets off when the system is first there, with nothing for the time before', () => {
    const save = freshSave();
    save.tutorialDone = true;
    const r = rig({ save });
    r.go(30);
    expect([r.save.meta.idle.at, r.idle.load().ms, r.idle.inside()]).toEqual([0, 0, []]);
    r.save.stages[2] = 1;
    r.hub.bus.emit('match', {} as never);
    expect(r.save.meta.idle.at).toBe(r.at);
    expect(JSON.parse(r.disk).meta.idle.at).toBe(r.at);
    expect(r.idle.inside()).toEqual([]);
    r.go(1);
    r.idle.begin(); // nothing twice
    expect(r.idle.load().ms).toBe(H);
  });

  it('loads up to its hours and no further', () => {
    const r = rig();
    r.go(4);
    expect(r.idle.load()).toMatchObject({ ratio: 0.5, full: false });
    r.go(4);
    const full = r.idle.inside();
    expect(r.idle.load()).toMatchObject({ ratio: 1, full: true });
    r.go(500);
    expect(r.idle.inside()).toEqual(full);
    expect(kinds(full)).toEqual({ crowns: 51, plans: 1, card: 4 }); // 50.4 in eight hours: 50 or 51, by where they lie
    expect(r.idle.load().ms).toBe(E.capHours * H);
  });

  it('gives what it showed, once, and is empty then', () => {
    const r = rig(), heard = r.hear('idleClaim');
    r.go(5);
    const shown = r.idle.inside(), got = r.idle.claim();
    expect(got).toEqual(shown);
    expect(r.save.meta.crowns).toBe(sum(got, 'crowns'));
    expect(JSON.parse(r.disk).meta).toMatchObject({ idle: { at: r.at, n: 1 }, crowns: r.save.meta.crowns });
    const writes = r.writes;
    expect([r.idle.claim(), r.idle.inside(), r.writes, r.save.meta.idle.n]).toEqual([[], [], writes, 1]);
    expect(heard).toEqual([{ hours: 5 }]);
    expect(r.sent.filter(([n]) => n === 'idle_claim')).toEqual([['idle_claim', { hours: 5, full: false }]]);
  });

  it('an empty claim does not put the cart back', () => {
    const r = rig();
    for (let i = 0; i < 9; i++) {
      r.go(1 / 360);
      expect(r.idle.claim()).toEqual([]); // the first crown is minutes away
    }
    expect(r.idle.load().ms).toBe(90000);
  });

  it('brings the same in many claims as in one, within its hours', () => {
    const once = rig(), often = rig();
    once.go(8);
    const one = kinds(once.idle.claim()), many = { crowns: 0, plans: 0, card: 0 };
    for (let i = 0; i < 48; i++) {
      often.go(1 / 6);
      const got = kinds(often.idle.claim());
      for (const k of ['crowns', 'plans', 'card'] as const) many[k] += got[k];
    }
    expect(many).toEqual(one);
  });

  it('what is seen in it stays as more comes in; the next load is another', () => {
    const r = rig(), seen: string[] = [];
    let cards: number[] = [];
    for (let h = 0; h < 4; h++) {
      r.go(2);
      const now = r.idle.inside().filter((x) => x.k === 'card').flatMap((x) => Array<number>(x.n).fill(x.id!));
      for (const c of cards) expect(now).toContain(c);
      cards = now;
    }
    for (let i = 0; i < 6; i++) {
      seen.push(JSON.stringify(r.idle.claim().filter((x) => x.k === 'card')));
      r.go(8);
    }
    expect(new Set(seen).size).toBeGreaterThan(1);
  });

  it('a clock put back brings nothing and starts over from the present', () => {
    const r = rig();
    r.go(5);
    r.hub.clock.moment();
    r.at = NOON - 40 * DAY;
    expect([r.idle.load().ms, r.idle.claim()]).toEqual([0, []]);
    expect(r.save.meta.idle.at).toBe(r.at);
    r.go(2);
    expect(r.idle.load().ms).toBe(2 * H);
  });

  it('a start ahead of the present is waited for, not brought to it', () => {
    const save = grownSave();
    save.meta.idle.at = NOON + 5 * H;
    const r = rig({ save });
    expect([r.save.meta.idle.at, r.idle.load().ms, r.idle.claim()]).toEqual([NOON + 5 * H, 0, []]);
    r.go(7);
    expect(r.idle.load().ms).toBe(2 * H);
  });

  it('a clock put on, back and on again fills it once', () => {
    const r = rig();
    r.go(8);
    expect(sum(r.idle.claim(), 'crowns')).toBeGreaterThan(0);
    for (let i = 0; i < 3; i++) {
      r.go(-8);
      r.hub.bus.emit('open', { day: r.hub.clock.dayKey });
      expect([r.idle.load().ms, r.idle.claim()]).toEqual([0, []]);
      expect(r.idle.next('card')).toBeGreaterThan(NOON + 8 * H);
      r.go(8);
      expect([r.idle.load().ms, r.idle.claim()]).toEqual([0, []]);
    }
    // and goes on from the last claim once the time has really passed
    r.go(3);
    expect(r.idle.load().ms).toBe(3 * H);
    expect(r.idle.next('card')).toBeGreaterThan(r.at);
  });

  it('counts the whole load at the mine\'s level of now', () => {
    const r = rig();
    r.go(4);
    expect(sum(r.idle.inside(), 'crowns')).toBe(25);
    r.save.meta.build[MINE] = 11;
    expect(r.idle.rate()).toMatchObject({ mineLv: 11, milli: 9300 });
    expect(sum(r.idle.claim(), 'crowns')).toBe(37);
  });

  it('takes the perks of the other systems, and the arena\'s tier only where there is one', () => {
    const save = grownSave();
    save.meta.arena.rank = 7;
    const r = rig({ save, perk: { idle: 20, idleHours: 4 } });
    expect(r.idle.rate()).toMatchObject({ tier: 2, pct: 20, milli: Math.round((E.base + E.perMine + 2 * E.perTier) * 1200) });
    r.go(100);
    expect(r.idle.load().ms).toBe(12 * H);
    expect(rig({ save, level: 1 }).idle.rate()).toMatchObject({ tier: 0, pct: 0 });
  });

  it('has its dot only when full, also for a save that is not the live one', () => {
    const r = rig();
    r.go(7.9);
    expect(r.hub.dots('idle')).toBe(0);
    const other = grownSave();
    other.meta.idle.at = NOON - H;
    expect(r.hub.registry.dots('idle', other, r.hub.clock.moment())).toBe(1);
    r.go(0.1);
    expect(r.hub.dots('idle')).toBe(1);
    r.idle.claim();
    expect(r.hub.dots('idle')).toBe(0);
  });

  it('says when the next card and plan come, and not what comes only after it is full', () => {
    const r = rig();
    r.go(1);
    expect([r.idle.next('card') - r.at, r.idle.next('plans') - r.at]).toEqual([H, 5 * H]);
    r.go(5.5); // 18:30: the plan of midnight would come too late
    expect([r.idle.next('card') - r.at, r.idle.next('plans')]).toEqual([1.5 * H, 0]);
    r.go(1.5);
    expect([r.idle.next('card'), r.idle.next('plans')]).toEqual([0, 0]);
  });

  it('shows a card of a troop at its top level as what it comes as', () => {
    const r = rig({ makers: { units: () => ({ id: 'units', arrives: (_: Save, x: Reward) => (x.k === 'card' ? { k: 'crowns', n: x.n * 10 } : x) }) } });
    r.go(8);
    const shown = r.idle.inside();
    expect(kinds(shown)).toEqual({ crowns: 91, plans: 1, card: 0 });
    expect(shown).toHaveLength(2);
    expect(r.idle.claim()).toEqual(shown);
  });
});

describe('the quick haul', () => {
  it('brings two hours at once, three times a day, and leaves the cart alone', () => {
    const r = rig(), heard = r.hear('idleRush');
    r.go(20);
    const cart = r.idle.inside(), all: Reward[] = [];
    for (let i = 0; i < META_ADS.idle_rush; i++) {
      let got: Reward[] = [];
      r.idle.rush(ads(r), (x) => void (got = x));
      expect(sum(got, 'card')).toBe(1);
      all.push(...got);
    }
    expect(kinds(all).plans).toBe(1);
    expect(Math.abs(kinds(all).crowns - 6.3 * 6)).toBeLessThan(1);
    expect([r.idle.inside(), r.save.meta.idle.n]).toEqual([cart, 0]);
    let more: Reward[] | null = null;
    r.idle.rush(ads(r), (x) => void (more = x));
    expect([more, heard]).toEqual([[], Array(3).fill({ free: false })]);
    r.go(24);
    expect(r.hub.quota.left('idle_rush')).toBe(3);
    r.idle.rush(ads(r), (x) => void (more = x));
    expect(more).not.toEqual([]);
  });

  it('is another one each time also when the month card comes after the free one of a platform without ads (D660)', () => {
    const r = rig();
    r.hub.quota.adless = () => true;
    // whichever of a day's three holds the plan, the three together hold one
    for (let day = 0; day < 3; day++) {
      const got: Reward[] = [], rush = () => r.idle.rush(ads(r, true, 'free'), (x) => void got.push(...x));
      r.save.meta.pay.card = 0;
      for (let i = 0; i < 2; i++) rush();
      expect(sum(got, 'card')).toBe(1);
      r.save.meta.pay.card = r.hub.clock.dayKey;
      for (let i = 0; i < 3; i++) rush();
      expect([sum(got, 'card'), sum(got, 'plans')]).toEqual([3, 1]);
      r.go(24);
    }
  });

  it('gives and counts nothing for an ad left early, or one that never comes back', () => {
    for (const ends of [false, null]) {
      const r = rig(), writes = r.writes, before = JSON.stringify(r.save.meta.crowns);
      r.idle.rush(ads(r, ends), (x) => expect(x).toEqual([]));
      expect([r.hub.quota.left('idle_rush'), r.writes, JSON.stringify(r.save.meta.crowns)]).toEqual([3, writes, before]);
    }
  });

  it('pays two taps before the first ad ended with two different hauls', () => {
    const r = rig(), waiting: Array<(ok: boolean) => void> = [], got: Reward[][] = [];
    const slow: MetaDeps['ads'] = { offer: () => 'ad', watch: (_, done) => void waiting.push(done) };
    r.idle.rush(slow, (x) => void got.push(x));
    r.idle.rush(slow, (x) => void got.push(x));
    for (const done of waiting) {
      r.hub.quota.use('idle_rush');
      if (got.length) expect(r.hub.quota.left('idle_rush')).toBe(1);
      done(true);
    }
    // what two taken one after the other bring
    const two = rig(), turn: Reward[][] = [];
    for (let i = 0; i < 2; i++) two.idle.rush(ads(two), (x) => void turn.push(x));
    expect(got).toEqual(turn);
    expect(sum([...got[0]!, ...got[1]!], 'crowns')).toBe(crownsOver(r, 2));
  });

  it('brings a plan every third day to who takes one a day', () => {
    const r = rig();
    let plans = 0;
    for (let d = 0; d < 9; d++) {
      r.idle.rush(ads(r), (x) => void (plans += sum(x, 'plans')));
      r.go(24);
    }
    expect(plans).toBe(3);
  });

  it('says when it was free', () => {
    const r = rig(), heard = r.hear('idleRush');
    r.idle.rush(ads(r, true, 'free'), () => undefined);
    expect(heard).toEqual([{ free: true }]);
  });
});
/** The crowns of today's first `n` quick hauls. */
function crownsOver(r: ReturnType<typeof rig>, n: number): number {
  const from = r.hub.clock.dayKey * E.rushHours * H;
  return crownsIn(from, from + n * E.rushHours * H, r.idle.rate().milli);
}

describe('where there is no cart', () => {
  it('nothing happens with the meta game off, or before it is open', () => {
    for (const r of [rig({ level: 0 }), rig({ save: freshSave() })]) {
      const writes = r.writes;
      r.idle.begin();
      r.go(50);
      let got: Reward[] | null = null;
      r.idle.rush(ads(r), (x) => void (got = x));
      expect([r.idle.claim(), got, r.idle.inside(), r.hub.dots('idle'), r.writes, r.save.meta.idle]).toEqual([[], [], [], 0, writes, { at: 0, n: 0 }]);
    }
  });

  it('a broken or an old save starts a cart like any other', () => {
    for (const idle of [undefined, null, 'x', { at: 'soon', n: -4 }, { at: NaN, n: 1e40 }, { at: -5 }]) {
      const r = rig({ save: stored({ tutorialDone: true, stages: [1, 1, 1], meta: { idle, build: ['x'], salt: 3 } }) });
      r.go(8);
      expect(kinds(r.idle.claim())).toEqual({ crowns: 51, plans: 1, card: 4 });
    }
  });
});
