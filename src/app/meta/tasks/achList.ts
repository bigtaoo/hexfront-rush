// The achievements that pay: the game's own twelve (app/achievements.ts, which alone says how they
// are earned; bit i of Save.ach is id i + 1 here), and twenty-two of the meta game's. Each of these
// is a number the save holds and how much of it is asked, so whoever had it before the achievement
// came is given it too. The ids go into the save: new ones on the end of their group, none used again.
//
// How much is asked goes by what an ordinary player has when (docs/meta/econ.md): the easy ones
// within ten days, the middle ones within forty, the long ones after fifty.

import type { Save } from '../../save';
import { ACHIEVEMENTS, type AchKey } from '../../achievements';
import { TASKS_ECONOMY } from '../core/economy/tasks';
import { commanderLevel } from '../core/economy/commander';
import type { Gift } from '../core/gift';
import { KING } from '../core/tierTable';
import type { IconName } from '../ui/iconList';

/** What is counted; the words go by it (tasks.ach.<key>). */
export type FeatKey = 'troopSum' | 'troopTop' | 'pulls' | 'buildSum' | 'idle' | 'arenaWins' | 'tier' | 'streak' | 'expedRuns' | 'expedClears' | 'commander' | 'checkins';

/** The lifetime counts kept in the save's `stats` (nothing else holds them). */
export const CLEARS = 'exped.clears';

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

const COUNT: Readonly<Record<FeatKey, (s: Save) => number>> = {
  troopSum: (s) => sum(s.meta.unitLv),
  troopTop: (s) => Math.max(...s.meta.unitLv),
  pulls: (s) => s.meta.pull.n,
  buildSum: (s) => sum(s.meta.build),
  idle: (s) => s.meta.idle.n,
  arenaWins: (s) => s.meta.arena.wins,
  tier: (s) => s.meta.arena.best,
  streak: (s) => s.meta.arena.bestStreak,
  expedRuns: (s) => s.meta.exped.n,
  expedClears: (s) => s.meta.stats[CLEARS] ?? 0,
  commander: (s) => commanderLevel(s.meta.xp),
  checkins: (s) => s.meta.checkin.n,
};

const ICON: Readonly<Record<FeatKey, IconName>> = {
  troopSum: 'nav_units', troopTop: 'nav_units', pulls: 'in_recruit', buildSum: 'nav_city', idle: 'in_idle', arenaWins: 'in_arena',
  tier: 'in_arena', streak: 'in_arena', expedRuns: 'bn_exped', expedClears: 'bn_exped', commander: 'in_achievements', checkins: 'in_checkin',
};

export type AchGroup = (typeof TASKS_ECONOMY.achievements)[number]['of'];

interface Base {
  readonly id: number;
  readonly group: AchGroup;
  readonly gift: readonly Gift[];
  readonly icon: IconName;
}
export type OldAch = Base & { readonly old: AchKey };
export type NewAch = Base & { readonly old: null; readonly feat: FeatKey; readonly n: number; /** 1, 2, 3 of those that count the same; 0: the only one. */ readonly step: number };
export type Ach = OldAch | NewAch;

const giftOf = (of: AchGroup): readonly Gift[] => TASKS_ECONOMY.achievements.find((a) => a.of === of)!.gift;

const FEATS: readonly (readonly [id: number, group: AchGroup, feat: FeatKey, n: number])[] = [
  [101, 'easy', 'troopSum', 30], [102, 'easy', 'troopTop', 5], [103, 'easy', 'pulls', 10], [104, 'easy', 'buildSum', 20],
  [105, 'easy', 'idle', 5], [106, 'easy', 'arenaWins', 1], [107, 'easy', 'tier', 3], [108, 'easy', 'expedRuns', 1],
  [201, 'middle', 'troopSum', 80], [202, 'middle', 'pulls', 100], [203, 'middle', 'buildSum', 50], [204, 'middle', 'tier', 6],
  [205, 'middle', 'streak', 5], [206, 'middle', 'expedClears', 1], [207, 'middle', 'commander', 20], [208, 'middle', 'checkins', 14],
  [301, 'long', 'troopSum', 120], [302, 'long', 'troopTop', 15], [303, 'long', 'pulls', 500], [304, 'long', 'arenaWins', 200],
  [305, 'long', 'tier', KING], [306, 'long', 'expedClears', 30],
];

export const OLD_ACHS: readonly OldAch[] = ACHIEVEMENTS.map((old, i) => ({ id: i + 1, group: 'old', gift: giftOf('old'), icon: 'in_achievements', old }));

export const NEW_ACHS: readonly NewAch[] = FEATS.map(([id, group, feat, n]) => {
  const alike = FEATS.filter((f) => f[2] === feat);
  return { id, group, gift: giftOf(group), icon: ICON[feat], old: null, feat, n, step: alike.length > 1 ? 1 + alike.findIndex((f) => f[0] === id) : 0 };
});

export const ACHS: readonly Ach[] = [...OLD_ACHS, ...NEW_ACHS];

/** How much of what a new one asks the save has. */
export const haveOf = (a: NewAch, save: Save): number => COUNT[a.feat](save);
