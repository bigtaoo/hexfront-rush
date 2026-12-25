// The city's buildings: what a level costs and when it cannot be had, the red dot, what is told to the
// other systems, and that nothing of it is there where the city is not open.

import { describe, expect, it } from 'vitest';
import { DAY, grownSave, metaRig } from '../../../test/metaRig';
import { freshSave, loadSave, SAVE_KEY } from '../../save';
import { CITY_ECONOMY as E } from '../core/economy/city';
import { BUILD_LV_MAX, BUILDINGS, type Building } from '../core/metaState';
import { Power } from '../core/power';
import { CitySystem } from './city';

const at = (b: Building) => BUILDINGS.indexOf(b);

function rig(o: Parameters<typeof metaRig>[0] = {}) {
  const r = metaRig({ ...o, makers: { city: (h) => new CitySystem(h) } });
  return Object.assign(r, { city: r.hub.registry.get('city') });
}

/** A rig whose player holds exactly what the next level of `b` asks for. */
function paidUp(b: Building, lv = 1) {
  const r = rig();
  r.save.meta.build[at(b)] = lv;
  const step = r.city.next(b)!;
  r.save.meta.plans = step.plans;
  r.save.meta.crowns = step.crowns;
  return Object.assign(r, { step });
}

/** A player with everything, every building at `lv`. */
function rich(lv = 10) {
  const s = grownSave();
  s.meta.build = BUILDINGS.map(() => lv);
  s.meta.plans = 1e6;
  s.meta.crowns = 1e8;
  return s;
}

describe('the price table', () => {
  it('has a price for every step to the top, each higher than the one before', () => {
    for (const row of [E.plans, E.crowns] as ReadonlyArray<readonly number[]>) {
      expect(row.length).toBe(BUILD_LV_MAX - 1);
      row.forEach((n, i) => expect(Number.isInteger(n) && n > (i ? row[i - 1]! : 0)).toBe(true));
    }
  });
});

describe('a level up', () => {
  it.each(BUILDINGS)('%s: takes the plans and the crowns and gives the level, in one write', (b) => {
    const r = paidUp(b, 4), said = r.hear('buildUp');
    r.save.meta.plans += 3;
    r.save.meta.crowns += 5;
    expect(r.city.upgrade(b)).toBe(true);
    const build = BUILDINGS.map((x) => (x === b ? 5 : 1));
    expect([r.save.meta.build, r.save.meta.plans, r.save.meta.crowns, r.writes]).toEqual([build, 3, 5, 1]);
    const { meta } = JSON.parse(r.disk) as typeof r.save;
    expect([meta.build, meta.plans, meta.crowns]).toEqual([build, 3, 5]);
    expect(said).toEqual([{ building: b, lv: 5 }]);
    expect(r.sent).toEqual([['spend', { to: 'build_up', plans: r.step.plans, crowns: r.step.crowns }], ['build_up', { building: b, lv: 5 }]]);
  });

  it.each(['plans', 'crowns'] as const)('one short in %s: nothing is taken, written or said', (what) => {
    const r = paidUp('mine'), said = r.hear('buildUp');
    r.save.meta[what]--;
    const was = JSON.stringify(r.save);
    expect([r.city.ready('mine'), r.city.upgrade('mine')]).toEqual([false, false]);
    expect([JSON.stringify(r.save), r.writes, r.sent, said]).toEqual([was, 0, [], []]);
  });

  it('a second tap on the same price gives nothing', () => {
    const r = paidUp('tower');
    expect([r.city.upgrade('tower'), r.city.upgrade('tower')]).toEqual([true, false]);
    expect([r.city.level('tower'), r.save.meta.plans, r.save.meta.crowns, r.writes]).toEqual([2, 0, 0, 1]);
  });

  it.each(BUILDINGS)('%s: there is none after the last', (b) => {
    const r = rig({ save: rich(BUILD_LV_MAX) }), was = JSON.stringify(r.save);
    expect([r.city.next(b), r.city.ready(b), r.city.upgrade(b)]).toEqual([null, false, false]);
    expect([JSON.stringify(r.save), r.writes, r.sent]).toEqual([was, 0, []]);
  });

  it('all four go from the first to the last for exactly four times the sum of the table', () => {
    const r = rig(), sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);
    r.save.meta.plans = 4 * sum(E.plans);
    r.save.meta.crowns = 4 * sum(E.crowns);
    for (const b of BUILDINGS) for (let lv = 2; lv <= BUILD_LV_MAX; lv++) expect(r.city.upgrade(b)).toBe(true);
    expect([r.save.meta.build, r.save.meta.plans, r.save.meta.crowns]).toEqual([BUILDINGS.map(() => BUILD_LV_MAX), 0, 0]);
  });
});

