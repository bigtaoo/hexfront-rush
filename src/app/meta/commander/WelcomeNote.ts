// What the welcome gave and for what, kept until the player has seen it: closing the page before the
// panel was read must not lose it, and it cannot be worked out again later (by then more goals may be
// paid). It lies in the save's `seen` table under names of the commander's own and is gone afterwards:
//   commander.gift.<why>           how many of them
//   commander.gift.<why>.<k>       what they gave (<k>_<id> where the thing has one)

import type { Save } from '../../save';
import { REWARD_KINDS, type Reward } from '../core/reward';
import { WHYS, type GiftLine } from './GoalPay';

const AT = 'commander.gift.';

export class WelcomeNote {
  constructor(private readonly save: Save) {}

  write(lines: readonly GiftLine[]): void {
    const { seen } = this.save.meta;
    for (const { why, n, rewards } of lines) {
      seen[AT + why] = n;
      for (const r of rewards) seen[`${AT}${why}.${r.k}${r.id === undefined ? '' : `_${r.id}`}`] = r.n;
    }
  }

  /** The lines as they were written; empty when there is no note. What makes no sense is left out. */
  read(): GiftLine[] {
    const { seen } = this.save.meta;
    return WHYS.filter((why) => seen[AT + why]! > 0).map((why) => {
      const rewards: Reward[] = [], from = `${AT}${why}.`;
      for (const [key, n] of Object.entries(seen)) {
        if (!key.startsWith(from) || !(n > 0)) continue;
        const [k, id] = key.slice(from.length).split('_');
        const kind = REWARD_KINDS.find((x) => x === k);
        if (kind) rewards.push(id === undefined ? { k: kind, n } : { k: kind, id: Number(id), n });
      }
      return { why, n: seen[AT + why]!, rewards };
    });
  }

  clear(): void {
    const { seen } = this.save.meta;
    for (const key of Object.keys(seen)) if (key.startsWith(AT)) delete seen[key];
  }
}
