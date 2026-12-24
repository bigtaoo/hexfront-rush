// What every event of the meta game and of the ads says of the player (D654): which session of
// theirs this is, the days since their first one, their commander level and whether they ever paid.
// With few new players a question like "who opens the shop" needs it on the event itself.

import type { TrackData } from '../platform/types';
import { dayNumber } from './campaign';
import { commanderLevel } from './meta/core/economy/commander';
import type { Save } from './save';

/** firstDay of a player who had played before the game began counting sessions (0.5.3): their
 *  first day is not known, and their events say days -1, never 0 as a new player's would. */
export const BEFORE_COUNT = -2;

/** The days since the player's first (0 on that day; -1 where it is not known). */
export function daysSince(save: Pick<Save, 'firstDay'>, now = Date.now()): number {
  if (save.firstDay === BEFORE_COUNT) return -1;
  return save.firstDay < 0 ? 0 : Math.max(0, dayNumber(now) - save.firstDay);
}

export function playerFacts(save: Save, now = Date.now()): TrackData {
  const { meta } = save;
  return { session: save.sessions, days: daysSince(save, now), commander: commanderLevel(meta.xp), payer: meta.pay.n > 0 };
}