describe('what a level is worth', () => {
  it('power, never less than before and more from the first level to the last', () => {
    for (const b of BUILDINGS) {
      const r = rig(), first = r.hub.power();
      expect(first).toBe(Power.STANDARD);
      let was = first;
      for (let lv = 2; lv <= BUILD_LV_MAX; lv++) {
        r.save.meta.build[at(b)] = lv;
        r.hub.persist();
        expect(r.hub.power()).toBeGreaterThanOrEqual(was);
        was = r.hub.power();
      }
      expect(was).toBeGreaterThan(first);
    }
  });

  it('can be seen beforehand without touching the save', () => {
    const r = paidUp('castle'), was = JSON.stringify(r.save), next = r.city.raised('castle'), told = r.hub.power(next);
    expect([r.city.level('castle', next), r.city.level('castle')]).toEqual([2, 1]);
    expect([JSON.stringify(r.save), r.writes]).toEqual([was, 0]);
    r.city.upgrade('castle');
    expect(r.hub.power()).toBe(told);
  });

  it('stays over the days: nothing of the city starts again', () => {
    const r = rig({ save: rich(12) }), was = JSON.stringify(r.save.meta.build), lit = r.hub.dots('city');
    for (let d = 0; d < 40; d++) {
      r.at += DAY;
      expect(r.hub.dots('city')).toBe(lit);
    }
    expect(JSON.stringify(r.save.meta.build)).toBe(was);
  });
});

describe('the red dot', () => {
  it('counts the buildings that can go up, and is gone when the plans are', () => {
    const r = rig();
    expect(r.hub.dots('city')).toBe(0);
    // any one of the four, but only one
    r.save.meta.plans = E.plans[0];
    r.save.meta.crowns = E.crowns[0];
    expect(r.hub.dots('city')).toBe(4);
    r.city.upgrade('barracks');
    expect(r.hub.dots('city')).toBe(0);
  });

  it('is that of the save asked about, not of the live one', () => {
    const r = rig();
    expect([r.city.dots(rich()), r.city.dots(r.save)]).toEqual([4, 0]);
  });

  it('is not lit at the top, whatever is left over', () => {
    expect(rig({ save: rich(BUILD_LV_MAX) }).hub.dots('city')).toBe(0);
  });
});

describe('where it is not open', () => {
  it('off (META_LEVEL 0): no numbers, no dot, no level to buy, whatever the save holds', () => {
    const r = rig({ level: 0, save: rich() }), was = JSON.stringify(r.save);
    r.hub.start();
    expect([r.hub.loadout.compile(r.save, 'quick'), r.hub.power(), r.hub.dots('city')]).toEqual([{}, Power.STANDARD, 0]);
    expect(r.city.upgrade('castle')).toBe(false);
    expect([JSON.stringify(r.save), r.writes, r.sent]).toEqual([was, 0, []]);
  });

  it('before stage 1-3 is won: the same', () => {
    const save = rich();
    save.stages = save.stages.map((_, i) => (i < 2 ? 3 : 0));
    const r = rig({ save });
    expect([r.hub.loadout.compile(save, 'quick'), r.hub.dots('city'), r.city.upgrade('castle')]).toEqual([{}, 0, false]);
    save.stages[2] = 1;
    expect([r.hub.dots('city'), r.city.upgrade('castle')]).toEqual([4, true]);
  });

  it('a player who has just got there changes no match yet', () => {
    const save = { ...freshSave(), tutorialDone: true }, r = rig({ save });
    save.stages[0] = save.stages[1] = save.stages[2] = 1;
    expect([r.hub.gate.open('city'), r.hub.loadout.compile(save, 'quick'), r.hub.dots('city')]).toEqual([true, {}, 0]);
  });
});

describe('a broken save', () => {
  const load = (meta: unknown) => loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify({ tutorialDone: true, stages: [1, 1, 1], meta }) : null), setItem: () => {}, removeItem: () => {} } as never);

  it.each([
    ['no meta part (an old player)', undefined],
    ['not an object', 'x'],
    ['too short a list', { build: [3] }],
    ['too long a list', { build: [5, 5, 5, 5, 5, 5] }],
    ['no lists', { build: 7, plans: null, crowns: 'many' }],
    ['values out of range', { build: [0, 99, 1.5, 'a'], plans: -5, crowns: 1e300 }],
    ['at the top', { build: [30, 30, 30, 30], plans: 1e300 }],
  ])('%s: every question has a sane answer', (_, meta) => {
    const r = rig({ save: load(meta) });
    r.hub.wallet.grant([{ k: 'crowns', n: 5000 }, { k: 'plans', n: 20 }], 'test');
    for (const b of BUILDINGS) {
      const lv = r.city.level(b);
      expect(Number.isInteger(lv) && lv >= 1 && lv <= BUILD_LV_MAX).toBe(true);
      expect(r.city.next(b) === null).toBe(lv === BUILD_LV_MAX);
      const could = r.city.ready(b);
      expect(r.city.upgrade(b)).toBe(could);
      expect(r.city.level(b)).toBe(lv + (could ? 1 : 0));
    }
    expect(Number.isInteger(r.hub.power())).toBe(true);
    expect(r.hub.dots('city')).toBeGreaterThanOrEqual(0);
  });
});
