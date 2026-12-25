// The day's tasks, the two bars and the check-in: what counts, what a new day and week do, and that
// nothing is taken twice or lost.

import { describe, expect, it } from 'vitest';
import { freshSave } from '../../save';
import { DAY, grownSave, metaRig, NOON } from '../../../test/metaRig';
import { TASKS_ECONOMY as T } from '../core/economy/tasks';
import { xpAt } from '../core/economy/commander';
import type { MetaEvents } from '../core/metaBus';
import type { MetaGate } from '../core/metaGate';
import { META_STATE } from '../core/metaState';
import { DayBook } from './DayBook';
import { LateNote } from './LateNote';
import { TaskDraw } from './TaskDraw';
import { LOGIN, MATCH, TASK_POOL, taskOf } from './taskPool';
import { TasksSystem } from './tasks';

type Rig = ReturnType<typeof metaRig>;
const own = (r: Rig): TasksSystem => r.hub.registry.get('tasks');

function rig(o: Parameters<typeof metaRig>[0] = {}): Rig {
  const r = metaRig({ level: 2, ...o });
  r.hub.start();
  return r;
}

const match = (over: Partial<MetaEvents['match']> = {}): MetaEvents['match'] => ({
  kind: { kind: 'quick' } as MetaEvents['match']['kind'], mode: 'quick', won: false, secs: 200, goals: 0, flips: 0, units: {}, builds: {}, events: {}, ...over,
});
/** A match that fills every task counted by matches. */
const FULL = match({ won: true, flips: 999, units: { ogre: 99 }, builds: { mine: 99 }, events: { chest: 99 } });

/** Does all of today's six. */
function finish(r: Rig): void {
  for (let i = 0; i < 3; i++) r.hub.bus.emit('match', FULL);
  for (const { def } of own(r).day.tasks()) if (def.on && def.on !== 'match') r.hub.bus.emit(def.on, { pool: 'units', n: 1 } as never);
}

describe('a day the pool is too small to fill (D599)', () => {
  const POOL = TASK_POOL.filter((t) => ['flip', 'win', 'pull'].includes(t.key));
  /** A page with `pool`: the day's book, on the save the page before it left. */
  function page(pool: typeof POOL, save = grownSave()): { r: Rig; day: DayBook } {
    const r = metaRig({ level: 2, save, makers: { tasks: () => ({ id: 'tasks' }) as never } });
    r.hub.start();
    const day = new DayBook(r.hub, new TaskDraw(r.hub.gate, () => true, pool));
    r.hub.bus.on('match', (e) => day.count('match', e));
    return { r, day };
  }
  const state = (day: DayBook): unknown[] => day.tasks().map((t) => [t.def.id, t.have, t.done]);

  it('keeps what was done, however often it is looked at', () => {
    const { r, day } = page(POOL.slice(0, 2));
    expect(day.tasks()).toHaveLength(4);
    r.hub.bus.emit('match', match({ won: true, flips: 30 }));
    const was = state(day), kept = JSON.stringify(r.save.meta.tasks), writes = r.writes;
    expect(day.tasks().map((t) => t.have)).toContain(30);
    expect([state(day), state(day), JSON.stringify(r.save.meta.tasks), r.writes]).toEqual([was, was, kept, writes]);
    // and on the page after this one
    const save = grownSave();
    save.meta = META_STATE.clean(JSON.parse(JSON.stringify(r.save.meta)));
    expect(state(page(POOL.slice(0, 2), save).day)).toEqual(was);
  });

  it('swaps one task, once, and counts the one that came instead', () => {
    // three to draw, and only two of them there when the day was drawn
    const { r, day: early } = page(POOL.slice(0, 2));
    r.hub.bus.emit('match', match({ flips: 30 }));
    const day = new DayBook(r.hub, new TaskDraw(r.hub.gate, () => true, POOL));
    const [a, b] = early.tasks().slice(2).map((t) => t.def), third = POOL.find((t) => t !== a && t !== b)!;
    expect(day.tasks().map((t) => t.swap)).toEqual([false, false, true, true]);
    expect(day.swap(a!.id)).toBe(true);
    expect(day.tasks().map((t) => t.def.id)).toEqual([LOGIN.id, MATCH.id, third.id, b!.id]);
    expect(day.tasks().some((t) => t.swap)).toBe(false);
    expect([day.swap(b!.id), day.swap(third.id)]).toEqual([false, false]);
    // each done bit is still its own task's, and the one swapped away is none
    for (let i = 0; i < 9; i++) for (const n of ['match', 'pull'] as const) day.count(n, n === 'match' ? FULL : { pool: 'units', n: 1 });
    expect(day.tasks().map((t) => t.done)).toEqual([true, true, true, true]);
    expect([r.save.meta.tasks.done, r.save.meta.tasks.act]).toEqual([15, T.activity.login + T.activity.match + 2 * T.activity.drawn]);
  });
});

