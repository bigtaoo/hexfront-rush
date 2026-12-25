// The campaign's one-time rewards: which goals of which stages are owed, what they pay and the note
// that they were paid (meta.paid, a bit per goal and stage). A match and the old player's welcome go
// through here alike, so no goal is paid by both. The amounts are REWARDS_ECONOMY's.

import { GOAL_EVENTS, GOAL_PAR, GOAL_WIN, STAGE_COUNT, STAGES_PER_CHAPTER, starCount } from '../../campaign';
import type { Save } from '../../save';
import { REWARDS_ECONOMY } from '../core/economy/rewards';
import { GiftDraw } from '../core/giftDraw';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';
import { addUp } from '../core/addUp';

/** What a one-time reward is for: a stage won, its events' star, its par's, the tutorial's match,
 *  and (the welcome's alone) every star held. */
export const WHYS = ['win', 'events', 'par', 'tutorial', 'star'] as const;
export type Why = (typeof WHYS)[number];

export interface GiftLine {
  why: Why;
  /** How many of them. */
  n: number;
  rewards: Reward[];
}

interface Owed { id: number; hard: boolean; bits: number }

const GOALS = [[GOAL_WIN, 'win'], [GOAL_EVENTS, 'events'], [GOAL_PAR, 'par']] as const;

export class GoalPay {
  private readonly owed: Owed[] = [];

  constructor(private readonly save: Save) {}

  /** Adds what `goals` (GOAL_* bits) of a stage are still owed. */
  stage(id: number, hard: boolean, goals: number): this {
    const bits = goals & ~(this.paid(hard)[id] ?? 0);
    if (bits && id >= 0 && id < STAGE_COUNT) this.owed.push({ id, hard, bits });
    return this;
  }

  /** Adds what every goal the save holds is still owed. */
  held(): this {
    this.save.stages.forEach((g, id) => void this.stage(id, false, g));
    this.save.hard.forEach((g, id) => void this.stage(id, true, g));
    return this;
  }

  /** What is owed, a line per reason; empty when nothing is. */
  lines(): GiftLine[] {
    const lines = GOALS.map(([bit, why]): GiftLine => {
      const met = this.owed.filter((o) => o.bits & bit);
      return { why, n: met.length, rewards: addUp(met.flatMap((o) => this.pays(o, bit))) };
    });
    // the tutorial's match is the first stage's, and its reward goes with that stage's first win
    if (this.owed.some((o) => o.id === 0 && !o.hard && o.bits & GOAL_WIN))
      lines.push({ why: 'tutorial', n: 1, rewards: new GiftDraw(seedOf(this.save.meta.salt, 'tutorial', 0)).out(REWARDS_ECONOMY.tutorial) });
    return lines.filter((l) => l.n > 0);
  }

  /** The experience the welcome gives for the stars it pays. */
  starXp(): GiftLine[] {
    const n = this.owed.reduce((a, o) => a + starCount(o.bits), 0);
    return n ? [{ why: 'star', n, rewards: [{ k: 'xp', n: n * REWARDS_ECONOMY.welcomeXpPerStar }] }] : [];
  }

  /** Notes all of it as paid; run while the wallet gives it, so both are in one written save. */
  mark(): void {
    for (const { id, hard, bits } of this.owed) {
      const paid = this.paid(hard);
      while (paid.length <= id) paid.push(0);
      paid[id]! |= bits;
    }
  }

  private paid(hard: boolean): number[] {
    return this.save.meta.paid[hard ? 'hard' : 'normal'];
  }

  private pays({ id, hard }: Owed, bit: number): Reward[] {
    const t = REWARDS_ECONOMY.campaign[hard ? 'hard' : 'normal'], c = Math.floor(id / STAGES_PER_CHAPTER);
    const gifts = bit === GOAL_WIN ? t.clear(c, id % STAGES_PER_CHAPTER === STAGES_PER_CHAPTER - 1) : bit === GOAL_EVENTS ? t.events(c) : t.par(c);
    return new GiftDraw(seedOf(this.save.meta.salt, hard ? 'hard' : 'stage', id * 8 + bit)).out(gifts);
  }
}
