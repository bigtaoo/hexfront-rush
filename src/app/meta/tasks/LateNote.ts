// What came by itself for chests of another day or week that were full and not opened, kept until
// the player has seen it (as commander/WelcomeNote.ts keeps the welcome). In the save's `seen`:
//   tasks.late                how many chests
//   tasks.late.<k>[_<id>]     what was in them

import type { Save } from '../../save';
import { REWARD_KINDS, type Reward } from '../core/reward';

const KEY = 'tasks.late', AT = `${KEY}.`;
const nameOf = (r: Reward): string => `${AT}${r.k}${r.id === undefined ? '' : `_${r.id}`}`;

export interface Late {
  n: number;
  rewards: Reward[];
}

export class LateNote {
  constructor(private readonly save: Save) {}

  /** On top of what is noted already: a player away twice reads of both at once. */
  add(n: number, rewards: readonly Reward[]): void {
    const { seen } = this.save.meta;
    seen[KEY] = (seen[KEY] ?? 0) + n;
    for (const r of rewards) seen[nameOf(r)] = (seen[nameOf(r)] ?? 0) + r.n;
  }

  /** null when there is no note. What makes no sense is left out. */
  read(): Late | null {
    const { seen } = this.save.meta, n = seen[KEY] ?? 0;
    if (n <= 0) return null;
    const rewards: Reward[] = [];
    for (const [key, many] of Object.entries(seen)) {
      if (!key.startsWith(AT) || !(many > 0)) continue;
      const [name, id] = key.slice(AT.length).split('_');
      const k = REWARD_KINDS.find((x) => x === name);
      if (k) rewards.push(id === undefined ? { k, n: many } : { k, id: Number(id), n: many });
    }
    return { n, rewards };
  }

  clear(): void {
    const { seen } = this.save.meta;
    for (const key of Object.keys(seen)) if (key === KEY || key.startsWith(AT)) delete seen[key];
  }
}