describe('the draw', () => {
  it('has the two fixed tasks and four different ones of the pool, the same for the same day', () => {
    const r = rig(), draw = new TaskDraw(r.hub.gate, () => true), seen = new Set<number>();
    for (let day = 100; day < 400; day++) {
      const ids = draw.ids(r.save, day);
      expect(TaskDraw.whole(ids)).toBe(true);
      expect(draw.ids(r.save, day)).toEqual(ids);
      const groups = ids.map((id) => taskOf(id)!.group);
      expect(groups.filter((g) => g === 'need').length).toBeLessThanOrEqual(1);
      expect(groups.filter((g) => g === 'visit').length).toBeLessThanOrEqual(2);
      ids.forEach((id) => seen.add(id));
    }
    expect(seen.size).toBe(2 + TASK_POOL.length);
  });

  it('leaves out what is not open, what is at its top and ads where there are none', () => {
    const save = grownSave();
    save.meta.xp = xpAt(5); // the expedition opens at 8
    save.stages = [1, 1, 1]; // the arena after chapter 1
    save.meta.unitLv.fill(15);
    save.meta.build.fill(30);
    const r = rig({ save }), draw = new TaskDraw(r.hub.gate, () => false), seen = new Set<string>();
    for (let day = 0; day < 300; day++) for (const id of draw.ids(r.save, day)) seen.add(taskOf(id)!.key);
    for (const k of ['arena', 'exped', 'unitUp', 'buildUp', 'ad']) expect(seen.has(k), k).toBe(false);
    expect(seen.size).toBe(2 + 7);
  });

  it('has one task a day at most that asks for goods or an ad, with only the first systems open', () => {
    const first = new Set(['units', 'city', 'recruit', 'idle']);
    const gate = { open: (s: string) => first.has(s) } as unknown as MetaGate;
    const needs = (draw: TaskDraw, day: number): number => draw.ids(save, day).filter((id) => taskOf(id)!.group === 'need').length;
    const save = grownSave(), whole = new TaskDraw(gate, () => true);
    // too few others to fill the day: it stays short, and no second one of these comes in
    const small = new TaskDraw(gate, () => true, TASK_POOL.filter((t) => t.group === 'need' || t.key === 'win' || t.key === 'pull'));
    for (let day = 0; day < 1000; day++) {
      expect(needs(whole, day)).toBeLessThanOrEqual(1);
      expect(needs(small, day)).toBe(1);
    }
  });

  it('has enough in the pool that is always there for a full day and a swap', () => {
    const always = TASK_POOL.filter((t) => !t.system && t.group !== 'need');
    expect(always.length).toBeGreaterThan(T.activity.drawnN);
  });

  it('never has the ad where the platform plays none', () => {
    const r = rig(); // no adsPlay, as on a platform without ads
    for (let i = 0; i < 200; i++, r.at += DAY) {
      r.hub.look();
      const { day } = own(r), ids = day.tasks().map((t) => t.def.id);
      day.swap(ids[2 + (i % 4)]!);
      expect(day.tasks().map((t) => t.def.key)).not.toContain('ad');
    }
  });

  it('asks the hub about ads as it draws', () => {
    const r = metaRig({ level: 2 });
    Object.assign(r.hub, { adsPlay: () => true });
    r.hub.start();
    let ads = 0;
    for (let i = 0; i < 60; i++, r.at += DAY) {
      r.hub.look();
      if (own(r).day.tasks().some((t) => t.def.key === 'ad')) ads++;
    }
    expect(ads).toBeGreaterThan(5);
  });
});

