// Recruiting: what a pull is paid with, that price, counters and cards are one write, that nothing
// changes when it cannot be paid, the free one a day, the ad, the red dot, and saves from elsewhere.

import { describe, expect, it, vi } from 'vitest';
import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { DAY, grownSave, metaRig, NOON } from '../../../test/metaRig';
import { midnight } from '../../../test/midnight';
import { freshSave, loadSave, SAVE_KEY, type Save } from '../../save';
import { RECRUIT_ECONOMY as E } from '../core/economy/recruit';
import { UNITS_ECONOMY } from '../core/economy/units';
import { UNIT_LV_MAX } from '../core/metaState';
import { UnitsSystem } from '../units/units';
import pool from './pool';
import type { Pool } from '../core/poolType';
import { RecruitSystem, TEN } from './recruit';

const KEPT: Pool = { ...pool, id: 'relics', system: 'relics', save: 'relicPull', seed: 'relicPull', ticket: undefined, ad: undefined };

function rig(o: Parameters<typeof metaRig>[0] = {}, pools?: readonly Pool[]) {
  const r = metaRig({ ...o, makers: { units: (h) => new UnitsSystem(h), recruit: (h) => new RecruitSystem(h, pools) } });
  return Object.assign(r, { recruit: r.hub.registry.get('recruit'), today: r.hub.clock.dayKey });
}

/** A rig whose free pull of today is gone. */
function paying(gems = 0, tickets = 0, pools?: readonly Pool[]) {
  const r = rig({}, pools);
  Object.assign(r.save.meta, { gems, tickets });
  r.save.meta.pull.freeDay = r.today;
  return r;
}
const cards = (s: Save): number => s.meta.cards.reduce((a, b) => a + b, 0);
const stored = (raw: unknown): Save => {
  const o = { v: JSON.stringify(raw) };
  return loadSave({ getItem: (k: string) => (k === SAVE_KEY ? o.v : null), setItem: () => undefined } as never);
};

describe('paying for a pull', () => {
  it('takes the free one first, then a ticket, then gems', () => {
    const { recruit, save } = rig();
    Object.assign(save.meta, { gems: E.one, tickets: 1 });
    const seen = [];
    for (let how = recruit.how(pool, 1); recruit.pull(pool); how = recruit.how(pool, 1)) seen.push([how, save.meta.tickets, save.meta.gems]);
    expect(seen).toEqual([['free', 1, E.one], ['ticket', 0, E.one], ['gems', 0, 0]]);
    expect(save.meta.pull.n).toBe(3);
  });

  it('takes ten tickets for ten, and gems with one too few', () => {
    const a = paying(E.ten, TEN), b = paying(E.ten, TEN - 1);
    expect([a.recruit.pull(pool, TEN)?.length, a.save.meta.tickets, a.save.meta.gems]).toEqual([TEN, 0, E.ten]);
    expect([b.recruit.pull(pool, TEN)?.length, b.save.meta.tickets, b.save.meta.gems]).toEqual([TEN, TEN - 1, 0]);
  });

  it('never spends the day\'s free one on a ten', () => {
    const { recruit, save, today } = rig();
    save.meta.gems = E.ten;
    recruit.pull(pool, TEN);
    expect(recruit.free(pool)).toBe(true);
    recruit.pull(pool);
    expect([recruit.free(pool), save.meta.pull.freeDay]).toEqual([false, today]);
  });

  it('changes nothing and says nothing with too few gems and tickets', () => {
    for (const [count, gems, tickets] of [[1, E.one - 1, 0], [TEN, E.ten - 1, TEN - 1]] as const) {
      const r = paying(gems, tickets), was = JSON.stringify(r.save);
      const heard = [r.hear('pull'), r.hear('spend'), r.hear('grant')], { writes } = r, sent = r.sent.length;
      expect(r.recruit.pull(pool, count)).toBeNull();
      expect([JSON.stringify(r.save), r.writes, r.sent.length, heard.flat().length]).toEqual([was, writes, sent, 0]);
    }
  });
});

