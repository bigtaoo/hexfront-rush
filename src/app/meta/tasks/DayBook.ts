// The day's tasks and the two bars of chests. A task's activity counts the moment it is done, for
// the day, the week and whoever listens (the pass): nothing of it waits to be taken, so none of it
// can be lost. What the player takes is the chests.
//
// The save says which day and week it holds. The first look on another day (today()) starts them
// over; a chest that was full and not opened is opened for the player then, never lost (LateNote).
// `prog` has one entry for each of the day's tasks, fewer than six when the pool has no more for the
// player; `ids` has the task that was swapped away behind them.

import type { Save } from '../../save';
import { addUp } from '../commander/addUp';
import { TASKS_ECONOMY as T } from '../core/economy/tasks';
import { GiftDraw } from '../core/giftDraw';
import type { MetaEventName } from '../core/metaBus';
import type { Moment } from '../core/metaClock';
import type { MetaHub } from '../core/metaHub';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';
import { LateNote } from './LateNote';
import { TaskDraw } from './TaskDraw';
import { LOGIN, MATCH, taskOf, type TaskDef } from './taskPool';

export type Span = 'day' | 'week';
export type ChestState = 'wait' | 'ready' | 'taken';

export interface TaskView {
  def: TaskDef;
  /** How much of it is done, never more than def.n. */
  have: number;
  done: boolean;
  /** The activity it is worth. */
  worth: number;
  /** It may be swapped for another today. */
  swap: boolean;
  /** ... but there is no other to swap it for. */
  stuck: boolean;
}

export interface Chest {
  span: Span;
  i: number;
  at: number;
  state: ChestState;
  rewards: Reward[];
}

const has = (bits: number, i: number): boolean => ((bits >> i) & 1) === 1;
const worth = (id: number): number => (id === LOGIN.id ? T.activity.login : id === MATCH.id ? T.activity.match : T.activity.drawn);

export class DayBook {
  constructor(private readonly hub: MetaHub, private readonly draw: TaskDraw) {}

  /** Makes the save's day and week the present ones. Every reading of the live save and every
   *  count goes through it. */
  today(): void {
    const { hub } = this;
    if (!hub.gate.open('tasks')) return;
    const now = hub.clock.moment(), { tasks, week } = hub.save.meta;
    const newDay = tasks.day !== now.day, newWeek = week.week !== now.week;
    const whole = TaskDraw.whole(tasks.ids, tasks.prog.length);
    if (!newDay && !newWeek && whole) return;
    const late = [...(newDay ? this.chests('day', hub.save) : []), ...(newWeek ? this.chests('week', hub.save) : [])].filter((c) => c.state === 'ready');
    // drawn before anything is given: a level gained by it opens no task of today's
    const ids = this.draw.ids(hub.save, now.day);
    const got = hub.wallet.grant(addUp(late.flatMap((c) => c.rewards)), 'task_chest', () => {
      const m = hub.save.meta;
      if (newWeek) Object.assign(m.week, { week: now.week, act: 0, chests: 0 });
      if (newDay) Object.assign(m.tasks, { day: now.day, done: 0, act: 0, chests: 0 });
      // a list this version does not know, on the same day: what was done and opened stays so
      if (newDay || !whole) {
        m.tasks.ids.splice(0, m.tasks.ids.length, ...ids);
        m.tasks.prog.splice(0, m.tasks.prog.length, ...ids.map(() => 0));
      }
    });
    if (late.length) {
      new LateNote(hub.save).add(late.length, got);
      hub.persist();
      for (const { span, i } of late) hub.bus.emit('chest', { span, i });
    }
    this.finish([0]);
  }

  /** Something happened: every task that counts it goes on. */
  count(name: MetaEventName, e: unknown): void {
    this.today();
    if (!this.hub.gate.open('tasks')) return;
    const { tasks } = this.hub.save.meta, full: number[] = [];
    let moved = false;
    for (let i = 0; i < tasks.prog.length; i++) {
      const def = taskOf(tasks.ids[i]!), n = def?.on === name ? def.by(e) : 0;
      if (!def || n <= 0 || has(tasks.done, i)) continue;
      tasks.prog[i] = Math.min(def.n, (tasks.prog[i] ?? 0) + n);
      moved = true;
      if (tasks.prog[i]! >= def.n) full.push(i);
    }
    if (full.length) this.finish(full);
    else if (moved) this.hub.persist();
  }

