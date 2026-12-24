// Everything one match gave, gathered while its listeners run (docs/meta/phase1.md section 4): the
// match's own pay, the day's first win, the campaign's one-time rewards. The strip on the results
// (ResultStrip.ts) shows one of these.

import { commanderLevel } from '../core/economy/commander';
import type { Reward } from '../core/reward';
import type { FlipHand } from './FlipHand';
import type { Less } from './MatchPay';

export class Haul {
  /** Goods by kind and troop, in the order they came; experience is not among them. */
  readonly items: Reward[] = [];
  /** Experience won. */
  xp = 0;
  /** The cards after a win. */
  hand: FlipHand | null = null;
  /** Why the match paid less than it might have. */
  less: Less | null = null;
  /** The free places in the bag, when the match dropped a piece of gear and few are left; else null. */
  bag: number | null = null;
  /** The match is over and said so: without it there are no results to show this on. */
  over = false;
  /** The experience once all of it was in. */
  private now = 0;

  add(list: readonly Reward[]): void {
    for (const r of list) {
      if (r.k === 'xp') {
        this.xp += r.n;
        continue;
      }
      const had = this.items.find((x) => x.k === r.k && x.id === r.id);
      if (had) had.n += r.n;
      else this.items.push({ ...r });
    }
  }

  /** All of it is in; `xp` is what the save holds now. */
  close(xp: number): void {
    this.now = xp;
  }

  get empty(): boolean {
    return !this.items.length && !this.xp && !this.hand;
  }

  /** The commander's experience before and after, and the levels they come to. */
  get road(): { was: number; now: number; lvWas: number; lv: number } {
    const was = Math.max(0, this.now - this.xp);
    return { was, now: this.now, lvWas: commanderLevel(was), lv: commanderLevel(this.now) };
  }
}
