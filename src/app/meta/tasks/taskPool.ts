// The day's tasks: the two that are there every day and the pool the other four are drawn from.
// Each counts one kind of thing said on the bus; `by` says how much of it one event is. The ids go
// into the save, so a task keeps its own for good and a dropped one's is not used again.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import type { MetaEventName, MetaEvents } from '../core/metaBus';
import type { Save } from '../../save';
import { TASKS_ECONOMY } from '../core/economy/tasks';
import { BUILD_LV_MAX, UNIT_LV_MAX } from '../core/metaState';
import type { SystemId } from '../core/systems';
import type { IconName } from '../ui/iconList';
import type { PageId, PanelId } from '../ui/panelList';

export type TaskKey = 'login' | 'match' | 'win' | 'flip' | 'mine' | 'event' | 'epic' | 'arena' | 'exped' | 'unitUp' | 'buildUp' | 'pull' | 'idle' | 'ad';

/** fixed: every day. play: done by playing on, sooner or later. visit: done in a tap, for nothing.
 *  need: asks for something the player may not have today (the goods, an ad). */
export type TaskGroup = 'fixed' | 'play' | 'visit' | 'need';

export interface TaskDef {
  readonly id: number;
  readonly key: TaskKey;
  /** How much of it makes the task done. */
  readonly n: number;
  readonly group: TaskGroup;
  /** The system it is done in: not drawn while that is not open. */
  readonly system?: SystemId;
  /** Where a tap on it leads. */
  readonly go: PageId | PanelId;
  readonly icon: IconName;
  readonly on: MetaEventName | null;
  by(e: unknown): number;
  /** Whether it can still be done at all with this save (a troop left to raise). */
  can(save: Save): boolean;
}

type Rest = Partial<Pick<TaskDef, 'n' | 'system' | 'can'>>;

/** One task, with `by` checked against what its event carries. */
const task = <K extends MetaEventName>(
  id: number, key: TaskKey, group: TaskGroup, go: PageId | PanelId, icon: IconName, on: K, by: (e: MetaEvents[K]) => number, rest: Rest = {},
): TaskDef => ({ id, key, group, go, icon, on, n: 1, can: () => true, ...rest, by: (e) => by(e as MetaEvents[K]) });

const P = TASKS_ECONOMY.pool;
const total = (t: Readonly<Record<string, number>>): number => Object.values(t).reduce((a, b) => a + b, 0);
const rare = (units: Readonly<Record<string, number>>): number => UNIT_KEYS.reduce((n, k) => n + (UNITS[k].rarity >= 2 ? (units[k] ?? 0) : 0), 0);

export const LOGIN: TaskDef = { id: 1, key: 'login', n: 1, group: 'fixed', go: 'home', icon: 'in_checkin', on: null, by: () => 0, can: () => true };
export const MATCH = task(2, 'match', 'fixed', 'home', 'nav_battle', 'match', () => 1);

export const TASK_POOL: readonly TaskDef[] = [
  task(3, 'win', 'play', 'home', 'in_season', 'match', (e) => (e.won ? 1 : 0), { n: P.win }),
  task(4, 'flip', 'play', 'home', 'card_any', 'match', (e) => e.flips, { n: P.flip }),
  task(5, 'mine', 'play', 'home', 'bld_mine', 'match', (e) => e.builds['mine'] ?? 0, { n: P.mine }),
  task(6, 'event', 'play', 'home', 'chest_wood', 'match', (e) => total(e.events), { n: P.event }),
  task(7, 'epic', 'play', 'home', 'rw_card_5', 'match', (e) => rare(e.units), { n: P.epic }),
  task(8, 'arena', 'play', 'arena', 'in_arena', 'arena', () => 1, { system: 'arena' }),
  task(9, 'exped', 'play', 'exped', 'bn_exped', 'expedStep', () => 1, { system: 'exped' }),
  task(10, 'unitUp', 'need', 'units', 'nav_units', 'unitUp', () => 1, { system: 'units', can: (s) => s.meta.unitLv.some((lv) => lv < UNIT_LV_MAX) }),
  task(11, 'buildUp', 'need', 'city', 'nav_city', 'buildUp', () => 1, { system: 'city', can: (s) => s.meta.build.some((lv) => lv < BUILD_LV_MAX) }),
  task(12, 'pull', 'visit', 'recruit', 'in_recruit', 'pull', (e) => (e.pool === 'units' ? e.n : 0), { system: 'recruit' }),
  task(13, 'idle', 'visit', 'idle', 'in_idle', 'idleClaim', () => 1, { system: 'idle' }),
  task(14, 'ad', 'need', 'idle', 'in_idle', 'ad', () => 1, { system: 'idle' }),
];

/** At most this many of a group a day: some of everything, and never two that may not be possible. */
export const GROUP_MAX: Readonly<Record<TaskGroup, number>> = { fixed: 2, play: 3, visit: 2, need: 1 };

const BY_ID: ReadonlyMap<number, TaskDef> = new Map([LOGIN, MATCH, ...TASK_POOL].map((t) => [t.id, t]));
export const taskOf = (id: number): TaskDef | undefined => BY_ID.get(id);
export const isDrawn = (id: number): boolean => TASK_POOL.some((t) => t.id === id);
