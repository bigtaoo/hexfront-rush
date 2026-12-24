// Which tasks a day has: the two fixed ones and four of the pool, drawn from the save's salt and the
// day, so a page opened again draws the same. A system that is not open yet has no task drawn, nor
// has an ad where none can play. A day's swap is drawn here too.

import { Prng } from '../../../sim/prng';
import type { Save } from '../../save';
import { TASKS_ECONOMY } from '../core/economy/tasks';
import type { MetaGate } from '../core/metaGate';
import { seedOf } from '../core/seed';
import { GROUP_MAX, isDrawn, LOGIN, MATCH, TASK_POOL, type TaskDef } from './taskPool';

const DRAWN = TASKS_ECONOMY.activity.drawnN;
const TASKS_A_DAY = 2 + DRAWN;

export class TaskDraw {
  /** `ads`: whether the player can be shown a rewarded ad here. */
  constructor(private readonly gate: MetaGate, private readonly ads: () => boolean, private readonly pool: readonly TaskDef[] = TASK_POOL) {}

  /** The day's six, by id; fewer when the pool has no more. */
  ids(save: Save, day: number): number[] {
    const order = this.shuffled(save, 'tasks', day), taken: TaskDef[] = [];
    for (const t of order) if (taken.length < DRAWN && taken.filter((x) => x.group === t.group).length < GROUP_MAX[t.group]) taken.push(t);
    // a player with little open yet: more of a group is better than a short day, but never a second
    // one that may not be possible today
    for (const t of order) if (taken.length < DRAWN && t.group !== 'need' && !taken.includes(t)) taken.push(t);
    return [LOGIN.id, MATCH.id, ...taken.map((t) => t.id)];
  }

  /** What comes for `out` when the player swaps it: something they are sure to be able to do; null
   *  when the pool has no such task left. */
  instead(save: Save, day: number, ids: readonly number[], out: number): number | null {
    const free = this.shuffled(save, 'tasks.swap', day).filter((t) => !ids.includes(t.id) && t.id !== out && t.group !== 'need');
    return free[0]?.id ?? null;
  }

  /** Whether `ids` is a day of `n` tasks as it is written: the two fixed ones, up to four drawn
   *  (a short day is as whole as a full one), and the swapped one behind them. */
  static whole(ids: readonly number[], n = ids.length): boolean {
    const drawn = ids.slice(2);
    return n >= 2 && n <= TASKS_A_DAY && (ids.length === n || ids.length === n + 1)
      && ids[0] === LOGIN.id && ids[1] === MATCH.id && drawn.every(isDrawn) && new Set(drawn).size === drawn.length;
  }

  private shuffled(save: Save, what: string, day: number): TaskDef[] {
    const list = this.pool.filter((t) => (!t.system || this.gate.open(t.system, save)) && t.can(save) && (t.key !== 'ad' || this.ads()));
    const rng = new Prng(seedOf(save.meta.salt, what, day));
    for (let i = list.length - 1; i > 0; i--) {
      const j = rng.int(i + 1);
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return list;
  }
}
