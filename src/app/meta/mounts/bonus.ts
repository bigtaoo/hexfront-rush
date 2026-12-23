// What a mount at its grade gives a match, and a team of them (core/economy/mounts.ts): worked out
// here once, for the draft, the panel's lines and the tests alike. In tenths of a percent and whole,
// so that what the panel says is what is added.

import { MOUNTS_ECONOMY as E, type MountGift } from '../core/economy/mounts';
import type { Mount } from './Stable';

export type Stat = keyof MountGift;
/** In the order the panel names them. */
export const STATS: readonly Stat[] = ['hp', 'atk', 'income', 'tower', 'castle', 'guard', 'raze'];
export type Tenths = Record<Stat, number>;

export const noBonus = (): Tenths => ({ hp: 0, atk: 0, income: 0, tower: 0, castle: 0, guard: 0, raze: 0 });

/** What one gives at `post` (0 the main one, else a helper). */
export function bonusOf({ id, grade }: Mount, post = 0): Tenths {
  const out = noBonus(), part = E.curve[grade - 1]! * (post ? E.helper / 100 : 1);
  for (const s of STATS) out[s] = Math.round(((E.kinds[id]![s] ?? 0) * part) / 10);
  return out;
}

export function teamBonus(team: readonly (Mount | null)[]): Tenths {
  const sum = noBonus();
  team.forEach((m, post) => {
    if (!m) return;
    const b = bonusOf(m, post);
    for (const s of STATS) sum[s] += b[s];
  });
  return sum;
}
