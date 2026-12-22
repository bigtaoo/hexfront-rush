// The achievements' rewards: the old twelve pay whoever earned them before, each pays once, and the
// new ones are read from what the save holds.

import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../achievements';
import { DAY, grownSave, metaRig } from '../../../test/metaRig';
import { TASKS_ECONOMY as T } from '../core/economy/tasks';
import { ACHS, NEW_ACHS, OLD_ACHS } from './achList';
import type { TasksSystem } from './tasks';

type Rig = ReturnType<typeof metaRig>;
const own = (r: Rig): TasksSystem => r.hub.registry.get('tasks');
const FULL = { kind: { kind: 'quick' } as never, mode: 'quick' as const, won: true, secs: 9, goals: 0, flips: 0, units: {}, builds: {}, events: {} };

describe('the list', () => {
  it('has as many of each group as the table pays for, every id its own', () => {
    for (const g of T.achievements) expect(ACHS.filter((a) => a.group === g.of), g.of).toHaveLength(g.n);
    expect(new Set(ACHS.map((a) => a.id)).size).toBe(ACHS.length);
    expect(ACHS.every((a) => a.gift.length > 0)).toBe(true);
    expect(OLD_ACHS.map((a) => a.old)).toEqual([...ACHIEVEMENTS]);
  });

  it('numbers those that count the same upwards', () => {
    for (const feat of new Set(NEW_ACHS.map((a) => a.feat))) {
      const same = NEW_ACHS.filter((a) => a.feat === feat);
      expect(same.map((a) => a.step)).toEqual(same.length > 1 ? same.map((_, i) => i + 1) : [0]);
      expect(same.map((a) => a.n)).toEqual(same.map((a) => a.n).sort((a, b) => a - b));
    }
  });
});

describe('the old twelve', () => {
  it('pay who had them already, once', () => {
    const save = grownSave();
    save.ach = 0b1011;
    const r = metaRig({ level: 2, save }), said = r.hear('achieved');
    r.hub.start();
    expect(said.filter((e) => e.id < 100)).toEqual([]); // no news: they were earned long ago
    expect(own(r).ach.waiting(r.save).filter((a) => a.old).map((a) => a.id)).toEqual([1, 2, 4]);
    const { gems, crowns } = r.save.meta;
    expect(own(r).ach.claim(1)).toEqual([{ k: 'gems', n: 30 }, { k: 'crowns', n: 60 }]);
    expect(own(r).ach.claim(1)).toEqual([]);
    expect(own(r).ach.claim(3)).toEqual([]);
    expect([r.save.meta.gems, r.save.meta.crowns]).toEqual([gems + 30, crowns + 60]);
    expect(r.save.ach).toBe(0b1011);
  });

  it('say so as a match earns one', () => {
    const r = metaRig({ level: 2 }), said = r.hear('achieved');
    r.hub.start();
    said.length = 0;
    r.save.ach |= 1;
    r.hub.bus.emit('match', FULL);
    r.hub.bus.emit('match', FULL);
    expect(said).toEqual([{ id: 1 }]);
  });
});

describe('the new ones', () => {
  it('are read from what the save holds, kept once earned, and said once', () => {
    const r = metaRig({ level: 2 }), said = r.hear('achieved');
    r.hub.start();
    r.hub.bus.emit('level', { lv: 20, was: 19 });
    expect(said).toEqual([{ id: 207 }]); // commander 20
    r.save.meta.unitLv.fill(8);
    r.hub.bus.emit('unitUp', { unit: 0, lv: 8 });
    expect(said.map((e) => e.id)).toEqual([207, 101, 102, 201]);
    r.save.meta.unitLv.fill(1);
    expect(own(r).ach.waiting(r.save).map((a) => a.id)).toEqual([101, 102, 201, 207]);
    expect(JSON.parse(r.disk).meta.ach.got).toEqual([101, 102, 201, 207]);
  });

  it('can each be earned', () => {
    const r = metaRig({ level: 2 }), m = r.save.meta;
    r.hub.start();
    m.unitLv.fill(15);
    m.build.fill(30);
    m.pull.n = 500;
    m.idle.n = 5;
    Object.assign(m.arena, { wins: 200, best: 15, bestStreak: 5 });
    m.exped.n = 30;
    for (let i = 0; i < 30; i++) r.hub.bus.emit('expedClear', { n: i });
    for (let i = 0; i < 14; i++, r.at += DAY) own(r).check.claim();
    expect(own(r).ach.waiting(r.save).map((a) => a.id)).toEqual(NEW_ACHS.map((a) => a.id));
  });

  it('are taken all at once, added up, and then nothing waits', () => {
    const save = grownSave();
    save.ach = 0xfff;
    const r = metaRig({ level: 2, save }), said = r.hear('achieveClaim');
    r.hub.start();
    const got = own(r).ach.claim();
    expect(got).toEqual([{ k: 'gems', n: 12 * 30 + 40 }, { k: 'crowns', n: 12 * 60 + 150 }]);
    expect(said).toHaveLength(13);
    expect(own(r).ach.claim()).toEqual([]);
    expect(own(r).ach.waiting(r.save)).toEqual([]);
    r.hub.reopen();
    expect(own(r).ach.waiting(r.save)).toEqual([]);
  });

  it('are listed whole: what waits first, what is taken last', () => {
    const save = grownSave();
    save.ach = 3;
    const r = metaRig({ level: 2, save });
    r.hub.start();
    own(r).ach.claim(2);
    const list = own(r).ach.list();
    expect(list).toHaveLength(34);
    expect(list[0]).toMatchObject({ ach: { id: 1 }, state: 'ready' });
    expect(list.at(-1)).toMatchObject({ ach: { id: 2 }, state: 'taken' });
    expect(list.find((v) => v.ach.id === 101)!.got).toEqual({ have: 10, need: 30 });
  });
});