describe('the day', () => {
  it('begins with the game opened: ten points, said once', () => {
    const r = metaRig({ level: 2 }), act = r.hear('activity'), done = r.hear('taskDone');
    r.hub.start();
    r.hub.reopen();
    r.hub.look();
    expect(act).toEqual([{ n: T.activity.login }]);
    expect(done).toEqual([{ id: LOGIN.id }]);
    expect(r.save.meta.tasks.act).toBe(10);
    expect(r.save.meta.week.act).toBe(10);
  });

  it('counts a match, and counts each task once', () => {
    const r = rig(), act = r.hear('activity');
    r.hub.bus.emit('match', match());
    r.hub.bus.emit('match', match());
    expect(own(r).day.tasks()[1]).toMatchObject({ def: MATCH, have: 1, done: true, swap: false });
    expect(act).toEqual([{ n: T.activity.match }]);
  });

  it('comes to 110 with everything done, and says each point of it once', () => {
    const r = rig(), act = r.hear('activity');
    finish(r);
    finish(r);
    expect(own(r).day.tasks().every((t) => t.done)).toBe(true);
    expect(r.save.meta.tasks.act).toBe(110);
    expect(act.reduce((n, e) => n + e.n, 0)).toBe(100);
  });

  it('adds up what a task asks for over several matches', () => {
    const r = rig();
    r.save.meta.tasks.ids = [1, 2, 4, 5, 6, 7];
    r.hub.bus.emit('match', match({ flips: 60, builds: { mine: 2, tower: 9 }, units: { drake: 3, militia: 50 }, events: { a: 1, b: 2 } }));
    r.hub.bus.emit('match', match({ flips: 60 }));
    expect(own(r).day.tasks().slice(2).map((t) => t.have)).toEqual([120, 2, 3, 3]);
  });

  it('opens each chest once, with its telemetry', () => {
    const r = rig(), said = r.hear('chest'), { day } = own(r);
    expect(day.open({ span: 'day', i: 0 })).toEqual([]);
    r.hub.bus.emit('match', match());
    const crowns = r.save.meta.crowns;
    expect(day.open({ span: 'day', i: 0 })).toEqual([{ k: 'crowns', n: 40 }]);
    expect(day.open({ span: 'day', i: 0 })).toEqual([]);
    expect(day.open()).toEqual([]);
    expect(r.save.meta.crowns).toBe(crowns + 40);
    expect(said).toEqual([{ span: 'day', i: 0 }]);
    expect(r.sent.filter(([n]) => n === 'task_chest')).toEqual([['task_chest', { span: 'day', i: 0 }]]);
  });

  it('opens all that are full at once, both bars, with what is alike added up', () => {
    const r = rig();
    r.save.meta.week.act = 290;
    finish(r);
    const got = own(r).day.open();
    expect(got.find((x) => x.k === 'crowns')!.n).toBe(140 + 300);
    expect(got.filter((x) => x.k === 'card')).toHaveLength(1);
    expect(own(r).day.chests('week').map((c) => c.state)).toEqual(['taken', 'taken', 'wait']);
  });

  it('has the day\'s last chest full with one drawn task left, and the week\'s in five such days (D692)', () => {
    const r = rig(), { day } = own(r);
    for (let i = 0; i < 3; i++) r.hub.bus.emit('match', FULL);
    const got = r.save.meta.tasks, one = T.activity.drawn;
    got.act = T.activity.login + T.activity.match + (T.activity.drawnN - 1) * one;
    expect(day.chests('day').map((c) => c.state)).toEqual(['ready', 'ready', 'ready']);
    got.act -= one; // two left are too many
    expect(day.chests('day').map((c) => c.state)).toEqual(['ready', 'ready', 'wait']);
    const a = 10 + 20 + 3 * one;
    expect(Math.ceil(T.week.at(-1)!.at / a)).toBe(5);
  });

  it('swaps one drawn task a day, for one that can be done', () => {
    const r = rig(), { day } = own(r), ids = day.tasks().map((t) => t.def.id);
    expect(day.swap(ids[0]!)).toBe(false);
    expect(day.swap(999)).toBe(false);
    expect(day.swap(ids[3]!)).toBe(true);
    const now = day.tasks();
    expect(now).toHaveLength(6);
    expect(ids).not.toContain(now[3]!.def.id);
    expect(now[3]!.def.group).not.toBe('need');
    expect(now.some((t) => t.swap)).toBe(false);
    expect(day.swap(now[4]!.def.id)).toBe(false);
    r.at += DAY;
    r.hub.look();
    expect(day.tasks().filter((t) => t.swap)).toHaveLength(4);
  });

  it('starts at the level that opens it', () => {
    const save = grownSave();
    save.meta.xp = xpAt(5) - 1;
    const r = rig({ save });
    expect(r.save.meta.tasks.day).toBe(-1);
    r.hub.wallet.grant({ k: 'xp', n: 1 }, 'test');
    expect(r.save.meta.tasks.act).toBe(10);
  });
});