  tasks(): TaskView[] {
    this.today();
    const { tasks } = this.hub.save.meta;
    const n = tasks.prog.length, free = tasks.ids.length === n;
    return tasks.ids.slice(0, n).flatMap((id, i) => {
      const def = taskOf(id), done = has(tasks.done, i), swap = free && !done && i >= 2;
      const stuck = swap && this.draw.instead(this.hub.save, tasks.day, tasks.ids, id) === null;
      return def ? [{ def, done, have: done ? def.n : Math.min(def.n, tasks.prog[i] ?? 0), worth: worth(id), swap, stuck }] : [];
    });
  }

  /** Changes a drawn task for another, once a day; false when that cannot be. */
  swap(id: number): boolean {
    this.today();
    const { hub } = this, { tasks } = hub.save.meta, i = tasks.ids.indexOf(id);
    if (!hub.gate.open('tasks') || i < 2 || tasks.ids.length !== tasks.prog.length || has(tasks.done, i)) return false;
    const other = this.draw.instead(hub.save, tasks.day, tasks.ids, id);
    if (other === null) return false;
    tasks.ids[i] = other;
    tasks.prog[i] = 0;
    tasks.ids.push(id); // one more than the day has tasks says its swap is used, and on what
    hub.persist();
    return true;
  }

  /** The activity of the day or the week. */
  act(span: Span): number {
    this.today();
    const m = this.hub.save.meta;
    return span === 'day' ? m.tasks.act : m.week.act;
  }

  /** The chests of a bar, as the save has them: for the day and the week it holds. */
  chests(span: Span, save: Save = this.hub.save): Chest[] {
    const { tasks, week, salt } = save.meta;
    const { act, chests } = span === 'day' ? tasks : week, of = span === 'day' ? tasks.day : week.week;
    return T[span].map(({ at, gift }, i) => ({
      span, i, at,
      state: has(chests, i) ? 'taken' : act >= at ? 'ready' : 'wait',
      rewards: new GiftDraw(seedOf(salt, `tasks.${span}${i}`, of)).out(gift),
    }));
  }

  /** Full and not opened, of both bars; what is stored for another day or week does not count. */
  ready(save: Save, now: Moment): Chest[] {
    const { tasks, week } = save.meta;
    return [...(tasks.day === now.day ? this.chests('day', save) : []), ...(week.week === now.week ? this.chests('week', save) : [])]
      .filter((c) => c.state === 'ready');
  }

  /** Opens one chest, or every full one: what really came. */
  open(one?: { span: Span; i: number }): Reward[] {
    this.today();
    const { hub } = this;
    if (!hub.gate.open('tasks')) return [];
    const list = this.ready(hub.save, hub.clock.moment()).filter((c) => !one || (c.span === one.span && c.i === one.i));
    if (!list.length) return [];
    const got = hub.wallet.grant(addUp(list.flatMap((c) => c.rewards)), 'task_chest', () => {
      const m = hub.save.meta;
      for (const { span, i } of list) (span === 'day' ? m.tasks : m.week).chests |= 1 << i;
    });
    for (const { span, i } of list) {
      hub.track('task_chest', { span, i });
      hub.bus.emit('chest', { span, i });
    }
    return got;
  }

  /** Marks tasks done and adds their activity, written once and said after. */
  private finish(at: readonly number[]): void {
    const { tasks, week } = this.hub.save.meta;
    const fresh = at.filter((i) => !has(tasks.done, i) && tasks.ids[i] !== undefined).map((i) => ({ i, id: tasks.ids[i]! }));
    if (!fresh.length) return;
    let n = 0;
    for (const { i, id } of fresh) {
      tasks.done |= 1 << i;
      n += worth(id);
    }
    tasks.act += n;
    week.act += n;
    this.hub.persist();
    for (const { id } of fresh) this.hub.bus.emit('taskDone', { id });
    this.hub.bus.emit('activity', { n });
  }
}
