// What an expedition's five rivals are percentages of. A function of its own, with nothing of the
// page in it, so that the simulation and the measurement (scripts/lab) go by the game's own.

import { EXPED_ECONOMY as E } from '../core/economy/exped';

/** The base of the player's small arena tier, or most of the player's own power, whichever is more
 *  (D555): by the tier alone, one who never climbs would have it easy for ever. Past what the top
 *  tier asks for, the percent of the player's own goes up evenly from `own` to `strong.own`: a
 *  buff from a run and the wounds count for less there, and the last fight had become a coin's
 *  toss (D558, D611). */
export function foeBase(tier: number, own: number): number {
  const { from, to } = E.strong, past = Math.max(0, Math.min(1, (own - from) / (to - from)));
  return Math.max(tier, (own * (E.own + (E.strong.own - E.own) * past)) / 100);
}