describe('a new day and a new week', () => {
  it('starts the day over and leaves the week', () => {
    const r = rig();
    r.hub.bus.emit('match', match());
    r.at += DAY;
    r.hub.look();
    expect(r.save.meta.tasks).toMatchObject({ act: 10, chests: 0, done: 1 });
    expect(r.save.meta.week.act).toBe(40);
    expect(own(r).day.tasks()[1]!.done).toBe(false);
  });

  it('starts over by being asked, with no event', () => {
    const r = rig();
    r.hub.bus.emit('match', match());
    r.at += DAY;
    expect(own(r).day.act('day')).toBe(10);
  });

  it('gives what was full and not opened, once, and keeps a note of it', () => {
    const r = rig();
    finish(r);
    own(r).day.open({ span: 'day', i: 0 });
    const { crowns, plans, tickets } = r.save.meta;
    r.at += DAY;
    r.hub.look();
    r.hub.look();
    expect(r.save.meta.crowns).toBe(crowns + 100);
    expect(r.save.meta.plans).toBe(plans + 2);
    expect(r.save.meta.tickets).toBe(tickets + 1);
    expect(new LateNote(r.save).read()).toEqual({ n: 2, rewards: [{ k: 'crowns', n: 100 }, { k: 'plans', n: 2 }, { k: 'ticket', n: 1 }] });
    // the telemetry counts what players open
    expect(r.sent.filter(([n]) => n === 'task_chest')).toHaveLength(1);
  });

  it('does the same for a week, and adds a second note to the first', () => {
    const r = rig();
    r.save.meta.week.act = 499;
    finish(r);
    const day = own(r).day.chests('day'), week = own(r).day.chests('week');
    r.at += 7 * DAY;
    r.hub.look();
    expect(r.save.meta.week).toMatchObject({ act: 10, chests: 0 });
    const note = new LateNote(r.save).read()!;
    expect(note.n).toBe(6);
    const crowns = [...day, ...week].flatMap((c) => c.rewards).filter((x) => x.k === 'crowns').reduce((n, x) => n + x.n, 0);
    expect(note.rewards.find((x) => x.k === 'crowns')!.n).toBe(crowns);
    r.hub.bus.emit('match', match());
    r.at += DAY;
    r.hub.look();
    expect(new LateNote(r.save).read()!.n).toBe(7);
    new LateNote(r.save).clear();
    expect(Object.keys(r.save.meta.seen).filter((k) => k.startsWith('tasks.late'))).toEqual([]);
  });

  it('gives nothing late when nothing was full', () => {
    const r = rig();
    r.at += DAY;
    r.hub.look();
    expect(new LateNote(r.save).read()).toBeNull();
  });

  it('has another day count as not begun for a save only looked at', () => {
    const r = rig();
    finish(r);
    own(r).check.claim();
    own(r).ach.claim();
    const now = r.hub.clock.moment(), sys = own(r);
    expect(sys.dots(r.save, now)).toBe(3);
    // the day's chests are gone and the check-in is due; the week's are not
    expect(sys.dots(r.save, { ...now, day: now.day + 1 })).toBe(1);
    const before = JSON.stringify(r.save);
    sys.greets(r.save, now);
    expect(JSON.stringify(r.save)).toBe(before);
  });
});