describe('what is written', () => {
  it('has the price, the counters and the cards together, in every write there is', () => {
    const r = paying(E.ten), saves: Save[] = [];
    r.hub.bus.on('grant', () => void saves.push(JSON.parse(r.disk) as Save));
    const got = r.recruit.pull(pool, TEN)!;
    saves.push(JSON.parse(r.disk) as Save);
    const total = got.reduce((a, p) => a + p.got.n, 0);
    expect(saves.length).toBe(2);
    for (const s of saves) expect([s.meta.gems, s.meta.pull.n, s.meta.pull.pity, cards(s)]).toEqual([0, TEN, r.save.meta.pull.pity, total]);
  });

  it('is the same again from the same save, and not a second time after a reload', () => {
    const r = paying(E.ten * 2), was = r.save;
    const again = paying();
    again.save = structuredClone(was);
    expect(again.recruit.pull(pool, TEN)).toEqual(r.recruit.pull(pool, TEN));
    const back = paying();
    back.save = stored(JSON.parse(r.disk));
    expect([back.save.meta.pull, back.save.meta.gems, cards(back.save)]).toEqual([r.save.meta.pull, E.ten, cards(r.save)]);
    expect(back.recruit.pull(pool, TEN)).toEqual(r.recruit.pull(pool, TEN));
  });

  it('is what ten singles would have given', () => {
    const ten = paying(E.ten), ones = paying(E.one * TEN);
    const list = Array.from({ length: TEN }, () => ones.recruit.pull(pool)![0]);
    expect(ten.recruit.pull(pool, TEN)).toEqual(list);
    expect([ten.save.meta.cards, ten.save.meta.pull]).toEqual([ones.save.meta.cards, ones.save.meta.pull]);
  });

  it('comes as crowns for a troop at the top level, and says which troop it was', () => {
    const r = paying(E.ten);
    r.save.meta.unitLv.fill(UNIT_LV_MAX);
    const got = r.recruit.pull(pool, TEN)!;
    for (const p of got) {
      expect(UNITS[UNIT_KEYS[p.prize.give.id!]!].rarity).toBe(p.lot.rarity);
      expect(p.got).toEqual({ k: 'crowns', n: p.prize.give.n * UNITS_ECONOMY.spare[p.lot.rarity]! });
    }
    expect([cards(r.save), r.save.meta.crowns]).toEqual([0, got.reduce((a, p) => a + p.got.n, 0)]);
  });
});

describe('what is said', () => {
  it('names the pool, the count, the legendary ones and how it was paid, once the save is written', () => {
    const r = paying(E.ten);
    r.save.meta.pull.pity = E.pity - 1;
    const heard: unknown[] = [];
    r.hub.bus.on('pull', (e) => void heard.push(e, (JSON.parse(r.disk) as Save).meta.pull.n));
    const got = r.recruit.pull(pool, TEN)!;
    expect(got[0]!.top).toBe(true);
    expect(heard).toEqual([{ pool: 'units', n: TEN, top: got.filter((p) => p.top).length }, TEN]);
    expect(r.sent.filter(([k]) => k === 'pull')).toEqual([['pull', { pool: 'units', n: TEN, how: 'gems' }]]);
  });
});

describe('the free pull', () => {
  it('is the one of the day it was found free on, also when midnight falls in between', () => {
    const r = rig();
    r.save.meta.pull.freeDay = r.today - 1;
    midnight(r);
    expect(r.recruit.pull(pool)).toHaveLength(1);
    expect(r.save.meta.pull.freeDay).toBe(r.today);
    // and the new day has its own
    expect(r.recruit.free(pool)).toBe(true);
  });

  it('is there once a day, and again on another day without anything having run', () => {
    const r = rig();
    expect([r.recruit.pull(pool)?.length, r.recruit.free(pool), r.recruit.pull(pool)]).toEqual([1, false, null]);
    r.at += DAY;
    expect([r.recruit.free(pool), r.recruit.pull(pool)?.length, r.recruit.free(pool)]).toEqual([true, 1, false]);
    r.at += 30 * DAY;
    expect(r.recruit.free(pool)).toBe(true);
  });

  it('comes with the new UTC day and not a day after the last', () => {
    const r = rig({ at: NOON + DAY / 2 - 1000 });
    r.recruit.pull(pool);
    r.at += 2000;
    expect(r.recruit.free(pool)).toBe(true);
  });
});

describe('the pull for an ad', () => {
  const ads = (earned: boolean) => ({ offer: () => 'ad' as const, watch: (_: unknown, done: (ok: boolean) => void) => done(earned) });

  it('is one pull for nothing, and leaves the free one and the tickets alone', () => {
    const r = rig(), done = vi.fn();
    r.save.meta.tickets = 3;
    r.recruit.pullForAd(pool, ads(true), done);
    expect(done.mock.calls[0]![0]).toHaveLength(1);
    expect([r.save.meta.tickets, r.recruit.free(pool), r.save.meta.pull.n]).toEqual([3, true, 1]);
    expect(r.sent.find(([k]) => k === 'pull')![1]).toMatchObject({ how: 'ad', n: 1 });
  });

  it('is none when the ad was left', () => {
    const r = rig(), done = vi.fn();
    r.recruit.pullForAd(pool, ads(false), done);
    expect([done.mock.calls, r.save.meta.pull.n]).toEqual([[[null]], 0]);
  });
});

