// What an elite stage pays (core/economy/elite.ts). Each of its three goals once per save, noted in
// `meta.paid.elite`; and once a day, for winning a stage whose first win was paid before, a card and
// shards. Every stage gives its own troop's breakthrough cards, always the same troop's: the player
// goes for the one that is short.

import { GOAL_EVENTS, GOAL_PAR, GOAL_WIN, STAGE_COUNT, STAGES_PER_CHAPTER } from '../../campaign';
import { UNIT_KEYS } from '../../../sim/rules';
import type { Save } from '../../save';
import { addUp } from '../commander/addUp';
import { ELITE_ECONOMY as E } from '../core/economy/elite';
import type { Gift } from '../core/gift';
import type { Reward } from '../core/reward';

const GOALS = [GOAL_WIN, GOAL_EVENTS, GOAL_PAR];
/** Where the day of the repeat was noted before `meta.elite.day` (0.12.1), in `meta.seen`. */
const OLD_DAY = 'elite.day';

/** Whose breakthrough cards the stage gives (UNIT_KEYS index): all ten within any ten stages. */
export const eliteTroop = (id: number): number => id % UNIT_KEYS.length;

const own = (id: number, gifts: readonly Gift[]): Reward[] =>
  gifts.map(({ rar: _, ...g }) => (g.k === 'breakcard' ? { ...g, id: eliteTroop(id) } : g));

/** What goal `bit` of the stage pays, once. */
export function elitePays(id: number, bit: number): Reward[] {
  const c = Math.floor(id / STAGES_PER_CHAPTER);
  if (bit === GOAL_WIN) return own(id, E.clear(c, id % STAGES_PER_CHAPTER === STAGES_PER_CHAPTER - 1));
  return own(id, bit === GOAL_EVENTS ? E.events(c) : E.par(c));
}

/** What the stage pays when won again, once a day. */
export const eliteDaily = (id: number): Reward[] => own(id, E.daily);

export class ElitePay {
  constructor(private readonly save: Save) {}

  /** The goals of the stage paid before. */
  paid(id: number): number {
    return this.save.meta.paid.elite[id] ?? 0;
  }

  /** The goals met in a won match that were not paid yet, their rewards, and the note of it. */
  goals(id: number, met: number): { rewards: Reward[]; mark: () => void } {
    const owed = met & ~this.paid(id), { elite } = this.save.meta.paid;
    return {
      rewards: addUp(GOALS.filter((b) => owed & b).flatMap((b) => elitePays(id, b))),
      mark: () => {
        while (elite.length <= id) elite.push(0);
        elite[id]! |= owed;
      },
    };
  }

  /** The day's repeat waits on this stage: it was cleared before, and none was paid today. */
  again(id: number, day: number): boolean {
    return !!(this.paid(id) & GOAL_WIN) && this.fresh(day);
  }

  /** ... or on any stage. */
  anyAgain(day: number): boolean {
    return this.fresh(day) && this.save.meta.paid.elite.some((x, id) => id < STAGE_COUNT && !!(x & GOAL_WIN));
  }

  /** Today's was paid. */
  done(day: number): boolean {
    return !this.fresh(day);
  }

  markDay(day: number): void {
    this.save.meta.elite.day = day;
    delete this.save.meta.seen[OLD_DAY];
  }

  /** None was paid on `day`. The old note still speaks for the day of the update. */
  private fresh(day: number): boolean {
    const { elite, seen } = this.save.meta;
    return elite.day !== day && seen[OLD_DAY] !== day;
  }
}