describe('the check-in', () => {
  it('is taken once a day and goes on after a gap', () => {
    const r = rig(), { check } = own(r), said = r.hear('checkin');
    expect(check.days().map((d) => d.state)).toEqual(['ready', ...Array<string>(6).fill('locked')]);
    expect(check.claim()).toEqual([{ k: 'crowns', n: 50 }]);
    expect(check.claim()).toEqual([]);
    expect(check.days()[0]!.state).toBe('taken');
    r.at += 5 * DAY;
    r.hub.look();
    expect(check.days().map((d) => d.state).slice(0, 3)).toEqual(['taken', 'ready', 'locked']);
    expect(check.claim()).toEqual([{ k: 'plans', n: 3 }]);
    expect(said).toEqual([{ n: 1 }, { n: 2 }]);
  });

  it('gives what the card shows, keeps the full card up that day, and starts again', () => {
    const r = rig(), { check } = own(r);
    for (let i = 0; i < 7; i++) {
      const shown = check.days()[i]!.rewards;
      expect(check.claim()).toEqual(shown);
      if (i === 6) expect(check.days().every((d) => d.state === 'taken')).toBe(true);
      r.at += DAY;
      r.hub.look();
    }
    expect(check.days()[0]!.state).toBe('ready');
    expect(check.days()[1]!.state).toBe('locked');
  });

  it('comes up by itself once a day, until it is taken or was seen', () => {
    const r = rig(), sys = own(r), ask = () => sys.greets(r.save, r.hub.clock.moment());
    expect(ask()).toBe('tasks.checkin');
    sys.check.looked();
    expect(ask()).toBeNull();
    r.at += DAY;
    expect(ask()).toBe('tasks.checkin');
    sys.check.claim();
    expect(ask()).toBeNull();
  });
});

describe('what it must not do', () => {
  it('does nothing at all below its phase', () => {
    for (const level of [0, 1]) {
      const r = metaRig({ level }), act = r.hear('activity');
      r.hub.start();
      const before = JSON.stringify(r.save.meta.tasks);
      r.hub.bus.emit('match', FULL);
      const sys = new TasksSystem(r.hub);
      expect(sys.day.open()).toEqual([]);
      expect(sys.check.claim()).toEqual([]);
      expect(sys.ach.claim()).toEqual([]);
      expect(sys.day.swap(3)).toBe(false);
      expect(JSON.stringify(r.save.meta.tasks)).toBe(before);
      expect(act).toEqual([]);
      expect(r.hub.dots('tasks')).toBe(0);
    }
  });

  it('gives a new player nothing before commander 5', () => {
    const r = rig({ save: freshSave() });
    r.hub.bus.emit('match', FULL);
    expect(r.save.meta.tasks.day).toBe(-1);
    expect(r.hub.dots('tasks')).toBe(0);
    expect(own(r).day.tasks()).toEqual([]);
  });

  it('gets over nonsense in the save, and keeps what was done and opened today', () => {
    const today = Math.floor(NOON / DAY);
    for (const bad of [{ ids: [9, 9, 9] }, { ids: [1, 2, 3, 3, 4, 5] }, { ids: 'x' }, { ids: [1, 2, 77, 78, 79, 80] }, null, 7]) {
      const save = grownSave();
      save.meta = META_STATE.clean({ ...JSON.parse(JSON.stringify(save.meta)), tasks: bad && typeof bad === 'object' ? { ...bad, day: today, done: 3, act: 30, chests: 1 } : bad, week: [], checkin: 'no', ach: { got: -1 } });
      const r = rig({ save });
      finish(r);
      expect(TaskDraw.whole(r.save.meta.tasks.ids)).toBe(true);
      expect(r.save.meta.tasks.act).toBe(110);
      own(r).day.open();
      expect(r.save.meta.tasks.chests).toBe(7);
    }
  });
});

describe('with the season pass', () => {
  it('gives it the day\'s activity once, and the first of a new season to the new one', () => {
    const r = rig({ level: 3 }), { pass } = r.save.meta;
    r.hub.bus.emit('match', match());
    expect([r.save.meta.tasks.act, pass.xp]).toEqual([30, 30]);
    const season = pass.season;
    r.at += 30 * DAY; // the chest nobody opened comes by itself, and is no activity
    r.hub.look();
    expect(r.save.meta.pass).toMatchObject({ season: season + 1, xp: 10 });
  });
});
