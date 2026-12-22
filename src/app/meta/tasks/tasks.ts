// Daily and weekly tasks, the check-in and the achievements' rewards (META-PLAN.md 6.3, phase 2):
// what to do today, and what for. The parts keep the rules: DayBook.ts the day, the week and their
// chests, CheckIn.ts the seven days, AchBook.ts the achievements. This class hears what happens and
// passes it on, and answers the red dot and the home page.
//
// Only here is `activity` said: the pass goes up by it.

import type { Save } from '../../save';
import type { MetaEventName } from '../core/metaBus';
import type { Moment } from '../core/metaClock';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import type { PanelId } from '../ui/panelList';
import { AchBook } from './AchBook';
import { CLEARS } from './achList';
import { CheckIn } from './CheckIn';
import { DayBook } from './DayBook';
import { TaskDraw } from './TaskDraw';
import { TASK_POOL } from './taskPool';

/** After any of these an achievement may have been earned. */
const GROWS: readonly MetaEventName[] = ['match', 'level', 'unitUp', 'buildUp', 'pull', 'idleClaim', 'arena', 'promoted', 'expedStart', 'expedClear', 'checkin'];

/** The hub, and whether the platform can show a rewarded ad: asked for in the integration
 *  (docs/meta/tasks.md); without it no ad task is drawn. */
type Hub = MetaHub & { readonly adsPlay?: () => boolean };

export class TasksSystem implements MetaSystem {
  readonly id = 'tasks';
  readonly day: DayBook;
  readonly check: CheckIn;
  readonly ach: AchBook;

  constructor(readonly hub: Hub) {
    this.day = new DayBook(hub, new TaskDraw(hub.gate, () => hub.adsPlay?.() ?? false));
    this.check = new CheckIn(hub);
    this.ach = new AchBook(hub);
  }

  start(): void {
    const { bus } = this.hub;
    bus.on('open', () => {
      this.day.today();
      this.ach.begin();
    });
    bus.on('day', () => this.day.today());
    // the level that opens the tasks begins their first day at once
    bus.on('level', () => this.day.today());
    for (const on of new Set(['match' as const, ...TASK_POOL.flatMap((t) => t.on ?? [])])) bus.on(on, (e) => this.day.count(on, e));
    bus.on('expedClear', () => this.cleared());
    for (const on of GROWS) bus.on(on, () => this.ach.sweep());
  }

  /** The chests that are full, today's check-in, the achievements that pay. */
  dots(save: Save, now: Moment): number {
    return this.day.ready(save, now).length + (this.check.due(save, now) ? 1 : 0) + this.ach.waiting(save).length;
  }

  greets(save: Save, now: Moment): PanelId | null {
    return this.check.greets(save, now) ? 'tasks.checkin' : null;
  }

  /** Counted from the first expedition on, whether or not the tasks are open yet. */
  private cleared(): void {
    const { stats } = this.hub.save.meta;
    stats[CLEARS] = (stats[CLEARS] ?? 0) + 1;
    this.hub.persist();
  }
}