describe('the red dot', () => {
  it('is on for a free pull or a ticket, and off once both are gone', () => {
    const r = rig({}, [pool]);
    r.save.meta.tickets = 1;
    expect(r.hub.dots('recruit')).toBe(1);
    r.recruit.pull(pool);
    expect(r.hub.dots('recruit')).toBe(1);
    r.recruit.pull(pool);
    expect(r.hub.dots('recruit')).toBe(0);
  });

  it('is not lit by gems or by an ad still open', () => {
    const r = paying(E.ten, 0, [pool]);
    expect([r.hub.quota.left('free_pull'), r.hub.dots('recruit')]).toEqual([1, 0]);
  });

  it('changes nothing by being asked', () => {
    const r = rig(), was = JSON.stringify(r.save);
    r.recruit.dots(r.save, r.hub.clock.moment());
    expect(JSON.stringify(r.save)).toBe(was);
  });
});

describe('where recruiting is not open', () => {
  const shut: Array<[string, Parameters<typeof metaRig>[0]]> = [['level 0', { level: 0 }], ['before the tutorial', { save: Object.assign(freshSave(), { tutorialDone: false }) }]];
  for (const [name, o] of shut) {
    it(`does nothing: ${name}`, () => {
      const r = rig(o);
      Object.assign(r.save.meta, { gems: 5000, tickets: 20 });
      const was = JSON.stringify(r.save), done = vi.fn(), watch = vi.fn();
      expect([r.recruit.pull(pool), r.recruit.pull(pool, TEN), r.recruit.pools(), r.hub.dots('recruit')]).toEqual([null, null, [], 0]);
      r.recruit.pullForAd(pool, { offer: () => 'ad', watch }, done);
      expect([watch.mock.calls.length, done.mock.calls]).toEqual([0, [[null]]]);
      expect([JSON.stringify(r.save), r.writes]).toEqual([was, 0]);
    });
  }
});

describe('a second pool', () => {
  it('is there from its own system\'s phase on', () => {
    expect(rig({ level: 3 }, [pool, KEPT]).recruit.pools()).toEqual([pool]);
    expect(rig({ level: 4 }, [pool, KEPT]).recruit.pools()).toEqual([pool, KEPT]);
  });

  it('has counters, a free pull and a seed of its own', () => {
    const r = rig({}, [pool, KEPT]);
    r.save.meta.tickets = 5;
    r.recruit.pull(KEPT);
    expect([r.save.meta.relicPull.n, r.save.meta.pull.n, r.recruit.free(KEPT), r.recruit.free(pool)]).toEqual([1, 0, false, true]);
    // no ticket is one of its pulls
    expect([r.recruit.tickets(KEPT), r.recruit.how(KEPT, 1), r.recruit.pull(KEPT)]).toEqual([0, 'gems', null]);
  });
});

describe('a free pull a week (D694)', () => {
  const WEEKLY: Pool = { ...KEPT, freeDaily: 0, freeWeekly: 1 };

  it('is one from Monday to Sunday, and there again on the next Monday', () => {
    const r = rig({}, [pool, WEEKLY]); // a Wednesday
    expect([r.recruit.how(WEEKLY, 1), r.recruit.pull(WEEKLY)?.length]).toEqual(['free', 1]);
    const free = [1, 2, 3, 4, 5, 6].map(() => ((r.at += DAY), r.recruit.free(WEEKLY)));
    expect(free).toEqual([false, false, false, false, true, true]);
    expect(r.recruit.pull(WEEKLY)?.length).toBe(1);
    expect(r.recruit.pull(WEEKLY)).toBeNull();
  });

  it('does not come back with the clock put back, by days or by weeks', () => {
    const r = rig({}, [pool, WEEKLY]);
    r.recruit.pull(WEEKLY);
    for (const days of [1, 6, 14]) {
      r.at -= days * DAY;
      r.hub.clock.moment();
      expect([days, r.recruit.free(WEEKLY), r.recruit.pull(WEEKLY)]).toEqual([days, false, null]);
    }
  });

  it('is there in a save that never pulled, and lights the dot', () => {
    const r = rig({}, [WEEKLY]);
    expect(r.hub.dots('recruit')).toBe(1);
    r.recruit.pull(WEEKLY);
    expect(r.hub.dots('recruit')).toBe(0);
  });
});

describe('a save from elsewhere', () => {
  it('pulls with junk in the counters as with none', () => {
    const old = grownSave();
    for (const pull of [null, 7, 'x', [], { n: -4, pity: 'many', freeDay: 1e99 }, { n: 1.5, pity: NaN }]) {
      const save = stored({ ...old, meta: { ...old.meta, pull } });
      const r = rig({ save });
      expect(r.recruit.pull(pool)?.length).toBe(1);
      expect(Number.isInteger(r.save.meta.pull.n) && Number.isInteger(r.save.meta.pull.pity)).toBe(true);
      expect(r.recruit.left(pool)).toBeGreaterThanOrEqual(1);
    }
  });

  it('pulls for a save from before the meta game', () => {
    const old = JSON.parse(JSON.stringify(grownSave())) as Partial<Save>;
    delete old.meta;
    const r = rig({ save: stored(old) });
    expect([r.recruit.left(pool), r.recruit.free(pool), r.recruit.pull(pool)?.length]).toEqual([E.pity, true, 1]);
  });
});
